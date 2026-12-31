import { Component, inject, signal, ViewChild, ElementRef, AfterViewChecked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AgentOrchestratorService } from '../../core/services/agent-orchestrator.service';
import { AgentConfigService } from '../../core/services/agent-config.service';
import { AccessCodeService } from '../../core/services/access-code.service';
import { GatewayStatusService } from '../../core/services/gateway-status.service';
import { Message } from '../../core/models/message.model';
import { MarkdownComponent } from 'ngx-markdown';

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule,MarkdownComponent],
  templateUrl: './chat.component.html',
  styleUrl: './chat.component.scss'
})
export class ChatComponent implements AfterViewChecked {

  @ViewChild('messagesEnd') messagesEnd!: ElementRef;

  orchestrator = inject(AgentOrchestratorService);
  config = inject(AgentConfigService);
  accessCode = inject(AccessCodeService);
  gateway = inject(GatewayStatusService);

  userInput = signal('');
  codeInput = signal('');
  checkingCode = signal(false);
  codeError = signal('');

  constructor() {
    // Lo despertamos ya, para que esté listo cuando el usuario escriba
    this.gateway.ensureAwake();
  }

  ngAfterViewChecked(): void {
    this.scrollToBottom();
  }

  async onSend(): Promise<void> {
    const text = this.userInput().trim();
    if (!text) return;
    this.userInput.set('');
    await this.orchestrator.sendMessage(text);
  }

  async onSaveCode(): Promise<void> {
    const code = this.codeInput().trim();
    if (!code || this.checkingCode()) return;

    this.checkingCode.set(true);
    this.codeError.set('');

    const result = await this.accessCode.verifyAndSave(code);

    this.checkingCode.set(false);
    if (result === 'ok') {
      this.codeInput.set('');
    } else if (result === 'invalid') {
      this.codeError.set('Código incorrecto.');
    } else {
      this.codeError.set('No se ha podido comprobar el código. Inténtalo de nuevo en un momento.');
    }
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.onSend();
    }
  }


  toolLabel(name: string): string {
    const labels: Record<string, string> = {
      get_npm_package: 'Consultando npm',
      search_repositories: 'Buscando en GitHub',
    };
    return labels[name] ?? name;
  }

  trackById(_: number, msg: Message): string {
    return msg.id;
  }

  private scrollToBottom(): void {
    this.messagesEnd?.nativeElement.scrollIntoView({ behavior: 'smooth' });
  }
}