# AI Dev Assistant

Angular chat client for an AI agent that helps developers. The agent can search GitHub and the npm registry, and the UI shows its answer and each tool call as they happen.

**Live demo:** [ai-dev-assistant-alpha.vercel.app](https://ai-dev-assistant-alpha.vercel.app) (access code on request; the first message can be slow while the server wakes up)
**Backend:** [ai-gateway](https://github.com/aleexst99/ai-gateway) (NestJS)

```
Browser (this app)  ──HTTP + SSE──►  ai-gateway  ──►  Claude API, GitHub API, npm registry
```

The app never talks to an AI provider directly. The API key stays in the gateway, because anything in a browser bundle is public.

## Features

- **Real-time streaming** of the answer, with a Stop button that also cancels generation on the server.
- **Live tool status:** each tool call appears in the conversation as running, done or failed.
- **Skills:** switch the agent's role, for example Angular code generator or code reviewer.
- **Editable rules** that are combined with the skill into the system prompt, with a preview.
- **Cold starts handled.** The gateway sleeps on a free plan. The app waits for its health check before calling the agent and tells the user, so a paid request is never sent twice.
- **Clear error messages** for a wrong access code, too many requests or a server failure.

## How it works

| Piece | Responsibility |
| --- | --- |
| `AgentApiService` | Sends the request and turns the SSE stream into typed events (async generator) |
| `AgentOrchestratorService` | Holds the conversation in signals and applies each event to its message |
| `AgentConfigService` | Loads rules and skills, saves changes and composes the system prompt |
| Components | Render state and pass user actions to the services |

Some decisions behind it:

- **Signals for state.** Services keep a private writable signal and expose a read-only version.
- **`fetch` instead of `EventSource`.** `EventSource` only supports GET without custom headers, and the agent needs a POST with a body and an access code.
- **Buffered SSE parsing.** A network chunk can end in the middle of an event, so incomplete lines wait for the next chunk.
- **Messages are updated by id**, never by position in the list.
- **Prompts are measured, not guessed.** The gateway's [evals](https://github.com/aleexst99/ai-gateway#evals) compare the basic and the detailed version of the Angular generator skill.

## Run it locally

You need [ai-gateway](https://github.com/aleexst99/ai-gateway#run-it-locally) running at `http://localhost:3001`.

```bash
git clone https://github.com/aleexst99/ai-dev-assistant.git
cd ai-dev-assistant
npm install
npm start           # http://localhost:4200
```

Enter the `ACCESS_CODE` you set in the gateway's `.env`, then ask something that needs a tool, such as "What is the latest version of rxjs?".

## Project structure

```
src/app/
├── core/
│   ├── models/      # Messages, agent events, rules and skills
│   └── services/    # Transport, conversation state and configuration
├── features/
│   ├── chat/        # Conversation, tool status, send and stop
│   ├── config/      # Skill picker, rules editor, prompt preview
│   └── tools/       # MCP panel (simulated)
└── shared/
src/assets/          # Default rules and skills (JSON)
```

[AGENTS.md](AGENTS.md) documents the architecture and conventions in detail, for people and for AI coding agents.

## Known limitations

- The MCP servers panel is a UI simulation. The tools the agent really uses run in the gateway.
- Unit test coverage is minimal.
- The interface is only available in Spanish.

## Stack

Angular 17 · TypeScript · Signals · RxJS · ngx-markdown · SCSS · deployed on Vercel
