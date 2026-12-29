export type MessageRole = 'user' | 'assistant' | 'tool';

export type MessageStatus = 'sending' | 'streaming' | 'done' | 'error';

export interface ToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
  status: 'running' | 'done' | 'error';
}

export interface ToolResult {
  toolCallId: string;
  content: string;
  isError: boolean;
}

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  status: MessageStatus;
  timestamp: Date;
  toolCalls?: ToolCall[];
  toolResult?: ToolResult;
  error?: string; // mensaje para el usuario cuando status es 'error'
  agentName?: string; // qué agente respondió (para A2A)
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}