import { Injectable, signal } from '@angular/core';
import { McpServer, McpTool, ToolExecution } from '../models/tool.model';

const MOCK_SERVERS: McpServer[] = [
  {
    id: 'github',
    name: 'GitHub MCP',
    url: 'mcp://github',
    isConnected: true,
    tools: [
      {
        name: 'search_repositories',
        description: 'Search GitHub repositories by query',
        inputSchema: { query: 'string', language: 'string' },
        serverId: 'github'
      },
      {
        name: 'get_file_contents',
        description: 'Get contents of a file in a repository',
        inputSchema: { owner: 'string', repo: 'string', path: 'string' },
        serverId: 'github'
      }
    ]
  },
  {
    id: 'web-search',
    name: 'Web Search MCP',
    url: 'mcp://web-search',
    isConnected: true,
    tools: [
      {
        name: 'web_search',
        description: 'Search the web for current information',
        inputSchema: { query: 'string' },
        serverId: 'web-search'
      }
    ]
  },
  {
    id: 'filesystem',
    name: 'Filesystem MCP',
    url: 'mcp://filesystem',
    isConnected: false,
    tools: [
      {
        name: 'read_file',
        description: 'Read contents of a local file',
        inputSchema: { path: 'string' },
        serverId: 'filesystem'
      }
    ]
  }
];

@Injectable({ providedIn: 'root' })
export class McpClientService {

  private _servers = signal<McpServer[]>(MOCK_SERVERS);
  private _executions = signal<ToolExecution[]>([]);

  readonly servers = this._servers.asReadonly();
  readonly executions = this._executions.asReadonly();

  readonly connectedServers = () =>
    this._servers().filter(s => s.isConnected);

  readonly availableTools = () =>
    this.connectedServers().flatMap(s => s.tools);

  async executeTool(
    tool: McpTool,
    input: Record<string, unknown>
  ): Promise<string> {

    // Registrar la ejecución
    const execution: ToolExecution = {
      id: crypto.randomUUID(),
      tool,
      input,
      status: 'running',
      startedAt: new Date()
    };

    this._executions.update(execs => [execution, ...execs]);

    try {
      const output = await this.runTool(tool.name, input);

      this._executions.update(execs =>
        execs.map(e => e.id === execution.id
          ? { ...e, status: 'done', output, finishedAt: new Date() }
          : e
        )
      );

      return output;

    } catch (error) {
      this._executions.update(execs =>
        execs.map(e => e.id === execution.id
          ? { ...e, status: 'error', output: String(error), finishedAt: new Date() }
          : e
        )
      );

      throw error;
    }
  }

  toAnthropicTools(): object[] {
    return this.availableTools().map(tool => ({
      name: tool.name,
      description: tool.description,
      input_schema: {
        type: 'object',
        properties: tool.inputSchema,
        required: Object.keys(tool.inputSchema)
      }
    }));
  }

  toggleServer(serverId: string): void {
    this._servers.update(servers =>
      servers.map(s => s.id === serverId
        ? { ...s, isConnected: !s.isConnected }
        : s
      )
    );
  }

  clearExecutions(): void {
    this._executions.set([]);
  }

  // Simulación de herramientas — en producción esto sería una llamada al proxy backend
  private async runTool(
    toolName: string,
    input: Record<string, unknown>
  ): Promise<string> {

    // Simular latencia de red
    await this.delay(800 + Math.random() * 400);

    switch (toolName) {
      case 'search_repositories':
        return JSON.stringify({
          repositories: [
            { name: `${input['query']}-starter`, stars: 1200, language: input['language'] || 'TypeScript' },
            { name: `awesome-${input['query']}`, stars: 890, language: input['language'] || 'TypeScript' },
            { name: `${input['query']}-examples`, stars: 450, language: input['language'] || 'TypeScript' }
          ]
        });

      case 'web_search':
        return JSON.stringify({
          results: [
            { title: `${input['query']} — Official Docs`, url: 'https://docs.example.com', snippet: 'Official documentation and guides...' },
            { title: `Understanding ${input['query']}`, url: 'https://blog.example.com', snippet: 'A comprehensive guide to...' }
          ]
        });

      case 'get_file_contents':
        return `// Contents of ${input['path']}\nexport const example = 'mock content';`;

      case 'read_file':
        return `File contents of ${input['path']} (simulated)`;

      default:
        throw new Error(`Tool ${toolName} not implemented`);
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}