import { Injectable, computed, signal } from '@angular/core';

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
  private readonly _code = signal<string>(this.load());

  readonly code = this._code.asReadonly();
  readonly hasCode = computed(() => this._code().length > 0);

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
