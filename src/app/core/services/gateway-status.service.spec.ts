import { TestBed, discardPeriodicTasks, fakeAsync, flushMicrotasks, tick } from '@angular/core/testing';
import { AWAKE_MS, GatewayStatusService, MAX_ATTEMPTS, RETRY_MS, SLOW_MS } from './gateway-status.service';

describe('GatewayStatusService', () => {
  const ok = () => Promise.resolve(new Response('ok'));
  let service: GatewayStatusService;
  let fetchSpy: jasmine.Spy;

  beforeEach(() => {
    service = TestBed.inject(GatewayStatusService);
    fetchSpy = spyOn(window, 'fetch');
  });

  it('reintenta hasta que el gateway responde y avisa mientras tanto', fakeAsync(() => {
    fetchSpy.and.returnValues(
      Promise.reject(new TypeError('Failed to fetch')),
      Promise.resolve(new Response(null, { status: 503 })),
      ok(),
    );
    let result: boolean | undefined;
    service.ensureAwake().then((r) => (result = r));

    flushMicrotasks();
    expect(service.waking()).toBeFalse();
    tick(SLOW_MS);
    expect(service.waking()).toBeTrue();
    tick(RETRY_MS * 2 - SLOW_MS);

    expect(result).toBeTrue();
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(service.waking()).toBeFalse();
  }));

  it('comparte la espera entre llamadas simultáneas', fakeAsync(() => {
    fetchSpy.and.callFake(ok);
    service.ensureAwake();
    service.ensureAwake();
    flushMicrotasks();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
  }));

  it('no vuelve a preguntar hasta que ha podido dormirse', fakeAsync(() => {
    fetchSpy.and.callFake(ok);
    service.ensureAwake();
    flushMicrotasks();
    service.ensureAwake();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    tick(AWAKE_MS);
    service.ensureAwake();
    flushMicrotasks();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  }));

  it('se rinde tras el máximo de intentos', fakeAsync(() => {
    fetchSpy.and.callFake(() => Promise.reject(new TypeError('Failed to fetch')));
    let result: boolean | undefined;
    service.ensureAwake().then((r) => (result = r));
    tick(RETRY_MS * MAX_ATTEMPTS);

    expect(result).toBeFalse();
    expect(fetchSpy).toHaveBeenCalledTimes(MAX_ATTEMPTS);
    expect(service.waking()).toBeFalse();
    discardPeriodicTasks();
  }));
});
