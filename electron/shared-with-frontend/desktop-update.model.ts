// This bridge deliberately exposes no engine objects, feed URLs or installer paths.
export type DesktopUpdateCapability =
  | 'self-install'
  | 'manual-download'
  | 'package-manager'
  | 'externally-managed'
  | 'disabled'
  | 'unavailable';
