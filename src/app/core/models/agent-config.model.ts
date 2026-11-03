export interface Rule {
  id: string;
  label: string;
  description: string;
  prompt: string;    // lo que se añade al system prompt cuando está activa
  enabled: boolean;
}

export interface Skill {
  id: string;
  label: string;
  description: string;
  systemPrompt: string;  // instrucciones específicas de esa skill
  tools: string[];       // nombres de herramientas MCP que necesita
}

export interface AgentConfig {
  activeSkill: Skill | null;
  rules: Rule[];
  agentName: string;
  model: string;
}