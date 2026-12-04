import type { DesktopUpdateState } from './desktop-update.model';

/** Startup-private check commands; no download or installation capability. */
export interface DesktopUpdateElectronApi {
  checkDesktopUpdates(): Promise<DesktopUpdateState>;
  setDesktopAutomaticUpdates(isEnabled: boolean): Promise<DesktopUpdateState>;
}
