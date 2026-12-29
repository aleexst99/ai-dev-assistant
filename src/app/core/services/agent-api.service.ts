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
      yield { type: 'error', message: this.errorMessage(response.status) };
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

  /** Traduce el código HTTP a un mensaje que el usuario entienda. */
  private errorMessage(status: number): string {
    switch (status) {
      case 429:
        return 'Has hecho demasiadas peticiones. Espera un minuto y vuelve a intentarlo.';
      case 400:
        return 'La petición no es válida. Prueba a limpiar el chat y volver a escribir.';
      default:
        return `El servidor ha fallado (${status}). Inténtalo de nuevo en unos segundos.`;
    }
  }
}