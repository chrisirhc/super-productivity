import { TestBed } from '@angular/core/testing';
import { DesktopUpdateBridgeService } from './desktop-update-bridge.service';
import { IS_ELECTRON_TOKEN } from '../../app.constants';
import { DesktopUpdateElectronApi } from '../../../../electron/shared-with-frontend/desktop-update-api.model';
import { createOneShotApiConsumer } from '../../../../electron/shared-with-frontend/one-shot-api-consumer';

describe('DesktopUpdateBridgeService', () => {
  let originalEa: unknown;
  let api: jasmine.SpyObj<DesktopUpdateElectronApi>;
  let consume: jasmine.Spy;

  beforeEach(() => {
    originalEa = window.ea;
    api = jasmine.createSpyObj<DesktopUpdateElectronApi>('privateUpdater', [
      'checkDesktopUpdates',
      'setDesktopAutomaticUpdates',
    ]);
    consume = jasmine
      .createSpy('consume')
      .and.callFake(createOneShotApiConsumer(() => api));
    (window as unknown as { ea: unknown }).ea = { consumeDesktopUpdateApi: consume };
    TestBed.configureTestingModule({
      providers: [{ provide: IS_ELECTRON_TOKEN, useValue: true }],
    });
  });

  afterEach(() => {
    (window as unknown as { ea: unknown }).ea = originalEa;
  });

  it('claims once, keeps the API private, and forwards trusted commands', () => {
    const bridge = TestBed.inject(DesktopUpdateBridgeService);
    expect(bridge.isAvailable()).toBeFalse();
    bridge.initialize();
    bridge.initialize();
    expect(consume).toHaveBeenCalledTimes(1);
    expect(consume()).toBeNull();
    expect(Object.values(bridge)).not.toContain(api);
    bridge.checkDesktopUpdates();
    bridge.setDesktopAutomaticUpdates(true);
    expect(api.checkDesktopUpdates).toHaveBeenCalledTimes(1);
    expect(api.setDesktopAutomaticUpdates).toHaveBeenCalledOnceWith(true);
  });

  it('never claims a capability in a web build', () => {
    TestBed.overrideProvider(IS_ELECTRON_TOKEN, { useValue: false });
    const bridge = TestBed.inject(DesktopUpdateBridgeService);
    bridge.initialize();
    expect(consume).not.toHaveBeenCalled();
    expect(bridge.isAvailable()).toBeFalse();
  });

  it('does not retry a missing startup capability after untrusted code could load', () => {
    consume.and.returnValue(null);
    const bridge = TestBed.inject(DesktopUpdateBridgeService);
    bridge.initialize();
    consume.and.returnValue(api);
    bridge.initialize();
    expect(consume).toHaveBeenCalledTimes(1);
    expect(bridge.isAvailable()).toBeFalse();
    expect(() => bridge.checkDesktopUpdates()).toThrowError('UPDATES_UNAVAILABLE');
  });
});
