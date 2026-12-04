import { inject, Injectable } from '@angular/core';
import { IS_ELECTRON_TOKEN } from '../../app.constants';
import { DesktopUpdateElectronApi } from '../../../../electron/shared-with-frontend/desktop-update-api.model';
import { DesktopUpdateState } from '../../../../electron/shared-with-frontend/desktop-update.model';

/** Owns the one-shot updater API. Never expose it on a window or plugin API. */
@Injectable({ providedIn: 'root' })
export class DesktopUpdateBridgeService {
  private readonly _isElectron = inject(IS_ELECTRON_TOKEN);
  #api: DesktopUpdateElectronApi | null | undefined;

  initialize(): void {
    if (this.#api !== undefined) return;
    // Fail closed permanently if unavailable; never try to claim after plugins.
    this.#api = null;
    if (this._isElectron) this.#api = window.ea?.consumeDesktopUpdateApi?.() ?? null;
  }

  isAvailable(): boolean {
    return !!this.#api;
  }

  checkDesktopUpdates(): Promise<DesktopUpdateState> {
    return this._requireApi().checkDesktopUpdates();
  }

  setDesktopAutomaticUpdates(isEnabled: boolean): Promise<DesktopUpdateState> {
    return this._requireApi().setDesktopAutomaticUpdates(isEnabled);
  }

  private _requireApi(): DesktopUpdateElectronApi {
    if (!this.#api) throw new Error('UPDATES_UNAVAILABLE');
    return this.#api;
  }
}
