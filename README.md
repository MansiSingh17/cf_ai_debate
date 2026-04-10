# cf_ai_debate

An AI-powered debate partner built on Cloudflare's edge stack. Pick a topic and a side, then argue against Llama 3.3. The AI counters every point, tracks contradictions across the conversation, and scores the debate when you're done.

**Live demo:** *(add your deployed URL after running `wrangler deploy`)*

---

## What it does

- You enter a topic and choose to argue **for** or **against** it
- The AI takes the opposite side and gives an opening argument
- You trade arguments back and forth — the AI has full memory of everything you've said
- Click **End & Score** and a neutral judge prompt scores both sides 1–10 and declares a winner

---

## Architecture

| Requirement | Implementation |
|---|---|
| LLM | Llama 3.3 70B via Cloudflare Workers AI |
| Workflow / coordination | Cloudflare Worker routes all requests and orchestrates AI + state |
| User input | Chat UI served directly from the Worker (no Pages needed) |
| Memory / state | Durable Objects — one DO instance per debate session, stores full transcript and score |

```
Browser
  │
  ▼
Cloudflare Worker (src/index.ts)
  ├── serves chat UI (GET /)
  ├── POST /api/start         → creates DO, gets opening argument from Llama
  ├── POST /api/debate/:id/message  → saves user msg to DO, calls Llama with full history, saves reply
  └── POST /api/debate/:id/score   → calls Llama as judge, saves result to DO

Durable Object (src/debateRoom.ts)
  └── KV storage: { topic, userSide, aiSide, messages[], round, finished, result }
```

---

## Running locally

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- A [Cloudflare account](https://dash.cloudflare.com/sign-up) (free tier works)
- Wrangler CLI authenticated: `npx wrangler login`

### Steps

```bash
# 1. Clone the repo
git clone https://github.com/YOUR_USERNAME/cf_ai_debate
cd cf_ai_debate

# 2. Install dependencies
npm install

# 3. Start local dev server
npm run dev
```

Open `http://localhost:8787` in your browser.

> **Note:** `wrangler dev` runs Workers AI and Durable Objects locally using Cloudflare's miniflare runtime — no API key needed. Workers AI calls go to Cloudflare's servers even in dev mode, so you need an internet connection.

---

## Deploying to Cloudflare

```bash
npm run deploy
```

Wrangler will print your live URL (e.g. `https://cf-ai-debate.YOUR_SUBDOMAIN.workers.dev`).

On first deploy, Cloudflare automatically creates the Durable Object migration defined in `wrangler.toml`.

---

## Project structure

```
cf_ai_debate/
├── src/
│   ├── index.ts        # Worker entry point — routing, AI calls, DO coordination
│   ├── debateRoom.ts   # Durable Object — per-session state (transcript, score)
│   └── html.ts         # Full frontend UI as an embedded string
├── wrangler.toml       # Cloudflare config (AI binding, DO binding, migrations)
├── package.json
├── tsconfig.json
├── README.md
└── PROMPTS.md          # All AI prompts used in development
```

---

## Key design decisions

**Why Durable Objects for state?**
Each debate needs isolated, consistent storage. Durable Objects give us a single-writer guarantee per session, so message history never gets out of order even if multiple requests come in quickly.

**Why serve the frontend from the Worker instead of Pages?**
Keeping everything in one Worker deployment simplifies setup — one `wrangler deploy` and it's live. The frontend is a single HTML file with no build step.

**Why pass the full transcript to the LLM on every turn?**
Llama 3.3 has no built-in memory between API calls. By loading the full message history from the DO and including it in every request, the AI can reference earlier arguments, catch contradictions, and maintain a coherent debate persona throughout the session.

---

## License

MIT
