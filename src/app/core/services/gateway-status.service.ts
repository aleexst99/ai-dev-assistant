import { Injectable, signal } from '@angular/core';
import { environment } from '../../../environments/environment';

export const SLOW_MS = 2_500;
export const RETRY_MS = 5_000;
export const MAX_ATTEMPTS = 12;
/** Render apaga el gateway tras 15 minutos sin tráfico: antes de eso lo damos por despierto. */
export const AWAKE_MS = 10 * 60_000;

/**
 * El gateway está en un plan gratuito que se duerme cuando nadie lo usa.
 *
 * Antes de cada petición esperamos a que responda a `GET /`, que es gratis.
 * Así nunca hay que repetir la petición al agente, que gasta tokens.
 */
@Injectable({ providedIn: 'root' })
export class GatewayStatusService {
  private readonly _waking = signal(false);
  private lastContact = 0;
  private pending: Promise<boolean> | null = null;

  /** true mientras el gateway tarda más de lo normal en responder. */
  readonly waking = this._waking.asReadonly();

  /**
   * Se resuelve con true cuando el gateway responde y con false si no lo consigue.
   * Las llamadas simultáneas comparten la misma espera.
   */
  ensureAwake(): Promise<boolean> {
    if (Date.now() - this.lastContact < AWAKE_MS) return Promise.resolve(true);

    this.pending ??= this.waitForGateway().finally(() => (this.pending = null));
    return this.pending;
  }

  private async waitForGateway(): Promise<boolean> {
    const slow = setTimeout(() => this._waking.set(true), SLOW_MS);
    try {
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        if (await this.responds()) {
          this.lastContact = Date.now();
          return true;
        }
        if (attempt < MAX_ATTEMPTS) await new Promise((r) => setTimeout(r, RETRY_MS));
      }
      return false;
    } finally {
      clearTimeout(slow);
      this._waking.set(false);
    }
  }

  private async responds(): Promise<boolean> {
    try {
      const response = await fetch(environment.apiUrl, { cache: 'no-store' });
      // Un 429 también cuenta: si limita peticiones, está despierto
      return ![502, 503, 504].includes(response.status);
    } catch {
      return false;
    }
  }
}
