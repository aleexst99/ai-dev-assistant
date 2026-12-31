import { Injectable, computed, inject, signal } from '@angular/core';
import { environment } from '../../../environments/environment';
import { GatewayStatusService } from './gateway-status.service';

const STORAGE_KEY = 'access-code';

/**
 * Guarda el código de acceso de la demo.
 *
 * No es la clave de Anthropic (esa solo la tiene el gateway): es un código
 * compartido que el gateway comprueba en la cabecera `x-access-code`.
 * Se guarda en localStorage para no pedirlo en cada visita.
 */
@Injectable({ providedIn: 'root' })
export class AccessCodeService {
  private readonly gateway = inject(GatewayStatusService);
  private readonly _code = signal<string>(this.load());

  readonly code = this._code.asReadonly();
  readonly hasCode = computed(() => this._code().length > 0);

  /**
   * Pregunta al gateway si el código es válido (POST /auth/verify).
   * Solo lo guarda si lo es. Devuelve:
   * - 'ok': código válido y guardado
   * - 'invalid': el gateway ha respondido 401
   * - 'error': no se ha podido comprobar (sin conexión, límite de peticiones…)
   */
  async verifyAndSave(code: string): Promise<'ok' | 'invalid' | 'error'> {
    const value = code.trim();
    if (!(await this.gateway.ensureAwake())) return 'error';
    try {
      const response = await fetch(`${environment.apiUrl}/auth/verify`, {
        method: 'POST',
        headers: { 'x-access-code': value },
      });
      if (response.status === 401) return 'invalid';
      if (!response.ok) return 'error';
      this.set(value);
      return 'ok';
    } catch {
      return 'error';
    }
  }

  set(code: string): void {
    const value = code.trim();
    this._code.set(value);
    this.save(value);
  }

  clear(): void {
    this._code.set('');
    this.save('');
  }

  private load(): string {
    try {
      return localStorage.getItem(STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  }

  private save(value: string): void {
    try {
      if (value) localStorage.setItem(STORAGE_KEY, value);
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Sin localStorage (modo privado estricto): el código vive solo en memoria
    }
  }
}
