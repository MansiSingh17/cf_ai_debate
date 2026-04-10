// debateRoom.ts
// A Durable Object instance is created per debate session.
// It persists messages, round count, and the final score across requests.

export interface Message {
  role: "user" | "assistant";
  content: string;
}

export interface DebateResult {
  userScore: number;
  aiScore: number;
  winner: "user" | "ai" | "tie";
  analysis: string;
}

export interface DebateState {
  topic: string;
  userSide: string;
  aiSide: string;
  messages: Message[];
  round: number;
  finished: boolean;
  result: DebateResult | null;
}

export class DebateRoom {
  private state: DurableObjectState;

  constructor(state: DurableObjectState) {
    this.state = state;
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const route = `${request.method} ${url.pathname}`;

    switch (route) {
      // Initialize a fresh debate
      case "POST /init": {
        const body = (await request.json()) as Pick<
          DebateState,
          "topic" | "userSide" | "aiSide"
        >;
        const initial: DebateState = {
          ...body,
          messages: [],
          round: 0,
          finished: false,
          result: null,
        };
        await this.state.storage.put("debate", initial);
        return Response.json({ ok: true });
      }

      // Retrieve full debate state
      case "GET /state": {
        const data = await this.state.storage.get<DebateState>("debate");
        return Response.json(data ?? null);
      }

      // Append a message (user or assistant) to the transcript
      case "POST /message": {
        const { role, content } = (await request.json()) as Message;
        const data = await this.state.storage.get<DebateState>("debate");
        if (!data) return new Response("Not initialized", { status: 400 });

        data.messages.push({ role, content });
        if (role === "user") data.round++;

        await this.state.storage.put("debate", data);
        return Response.json({ ok: true, round: data.round });
      }

      // Mark the debate as finished and store the score
      case "POST /finish": {
        const result = (await request.json()) as DebateResult;
        const data = await this.state.storage.get<DebateState>("debate");
        if (!data) return new Response("Not initialized", { status: 400 });

        data.finished = true;
        data.result = result;
        await this.state.storage.put("debate", data);
        return Response.json({ ok: true });
      }

      default:
        return new Response("Not found", { status: 404 });
    }
  }
}
