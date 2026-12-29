import { Injectable, signal, computed } from '@angular/core';
import { ChatMessage, Message, ToolCall } from '../models/message.model';
import { AgentApiService } from './agent-api.service';
import { AgentConfigService } from './agent-config.service';

@Injectable({ providedIn: 'root' })
export class AgentOrchestratorService {

  private _messages = signal<Message[]>([]);
  private _isLoading = signal<boolean>(false);
  private abortController: AbortController | null = null;

  readonly messages = this._messages.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly hasMessages = computed(() => this._messages().length > 0);

  constructor(
    private agentApi: AgentApiService,
    private config: AgentConfigService
  ) {}

  async sendMessage(userInput: string): Promise<void> {
    if (!userInput.trim() || this._isLoading()) return;

    // 1. Mensaje del usuario
    const userMessage = this.createMessage('user', userInput);
    this._messages.update(msgs => [...msgs, userMessage]);
    this._isLoading.set(true);

    // 2. Mensaje del asistente, vacío; guardamos su id
    const assistantMessage = this.createMessage('assistant', '', 'streaming');
    this._messages.update(msgs => [...msgs, assistantMessage]);
    const id = assistantMessage.id;

    this.abortController = new AbortController();

    try {
      const history = this.buildHistory();

      // 3. Cada evento del agente actualiza el mensaje del asistente, por su id
      for await (const event of this.agentApi.stream(
        history,
        this.config.systemPrompt(),
        this.abortController.signal,
      )) {
        switch (event.type) {
          case 'text_delta':
            this.appendText(id, event.text);
            break;
          case 'tool_start':
            this.addToolCall(id, {
              id: event.id,
              name: event.name,
              input: event.input as Record<string, unknown>,
              status: 'running',
            });
            break;
          case 'tool_end':
            this.updateToolCall(id, event.id, event.isError ? 'error' : 'done');
            break;
          case 'done':
            this.updateStatus(id, 'done');
            break;
          case 'error':
            this.setError(id, event.message);
            console.error('Error del agente:', event.message);
            break;
        }
      }

    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        this.updateStatus(id, 'done');
      } else {
        // fetch lanza TypeError si no llega al servidor (apagado, sin red, CORS)
        this.setError(id, 'No se ha podido conectar con el servidor. Comprueba tu conexión.');
        console.error('Error sending message:', error);
      }
    } finally {
      this._isLoading.set(false);
      this.abortController = null;
    }
  }

  stop(): void {
    this.abortController?.abort();
  }

  clearMessages(): void {
    this._messages.set([]);
  }

  private buildHistory(): ChatMessage[] {
    return this._messages()
      .filter(m => m.role === 'user' || (m.role === 'assistant' && m.status === 'done'))
      .map(m => ({ role: m.role as 'user' | 'assistant', content: m.content }));
  }

  private createMessage(
    role: Message['role'],
    content: string,
    status: Message['status'] = 'done'
  ): Message {
    return {
      id: crypto.randomUUID(),
      role,
      content,
      status,
      timestamp: new Date()
    };
  }

  // --- Actualizaciones por id: nunca dependemos de la posición ---

  private updateMessage(id: string, change: (m: Message) => Message): void {
    this._messages.update(msgs => msgs.map(m => (m.id === id ? change(m) : m)));
  }

  private appendText(id: string, text: string): void {
    this.updateMessage(id, m => ({ ...m, content: m.content + text }));
  }

  private updateStatus(id: string, status: Message['status']): void {
    this.updateMessage(id, m => ({ ...m, status }));
  }

  private setError(id: string, error: string): void {
    this.updateMessage(id, m => ({ ...m, status: 'error', error }));
  }

  private addToolCall(id: string, call: ToolCall): void {
    this.updateMessage(id, m => ({ ...m, toolCalls: [...(m.toolCalls ?? []), call] }));
  }

  private updateToolCall(id: string, toolId: string, status: ToolCall['status']): void {
    this.updateMessage(id, m => ({
      ...m,
      toolCalls: m.toolCalls?.map(c => (c.id === toolId ? { ...c, status } : c)),
    }));
  }
}