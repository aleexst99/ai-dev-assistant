import { Injectable, signal, computed } from '@angular/core';
import { AgentConfig, Rule, Skill } from '../models/agent-config.model';

const DEFAULT_RULES: Rule[] = [
  {
    id: 'lang-es',
    label: 'Responder en español',
    description: 'El agente siempre responde en español',
    prompt: 'Always respond in Spanish.',
    enabled: false
  },
  {
    id: 'concise',
    label: 'Respuestas concisas',
    description: 'El agente evita respuestas largas innecesarias',
    prompt: 'Keep responses concise and to the point.',
    enabled: false
  },
  {
    id: 'secure',
    label: 'Priorizar seguridad',
    description: 'El agente advierte sobre problemas de seguridad en el código',
    prompt: 'Always flag security vulnerabilities in code, even if not asked.',
    enabled: false
  }
];

const AVAILABLE_SKILLS: Skill[] = [
  {
    id: 'code-reviewer',
    label: 'Code Reviewer',
    description: 'Revisa código buscando bugs, mejoras y buenas prácticas',
    systemPrompt: 'You are an expert code reviewer. Analyze code for bugs, performance issues, security vulnerabilities, and adherence to best practices. Be specific and actionable.',
    tools: []
  },
  {
    id: 'doc-writer',
    label: 'Documentation Writer',
    description: 'Genera documentación técnica clara y estructurada',
    systemPrompt: 'You are a technical writer. Generate clear, structured documentation. Use markdown. Include examples.',
    tools: []
  },
  {
    id: 'web-researcher',
    label: 'Web Researcher',
    description: 'Busca y sintetiza información actualizada de la web',
    systemPrompt: 'You are a research assistant. Search for current information, synthesize findings, and present them clearly with sources.',
    tools: ['web_search']
  }
];

@Injectable({ providedIn: 'root' })
export class AgentConfigService {

  // Estado con Signals
  private _rules = signal<Rule[]>(this.loadRules());
  private _activeSkill = signal<Skill | null>(null);

  // Computed — se recalcula automáticamente cuando cambian las signals
  readonly rules = this._rules.asReadonly();
  readonly activeSkill = this._activeSkill.asReadonly();
  readonly availableSkills = signal<Skill[]>(AVAILABLE_SKILLS).asReadonly();

  readonly systemPrompt = computed(() => {
    const parts: string[] = [
      'You are a helpful AI development assistant.'
    ];

    const skill = this._activeSkill();
    if (skill) parts.push(skill.systemPrompt);

    const activeRules = this._rules().filter(r => r.enabled);
    activeRules.forEach(r => parts.push(r.prompt));

    return parts.join('\n\n');
  });

  toggleRule(id: string): void {
    this._rules.update(rules =>
      rules.map(r => r.id === id ? { ...r, enabled: !r.enabled } : r)
    );
    this.saveRules();
  }

  setSkill(skill: Skill | null): void {
    this._activeSkill.set(skill);
  }

  private saveRules(): void {
    const enabled = this._rules().filter(r => r.enabled).map(r => r.id);
    localStorage.setItem('agent-rules', JSON.stringify(enabled));
  }

  private loadRules(): Rule[] {
    try {
      const saved = localStorage.getItem('agent-rules');
      if (!saved) return DEFAULT_RULES;
      const enabledIds: string[] = JSON.parse(saved);
      return DEFAULT_RULES.map(r => ({ ...r, enabled: enabledIds.includes(r.id) }));
    } catch {
      return DEFAULT_RULES;
    }
  }
}