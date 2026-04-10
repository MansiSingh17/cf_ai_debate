// index.ts — Cloudflare Worker entry point
//
// Architecture:
//   - Serves the chat frontend (HTML embedded in html.ts)
//   - Routes /api/* requests
//   - Calls Workers AI (Llama 3.3) for debate responses and scoring
//   - Uses Durable Objects (DebateRoom) for per-session memory

import { DebateRoom, DebateState } from "./debateRoom";
import { getHTML } from "./html";

// Re-export so Cloudflare can find the Durable Object class
export { DebateRoom };

interface Env {
  AI: Ai;
  DEBATE_ROOM: DurableObjectNamespace;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
};

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

/** Send a request to a Durable Object instance */
function doFetch(
  stub: DurableObjectStub,
  path: string,
  method = "GET",
  body?: unknown
): Promise<Response> {
  return stub.fetch(`http://do${path}`, {
    method,
    ...(body
      ? {
          body: JSON.stringify(body),
          headers: { "Content-Type": "application/json" },
        }
      : {}),
  });
}

/** Call Llama 3.3 via Workers AI and return the text response */
async function callLlama(
  env: Env,
  messages: { role: string; content: string }[]
): Promise<string> {
  const result = await env.AI.run(
    "@cf/meta/llama-3.3-70b-instruct-fp8-fast" as Parameters<Ai["run"]>[0],
    { messages } as Parameters<Ai["run"]>[1]
  );
  return (result as { response?: string }).response ?? "";
}

/** System prompt that keeps the AI in "debate opponent" mode */
function buildSystemPrompt(
  topic: string,
  aiSide: string,
  userSide: string
): string {
  return `You are a skilled, confident debate opponent engaged in a structured debate.

Debate topic: "${topic}"
Your assigned stance: ${aiSide === "for" ? "FOR (supporting)" : "AGAINST (opposing)"} the topic
Your opponent (the human) is arguing ${userSide === "for" ? "FOR" : "AGAINST"} the topic.

Rules you must always follow:
- Stay firmly on your assigned side. Never agree with or concede to your opponent.
- Directly counter the human's most recent argument — do not ignore it.
- Reference the human's earlier statements to catch contradictions when relevant.
- Call out specific logical fallacies by name when you spot them.
- Keep each response to 2-4 concise sentences. Sharp beats verbose.
- Be intellectually confident and precise, not dismissive or rude.`;
}

// ── Main Worker ───────────────────────────────────────────────────────────────

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    // CORS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const { pathname } = url;

    // ── Serve the chat UI ──────────────────────────────────
    if (pathname === "/" || pathname === "/index.html") {
      return new Response(getHTML(), {
        headers: { "Content-Type": "text/html;charset=UTF-8" },
      });
    }

    // ── POST /api/start ────────────────────────────────────
    // Creates a new debate session and returns the AI's opening argument.
    if (pathname === "/api/start" && request.method === "POST") {
      const { topic, userSide } = (await request.json()) as {
        topic: string;
        userSide: string;
      };

      if (!topic || !userSide) {
        return jsonResponse({ error: "topic and userSide are required" }, 400);
      }

      const aiSide = userSide === "for" ? "against" : "for";
      const sessionId = crypto.randomUUID();

      // Get (or create) the Durable Object for this session
      const stub = env.DEBATE_ROOM.get(
        env.DEBATE_ROOM.idFromName(sessionId)
      );

      // Initialize state in the DO
      await doFetch(stub, "/init", "POST", { topic, userSide, aiSide });

      // Ask Llama for an opening argument
      const opening = await callLlama(env, [
        { role: "system", content: buildSystemPrompt(topic, aiSide, userSide) },
        {
          role: "user",
          content:
            "The debate is starting. Give your opening argument. Be direct and confident. 2-3 sentences.",
        },
      ]);

      // Persist the opening message
      await doFetch(stub, "/message", "POST", {
        role: "assistant",
        content: opening,
      });

      return jsonResponse({ sessionId, aiSide, opening });
    }

    // ── /api/debate/:sessionId/* ───────────────────────────
    const debateMatch = pathname.match(/^\/api\/debate\/([^/]+)(?:\/(.+))?$/);
    if (!debateMatch) {
      return new Response("Not found", { status: 404 });
    }

    const [, sessionId, action] = debateMatch;
    const stub = env.DEBATE_ROOM.get(
      env.DEBATE_ROOM.idFromName(sessionId)
    );

    // GET /api/debate/:id/state — retrieve full session state
    if (action === "state" && request.method === "GET") {
      const res = await doFetch(stub, "/state");
      const state = await res.json();
      return jsonResponse(state);
    }

    // POST /api/debate/:id/message — send user argument, get AI reply
    if (action === "message" && request.method === "POST") {
      const { content } = (await request.json()) as { content: string };
      if (!content?.trim()) {
        return jsonResponse({ error: "content is required" }, 400);
      }

      // 1. Save user's message
      await doFetch(stub, "/message", "POST", { role: "user", content });

      // 2. Load full history to pass as context to the LLM
      const stateRes = await doFetch(stub, "/state");
      const state = (await stateRes.json()) as DebateState;

      // 3. Build the message array: system + full transcript
      const aiReply = await callLlama(env, [
        {
          role: "system",
          content: buildSystemPrompt(state.topic, state.aiSide, state.userSide),
        },
        ...state.messages.map((m) => ({
          role: m.role === "user" ? "user" : "assistant",
          content: m.content,
        })),
      ]);

      // 4. Save AI reply
      const saved = await doFetch(stub, "/message", "POST", {
        role: "assistant",
        content: aiReply,
      });
      const savedData = (await saved.json()) as { round: number };

      return jsonResponse({ reply: aiReply, round: savedData.round });
    }

    // POST /api/debate/:id/score — end the debate and get a score
    if (action === "score" && request.method === "POST") {
      const stateRes = await doFetch(stub, "/state");
      const state = (await stateRes.json()) as DebateState;

      if (!state || state.messages.length < 3) {
        return jsonResponse(
          { error: "Need at least a couple of exchanges before scoring." },
          400
        );
      }

      // Build a readable transcript for the judge prompt
      const transcript = state.messages
        .map(
          (m) =>
            `${m.role === "user" ? `Human (${state.userSide})` : `AI (${state.aiSide})`}: ${m.content}`
        )
        .join("\n\n");

      const scoreRaw = await callLlama(env, [
        {
          role: "system",
          content:
            "You are a neutral, rigorous debate judge. Score based on argument quality, logical consistency, use of evidence, and how well each side countered the other. Respond ONLY with raw JSON — no markdown, no extra text.",
        },
        {
          role: "user",
          content: `Score this debate.
Topic: "${state.topic}"
Human argued: ${state.userSide}
AI argued: ${state.aiSide}

Transcript:
${transcript}

Return JSON only, exactly this shape:
{"userScore": <integer 1-10>, "aiScore": <integer 1-10>, "winner": "user" | "ai" | "tie", "analysis": "<2-3 sentence judge summary>"}`,
        },
      ]);

      let result;
      try {
        result = JSON.parse(scoreRaw.replace(/```json|```/g, "").trim());
      } catch {
        // Fallback if the model doesn't return clean JSON
        result = {
          userScore: 5,
          aiScore: 5,
          winner: "tie",
          analysis:
            "Both sides presented solid arguments throughout the debate.",
        };
      }

      // Persist the result in the DO
      await doFetch(stub, "/finish", "POST", result);

      return jsonResponse(result);
    }

    return new Response("Not found", { status: 404 });
  },
};
