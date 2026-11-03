import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AgentConfigService } from '../../core/services/agent-config.service';

@Component({
  selector: 'app-config',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './config.component.html',
  styleUrl: './config.component.scss'
})
export class ConfigComponent {
  configService = inject(AgentConfigService);

  newRuleLabel = signal('');
  newRulePrompt = signal('');
  newRuleDescription = signal('');
  showAddRule = signal(false);
  apiKeyValue = signal(localStorage.getItem('anthropic_api_key') ?? '');
  apiKeyVisible = signal(false);

  readonly models = [
    { id: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6' },
    { id: 'claude-opus-4-8', label: 'Claude Opus 4.8' },
    { id: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5' }
  ];

  saveApiKey(): void {
    const key = this.apiKeyValue().trim();
    if (key) localStorage.setItem('anthropic_api_key', key);
    else localStorage.removeItem('anthropic_api_key');
  }

  addRule(): void {
    const label = this.newRuleLabel().trim();
    const prompt = this.newRulePrompt().trim();
    if (!label || !prompt) return;
    this.configService.addRule({
      label,
      description: this.newRuleDescription().trim() || label,
      prompt,
      enabled: true
    });
    this.newRuleLabel.set('');
    this.newRulePrompt.set('');
    this.newRuleDescription.set('');
    this.showAddRule.set(false);
  }
}
