import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { AgentEvent } from '../models/agent-event.model';
import { ChatMessage } from '../models/message.model';

@Injectable({ providedIn: 'root' })
export class AgentApiService {

  private readonly API_URL = `${environment.apiUrl}/llm/agent/stream`;

  async *stream(
    messages: ChatMessage[],
    system: string,
    signal?: AbortSignal,
  ): AsyncGenerator<AgentEvent> {

    const response = await fetch(this.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, system }),
      signal,
    });

    if (!response.ok || !response.body) {
      yield { type: 'error', message: `Error del servidor: ${response.status}` };
      return;
    }

    const reader = response.body.getReader();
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

        const event = JSON.parse(line.slice(6)) as AgentEvent;
        yield event;

        if (event.type === 'done' || event.type === 'error') return;
      }
    }
  }
}