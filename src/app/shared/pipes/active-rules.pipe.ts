import { Pipe, PipeTransform } from '@angular/core';
import { Rule } from '../../core/models/agent-config.model';

@Pipe({ name: 'activeRules', standalone: true, pure: false })
export class ActiveRulesPipe implements PipeTransform {
  transform(rules: Rule[]): string {
    const count = rules.filter(r => r.enabled).length;
    return count === 0 ? 'none' : `${count}`;
  }
}
