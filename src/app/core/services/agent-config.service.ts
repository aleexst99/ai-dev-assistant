import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Rule, Skill } from '../models/agent-config.model';

const STORAGE_KEY = 'agent-config';

interface StoredConfig {
  rules: Rule[];
  activeSkillId: string | null;
}

@Injectable({ providedIn: 'root' })
export class AgentConfigService {

  private http = inject(HttpClient);

  // --- Estado ---
  private _rules = signal<Rule[]>([]);
  private _skills = signal<Skill[]>([]);
  private _activeSkillId = signal<string | null>(null);

  // --- Lo que ven los componentes (solo lectura) ---
  readonly rules = this._rules.asReadonly();
  readonly availableSkills = this._skills.asReadonly();

  readonly activeSkill = computed(() =>
    this._skills().find(s => s.id === this._activeSkillId()) ?? null
  );

  // El system prompt se recalcula solo cuando cambia una rule o la skill activa
  readonly systemPrompt = computed(() => {
    const parts: string[] = ['You are a helpful AI development assistant.'];

    const skill = this.activeSkill();
    if (skill) parts.push(skill.systemPrompt);

    this._rules()
      .filter(r => r.enabled)
      .forEach(r => parts.push(r.prompt));

    return parts.join('\n\n');
  });

  constructor() {
    // Las skills siempre vienen del JSON
    this.http
      .get<Skill[]>('assets/skills/default-skills.json')
      .subscribe(skills => this._skills.set(skills));

    // Las rules: si el usuario ya guardó las suyas, esas; si no, las del JSON
    const stored = this.loadStored();
    if (stored) {
      this._rules.set(stored.rules);
      this._activeSkillId.set(stored.activeSkillId);
    } else {
      this.http
        .get<Rule[]>('assets/rules/default-rules.json')
        .subscribe(rules => this._rules.set(rules));
    }
  }

  // --- Acciones ---

  toggleRule(id: string): void {
    this._rules.update(rules =>
      rules.map(r => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
    this.save();
  }

  addRule(rule: Omit<Rule, 'id'>): void {
    this._rules.update(rules => [...rules, { ...rule, id: crypto.randomUUID() }]);
    this.save();
  }

  removeRule(id: string): void {
    this._rules.update(rules => rules.filter(r => r.id !== id));
    this.save();
  }

  setSkill(id: string | null): void {
    this._activeSkillId.set(id);
    this.save();
  }

  // --- Persistencia en el navegador ---

  private save(): void {
    try {
      const config: StoredConfig = {
        rules: this._rules(),
        activeSkillId: this._activeSkillId(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Si localStorage no está disponible, la app sigue funcionando sin guardar
    }
  }

  private loadStored(): StoredConfig | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as StoredConfig) : null;
    } catch {
      return null;
    }
  }
}