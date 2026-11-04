import { Injectable, signal, computed } from '@angular/core';
import { Message } from '../models/message.model';
import { AnthropicApiService, AnthropicMessage } from './anthropic-api.service';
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
    private anthropic: AnthropicApiService,
    private config: AgentConfigService
  ) {}

  async sendMessage(userInput: string): Promise<void> {
    if (!userInput.trim() || this._isLoading()) return;

    // 1. Añadir mensaje del usuario
    const userMessage = this.createMessage('user', userInput);
    this._messages.update(msgs => [...msgs, userMessage]);
    this._isLoading.set(true);

    // 2. Preparar mensaje del asistente (vacío, se irá rellenando)
    const assistantMessage = this.createMessage('assistant', '', 'streaming');
    this._messages.update(msgs => [...msgs, assistantMessage]);

    try {
      this.abortController = new AbortController();

      // 3. Convertir historial al formato que espera la API
      const history = this.buildHistory();

      // 4. Llamar a la API y procesar el stream
      for await (const event of this.anthropic.stream(
        history,
        this.config.systemPrompt(),
        this.abortController.signal,
      )) {

        if (event.type === 'text_delta' && event.text) {
          this.appendToLastMessage(event.text);
        }

        if (event.type === 'tool_use') {
          this.addToolCallMessage(event.toolName!, event.toolCallId!);
        }

        if (event.type === 'done') {
          this.updateLastMessageStatus('done');
          break;
        }

        if (event.type === 'error') {
          this.updateLastMessageStatus('error');
          break;
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        this.updateLastMessageStatus('done');
      } else {
        this.updateLastMessageStatus('error');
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

  private buildHistory(): AnthropicMessage[] {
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

  private appendToLastMessage(text: string): void {
    this._messages.update(msgs => {
      const updated = [...msgs];
      const last = updated[updated.length - 1];
      updated[updated.length - 1] = { ...last, content: last.content + text };
      return updated;
    });
  }

  private addToolCallMessage(toolName: string, toolCallId: string): void {
    const toolMessage = this.createMessage('tool', `Usando herramienta: ${toolName}`);
    toolMessage.toolCalls = [{ id: toolCallId, name: toolName, input: {} }];
    this._messages.update(msgs => [...msgs, toolMessage]);
  }

  private updateLastMessageStatus(status: Message['status']): void {
    this._messages.update(msgs => {
      const updated = [...msgs];
      const last = updated[updated.length - 1];
      updated[updated.length - 1] = { ...last, status };
      return updated;
    });
  }
}