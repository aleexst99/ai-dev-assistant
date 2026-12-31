import { Component, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { AgentConfigService } from '../../core/services/agent-config.service';

@Component({
  selector: 'app-config',
  imports: [],
  templateUrl: './config.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './config.component.scss'
})
export class ConfigComponent {
  configService = inject(AgentConfigService);

  newRuleLabel = signal('');
  newRulePrompt = signal('');
  newRuleDescription = signal('');
  showAddRule = signal(false);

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