import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { AgentEvent } from '../models/agent-event.model';
import { ChatMessage } from '../models/message.model';
import { AccessCodeService } from './access-code.service';
import { GatewayStatusService } from './gateway-status.service';

@Injectable({ providedIn: 'root' })
export class AgentApiService {

  private readonly API_URL = `${environment.apiUrl}/llm/agent/stream`;
  private readonly accessCode = inject(AccessCodeService);
  private readonly gateway = inject(GatewayStatusService);

  async *stream(
    messages: ChatMessage[],
    system: string,
    signal?: AbortSignal,
  ): AsyncGenerator<AgentEvent> {

    // Esperamos aquí para no repetir nunca el POST, que gasta tokens
    if (!(await this.untilAwake(signal))) {
      yield { type: 'error', message: 'El servidor no responde. Inténtalo de nuevo en unos minutos.' };
      return;
    }

    const response = await fetch(this.API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-access-code': this.accessCode.code(),
      },
      body: JSON.stringify({ messages, system }),
      signal,
    });

    if (!response.ok || !response.body) {
      // Código incorrecto: lo borramos para que el chat lo vuelva a pedir
      if (response.status === 401) this.accessCode.clear();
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

  /** Espera al gateway, pero se corta con AbortError si el usuario pulsa Detener. */
  private untilAwake(signal?: AbortSignal): Promise<boolean> {
    return new Promise((resolve, reject) => {
      signal?.throwIfAborted();
      signal?.addEventListener('abort', () => reject(signal.reason), { once: true });
      this.gateway.ensureAwake().then(resolve, reject);
    });
  }

  /** Traduce el código HTTP a un mensaje que el usuario entienda. */
  private errorMessage(status: number): string {
    switch (status) {
      case 401:
        return 'El código de acceso no es correcto. Vuelve a introducirlo.';
      case 429:
        return 'Has hecho demasiadas peticiones. Espera un minuto y vuelve a intentarlo.';
      case 400:
        return 'La petición no es válida. Prueba a limpiar el chat y volver a escribir.';
      default:
        return `El servidor ha fallado (${status}). Inténtalo de nuevo en unos segundos.`;
    }
  }
}