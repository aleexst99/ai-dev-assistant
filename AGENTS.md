# AGENTS.md — ai-dev-assistant

Guide for AI coding agents working on this codebase.

## Project overview

Angular 17 AI assistant shell. Lets users chat with Claude (streaming), configure rules/skills that shape the system prompt, and connect MCP servers to give the agent external tools.

## Commands

```bash
npm start          # dev server at http://localhost:4200
npm test           # Karma unit tests
npm run build      # production build to dist/
```

## Architecture rules

### State management
- **Always use Angular Signals** — `signal()`, `computed()`, `effect()`. No RxJS `BehaviorSubject` for state.
- Services are `providedIn: 'root'` singletons. No NgModule.

### Adding a new feature
1. Create `src/app/features/<name>/<name>.component.ts` (standalone)
2. Add a lazy route in `app.routes.ts`
3. Add a nav link in `app.component.html`

### Adding a new Rule or Skill
- Edit `src/assets/rules/default-rules.json` or `src/assets/skills/default-skills.json`
- Fields: see `src/app/core/models/agent-config.model.ts`

### Adding MCP tool support
- No code change needed — connect a server via the Tools panel at runtime
- The orchestrator automatically includes connected tools in every API call

## Key files

| File | Purpose |
|------|---------|
| `core/services/anthropic-api.service.ts` | Streaming fetch to Anthropic API |
| `core/services/agent-orchestrator.service.ts` | Agentic loop, message history |
| `core/services/agent-config.service.ts` | Rules, skills, system prompt |
| `core/services/mcp-client.service.ts` | MCP server connect + tool execution |
| `core/models/message.model.ts` | Message types |
| `core/models/agent-config.model.ts` | Rule, Skill, AgentConfig types |
| `core/models/tool.model.ts` | McpServer, McpTool, ToolExecution types |

## Patterns to follow

### Streaming a response
```typescript
for await (const event of this.api.stream(messages, systemPrompt, tools)) {
  if (event.type === 'text_delta') { /* append text */ }
  if (event.type === 'tool_use')   { /* queue tool call */ }
  if (event.type === 'done')       { break; }
  if (event.type === 'error')      { /* handle error */ }
}
```

### Updating a signal safely inside a loop
```typescript
this.messages.update(msgs => msgs.map(m => m.id === id ? { ...m, ...patch } : m));
```

### MCP tool execution
```typescript
const result = await this.mcp.executeTool('tool_name', { param: value });
```

## Testing

- Unit tests in `*.spec.ts` alongside each file
- Services: mock `HttpClient` for asset loading, mock `fetch` for API calls
- Run: `npm test`

## What NOT to do

- Do not add NgModules — everything is standalone
- Do not use RxJS for UI state — use Signals
- Do not store the API key anywhere except `localStorage`
- Do not call the Anthropic API from the backend — this is a browser-only app (header `anthropic-dangerous-direct-browser-access: true`)
- Do not add a proxy or backend — keep it purely client-side
