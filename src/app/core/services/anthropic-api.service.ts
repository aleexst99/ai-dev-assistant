import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

export interface AnthropicMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface StreamEvent {
  type: 'text_delta' | 'tool_use' | 'tool_input_delta' | 'done' | 'error';
  text?: string;
  toolName?: string;
  toolInput?: Record<string, unknown>;
  toolCallId?: string;
  error?: string;
}

@Injectable({ providedIn: 'root' })
export class AnthropicApiService {

  private readonly API_URL = `${environment.apiUrl}/llm/chat/stream`;

  async *stream(
    messages: AnthropicMessage[],
    systemPrompt: string,
    tools: object[] = [] // sin uso por ahora: las tools vuelven en la semana 4
  ): AsyncGenerator<StreamEvent> {

    const body = {
      messages,
      system: systemPrompt,
    };

    const response = await fetch(this.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      yield { type: 'error', error: `API error: ${response.status}` };
      return;
    }

    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const data = line.slice(6).trim();

        try {
          const event = JSON.parse(data);
          const parsed = this.parseEvent(event);
          if (parsed) yield parsed;
          if (parsed?.type === 'done' || parsed?.type === 'error') return;
        } catch {
          // línea incompleta o JSON inválido: se ignora
        }
      }
    }

    yield { type: 'done' };
  }

  // Acumula el JSON de entrada de cada tool por índice de bloque
  private toolInputBuffers: Record<number, string> = {};
  private toolBlocks: Record<number, { name: string; id: string }> = {};

  private parseEvent(event: Record<string, unknown>): StreamEvent | null {
    const type = event['type'];

    if (type === 'content_block_start') {
      const index = event['index'] as number;
      const block = event['content_block'] as Record<string, unknown>;
      if (block?.['type'] === 'tool_use') {
        this.toolBlocks[index] = { name: block['name'] as string, id: block['id'] as string };
        this.toolInputBuffers[index] = '';
        return null; // se emite en content_block_stop
      }
      return null;
    }

    if (type === 'content_block_delta') {
      const index = event['index'] as number;
      const delta = event['delta'] as Record<string, unknown>;
      if (delta?.['type'] === 'text_delta') {
        return { type: 'text_delta', text: delta['text'] as string };
      }
      if (delta?.['type'] === 'input_json_delta') {
        this.toolInputBuffers[index] = (this.toolInputBuffers[index] ?? '') + (delta['partial_json'] as string);
        return null;
      }
      return null;
    }

    if (type === 'content_block_stop') {
      const index = event['index'] as number;
      const block = this.toolBlocks[index];
      if (block) {
        let toolInput: Record<string, unknown> = {};
        try { toolInput = JSON.parse(this.toolInputBuffers[index] ?? '{}'); } catch { /* ignorar */ }
        delete this.toolBlocks[index];
        delete this.toolInputBuffers[index];
        return { type: 'tool_use', toolName: block.name, toolCallId: block.id, toolInput };
      }
      return null;
    }

    if (type === 'message_stop') {
      return { type: 'done' };
    }

    if (type === 'error') {
      const error = event['error'] as Record<string, unknown> | undefined;
      return { type: 'error', error: (error?.['message'] as string) ?? 'Error desconocido' };
    }

    return null;
  }
}