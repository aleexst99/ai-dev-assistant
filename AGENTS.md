# AGENTS.md — ai-dev-assistant

Guide for AI coding agents (Claude Code, Cursor, Codex…) working on this repository. Read it fully before changing code.

## What this project is

An Angular chat client for an AI agent that helps developers. The agent can call tools (GitHub search, npm registry) and its behaviour is shaped by configurable **rules** and **skills**.

This app is **frontend only**. It never talks to Anthropic or any LLM provider directly. All AI traffic goes through a separate backend, **ai-gateway** (NestJS, sibling repository), which holds the API key, runs the agent loop and executes the tools.

```
Browser (this app, :4200)  ──HTTP + SSE──►  ai-gateway (:3001)  ──►  Claude API, GitHub, npm
```

## Commands

```bash
npm start          # dev server at http://localhost:4200
npm run build      # production build to dist/
npm test           # unit tests (Karma + Jasmine)
```

The chat only works if the gateway is running. In the sibling folder `../ai-gateway`:

```bash
npm run start:dev  # NestJS in watch mode at http://localhost:3001
```

`src/environments/environment.ts` must exist and contain no secrets:

```typescript
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3001',
};
```

## Project structure

```
src/app/
├── core/
│   ├── models/
│   │   ├── agent-event.model.ts    # AgentEvent: the protocol shared with the gateway
│   │   ├── message.model.ts        # Message, ToolCall, ChatMessage
│   │   ├── agent-config.model.ts   # Rule, Skill
│   │   └── tool.model.ts           # McpServer, McpTool (simulated MCP panel only)
│   └── services/
│       ├── agent-api.service.ts          # Transport: POST to the gateway, yields AgentEvents
│       ├── gateway-status.service.ts     # Waits for the gateway's health check before any request
│       ├── agent-orchestrator.service.ts # Conversation state; turns events into messages
│       ├── agent-config.service.ts       # Rules, skills and the composed system prompt
│       └── mcp-client.service.ts         # SIMULATED MCP servers; not used by the agent
├── features/
│   ├── chat/      # Chat screen: messages, tool-call badges, send and stop buttons
│   ├── config/    # Skill picker, rules editor, system prompt preview
│   └── tools/     # MCP servers panel (simulated)
└── shared/pipes/
src/assets/
├── rules/default-rules.json    # Default rules
└── skills/default-skills.json  # Available skills
```

### Responsibilities

| Piece | Owns | Must not |
| --- | --- | --- |
| `AgentApiService` | HTTP request to `/llm/agent/stream`, reading the SSE stream, yielding `AgentEvent`s | Hold UI state or know about messages |
| `GatewayStatusService` | Polling `GET /` until the gateway is awake, the `waking` signal | Call paid endpoints |
| `AgentOrchestratorService` | The `messages` signal, `sendMessage`, `stop`, applying each event to the assistant message | Call `fetch` directly or parse SSE |
| `AgentConfigService` | Loading rules and skills, persisting user changes, the `systemPrompt` computed | Know about the chat or the gateway |
| Components | Rendering and user input | Contain business logic; they delegate to services |

### Flow of one message

1. `ChatComponent` calls `orchestrator.sendMessage(text)`.
2. The orchestrator appends the user message and an empty assistant message (status `streaming`), and reads `config.systemPrompt()`.
3. `AgentApiService.stream()` waits for `GatewayStatusService.ensureAwake()` (the gateway sleeps on a free plan), then POSTs `{ messages, system }` to the gateway, with an `AbortSignal`.
4. The gateway runs the agent and streams `AgentEvent`s as SSE lines (`data: {json}`).
5. For each event, the orchestrator updates the assistant message **by id**: appends text, adds or updates a `ToolCall`, or sets the final status.
6. Components re-render automatically because the state is signals.

## The agent protocol (`AgentEvent`)

| Event | Meaning | Orchestrator action |
| --- | --- | --- |
| `text_delta` | A chunk of text from the model | Append to the assistant message `content` |
| `tool_start` | The agent started a tool (`id`, `name`, `input`) | Add a `ToolCall` with status `running` |
| `tool_end` | That tool finished (`id`, `isError`) | Set that `ToolCall` to `done` or `error` |
| `done` | The agent finished | Set message status to `done` |
| `error` | Something failed (`message`) | Set message status to `error` and store `message` in `Message.error`, shown in the bubble |

`agent-event.model.ts` is a **copy** of `src/llm/agent-event.ts` in ai-gateway. Both must stay identical. If you change one, change the other in the same task and say so in your summary.

A text chunk can split a word or a Markdown token in half. Always concatenate chunks and render the accumulated content; never process chunks individually.

## Angular conventions

- **Standalone components only.** No NgModules.
- **Zone.js and `ChangeDetectionStrategy.Eager` are intentional for now.** The chat scrolls in `ngAfterViewChecked`, so removing them needs another way to follow new messages.
- **Signals for state.** Private writable signal (`_messages`) plus a public read-only version (`messages = this._messages.asReadonly()`). Derived values use `computed()`. No `BehaviorSubject` for UI state.
- **Immutable updates.** Change state with `signal.update(...)` returning new arrays and objects; never mutate in place.
- **Update by id, never by position.** Find the item to change by its `id` (see `updateMessage` in the orchestrator). Never assume "the last message" is the one to update.
- **Built-in control flow.** Use `@if`, `@for` (always with `track`, preferably `track item.id`) and `@switch`. Do not use `*ngIf`, `*ngFor` or `ngSwitch`.
- **Dependency injection with `inject()`** in new code. Some services still use constructor injection; migrate them only when you are already changing that file.
- **Import only what a component uses.** Do not add `CommonModule` or `FormsModule` by default.
- **Lazy routes** in `app.routes.ts` with `loadComponent`.
- **Strict TypeScript.** No `any` in new code. For data from outside (model output, JSON, the network), prefer validating it over casting with `as`: a cast does not check anything at runtime.

## How to…

**Add or change a default rule or skill.** Edit `src/assets/rules/default-rules.json` or `src/assets/skills/default-skills.json`. Fields are defined in `agent-config.model.ts`. Rule `prompt` and skill `systemPrompt` text are sent to the model, so write them in English, as clear, specific instructions.
Note: once a user changes their rules, they are saved in `localStorage` under `agent-config` and the JSON defaults are no longer loaded for them. To test new defaults, clear that key.

**Add a tool.** Tools live in the gateway, not here (`src/llm/tools/` in ai-gateway). In this app, only add a readable label for the tool name in `ChatComponent.toolLabel()`. An unknown tool name falls back to its raw name.

**Add a page.** Create a standalone component in `src/app/features/<name>/`, add a lazy route in `app.routes.ts` and a link in `app.component.html`.

## Never do this

- **Never put an API key in this app or call an LLM provider directly.** Everything in the browser is public: the bundle, `localStorage` and request headers are visible in DevTools. The key lives only in the gateway's `.env`.
- **The demo access code is not a secret key.** `AccessCodeService` keeps it in `localStorage` (key `access-code`) and `AgentApiService` sends it as `x-access-code`. On a `401` the service clears it so the chat asks again. It only limits who can use the demo; never reuse this pattern for real credentials.
- **Never retry the agent request automatically.** Each call spends tokens. Retry only the free health check, as `GatewayStatusService` does.
- **Never send `model`, `max_tokens` or other provider settings from the frontend.** The gateway decides them for cost and security, and its validation rejects unknown fields with a 400.
- **Never change `AgentEvent` on one side only.** The frontend and the gateway would silently disagree.
- **Never use `bypassSecurityTrustHtml` on model output.** The model's text is untrusted content and is rendered through `[innerHTML]`, which Angular sanitizes.
- **Never connect the agent to `McpClientService`.** It is a UI simulation with fake results. Real tools are executed by the gateway.
- **Do not add NgModules, `*ngIf`, `*ngFor` or `BehaviorSubject` state.**

## Definition of done

1. `npm run build` passes with no new errors.
2. Manual check with the gateway running: send a message that needs a tool ("What version is rxjs?") and one that does not; both stream correctly, the tool badge appears for the first, and Stop cancels a long answer.
3. If the protocol, a convention or the structure changed, update this file.

## Known limitations

- `ChatComponent.parseMarkdown` is a minimal hand-written parser: code blocks and links do not render correctly. Planned replacement: `ngx-markdown`.
- The MCP panel (`features/tools`, `McpClientService`) is simulated. Planned: real MCP servers connected through the gateway.
- On the chat page the top navigation bar is pushed out of view by the chat layout.
- Unit test coverage is minimal (`app.component.spec.ts` and `gateway-status.service.spec.ts`).
