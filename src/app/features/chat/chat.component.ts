import { Component, inject, signal, ViewChild, ElementRef, AfterViewChecked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AgentOrchestratorService } from '../../core/services/agent-orchestrator.service';
import { AgentConfigService } from '../../core/services/agent-config.service';
import { Message } from '../../core/models/message.model';

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chat.component.html',
  styleUrl: './chat.component.scss'
})
export class ChatComponent implements AfterViewChecked {

  @ViewChild('messagesEnd') messagesEnd!: ElementRef;

  orchestrator = inject(AgentOrchestratorService);
  config = inject(AgentConfigService);

  userInput = signal('');

  ngAfterViewChecked(): void {
    this.scrollToBottom();
  }

  async onSend(): Promise<void> {
    const text = this.userInput().trim();
    if (!text) return;
    this.userInput.set('');
    await this.orchestrator.sendMessage(text);
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.onSend();
    }
  }

  parseMarkdown(text: string): string {
    return text
      .replace(/^### (.+)$/gm, '<h3>$1</h3>')
      .replace(/^## (.+)$/gm, '<h2>$1</h2>')
      .replace(/^# (.+)$/gm, '<h1>$1</h1>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`(.+?)`/g, '<code>$1</code>')
      .replace(/^- (.+)$/gm, '<li>$1</li>')
      .replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>')
      .replace(/\n\n/g, '</p><p>')
      .replace(/^(?!<[a-z])/gm, '')
      .trim();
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