# PROMPTS.md — AI Prompts Used in cf_ai_debate

This file documents every prompt used in the project, both for the application itself
and for AI-assisted development. Required per assignment instructions.

---

## 1. Application Prompts (in-product)

These prompts are sent to Llama 3.3 at runtime inside the Worker.

### 1a. Debate Opponent — System Prompt

Used on every `/api/debate/:id/message` call and the initial `/api/start` opening.
`topic`, `aiSide`, and `userSide` are filled in dynamically.

```
You are a skilled, confident debate opponent engaged in a structured debate.

Debate topic: "{topic}"
Your assigned stance: {FOR | AGAINST} (supporting | opposing) the topic
Your opponent (the human) is arguing {FOR | AGAINST} the topic.

Rules you must always follow:
- Stay firmly on your assigned side. Never agree with or concede to your opponent.
- Directly counter the human's most recent argument — do not ignore it.
- Reference the human's earlier statements to catch contradictions when relevant.
- Call out specific logical fallacies by name when you spot them.
- Keep each response to 2-4 concise sentences. Sharp beats verbose.
- Be intellectually confident and precise, not dismissive or rude.
```

### 1b. Opening Argument — User Turn

Sent as the first user message after the system prompt to kick off the debate.

```
The debate is starting. Give your opening argument. Be direct and confident. 2-3 sentences.
```

### 1c. Debate Judge — System Prompt

Used only for `/api/debate/:id/score`. The full transcript is appended in the user turn.

```
You are a neutral, rigorous debate judge. Score based on argument quality, logical
consistency, use of evidence, and how well each side countered the other.
Respond ONLY with raw JSON — no markdown, no extra text.
```

### 1d. Debate Judge — User Turn (scoring)

`topic`, `userSide`, `aiSide`, and the full transcript are interpolated at runtime.

```
Score this debate.
Topic: "{topic}"
Human argued: {userSide}
AI argued: {aiSide}

Transcript:
{transcript}

Return JSON only, exactly this shape:
{"userScore": <integer 1-10>, "aiScore": <integer 1-10>, "winner": "user" | "ai" | "tie", "analysis": "<2-3 sentence judge summary>"}
```

---

## 2. Development Prompts (Claude-assisted coding)

These prompts were used with Claude (claude.ai) during development.

### 2a. Initial project scaffold

```
I'm building an AI-powered debate app on Cloudflare for a job application.
Requirements:
- LLM: Llama 3.3 on Workers AI
- Workflow/state: Durable Objects (one per debate session)
- Frontend: chat UI served from the Worker itself (no Pages)
- Memory: full transcript stored in DO, passed to LLM on every turn

Build me the full project: wrangler.toml, package.json, tsconfig.json,
src/index.ts (Worker routes + AI calls), src/debateRoom.ts (Durable Object),
src/html.ts (chat UI as embedded string), README.md, and PROMPTS.md.

The debate flow:
1. User picks a topic and a side (for/against)
2. AI takes the opposite side and gives an opening argument
3. User and AI trade arguments — AI has full memory of the session
4. User can end the debate and get a judge score (1-10 each side, winner, analysis)
```

### 2b. UI refinement

```
The chat UI needs:
- Dark theme with indigo accent color
- User messages on the right (blue bubble), AI on the left (dark surface)
- Typing indicator with 3 animated dots while waiting for AI
- Auto-resizing textarea (expand up to 8rem, then scroll)
- Round counter badge in the header
- "End & Score" button in the header, not the footer
- Result screen showing winner banner, score boxes side by side, judge analysis
- "Debate Again" button to reset
Keep it all in a single HTML file with no external dependencies.
```

### 2c. Durable Object state design

```
For the DebateRoom Durable Object, what's the cleanest way to store
the full debate state (topic, sides, messages array, round count, finished flag,
and score result) so I can read and update it atomically? Should I store it
as a single JSON blob under one key or as separate keys?
```

### 2d. Type-safe Workers AI call

```
In Cloudflare Workers TypeScript, how do I call env.AI.run() with
@cf/meta/llama-3.3-70b-instruct-fp8-fast without TypeScript complaining
about the model name not being in the Ai type's overloads?
What's the correct cast to use?
```

### 2e. JSON scoring reliability

```
The Llama model sometimes wraps its JSON response in markdown code fences
(```json ... ```). What's the simplest way to strip those and safely parse
the result with a fallback if JSON.parse fails?
```
