export interface McpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  serverId: string;    // de qué servidor MCP viene
}

export interface McpServer {
  id: string;
  name: string;
  url: string;
  isConnected: boolean;
  tools: McpTool[];
}

export type ToolExecutionStatus = 'idle' | 'running' | 'done' | 'error';

export interface ToolExecution {
  id: string;
  tool: McpTool;
  input: Record<string, unknown>;
  output?: string;
  status: ToolExecutionStatus;
  startedAt: Date;
  finishedAt?: Date;
}