---
title: Desktop updates
type: reference
domain: super-productivity
---

# Desktop updates

Desktop update controls cover release checks and manual update notices.
Stores and package managers update their own builds.

> [!NOTE]
> Not released yet: device-local release checks ship in the first stable release after v20.2.0.

## Settings

The update control appears under Settings → Miscellaneous on installations that permit checks.[^settings]

| Control                                             | Type    | Default |
| --------------------------------------------------- | ------- | ------- |
| Automatically check for new versions (desktop only) | Boolean | Off     |

Permission covers release checks, not downloads or installation.
It is local to this installation, outside task exports and sync.
Old synced settings do not enable it.[^consent]

With permission, background checking starts after about one minute and runs at most once per day, with jitter.
Manual checks bypass that interval, but not an in-flight request or rate-limit backoff.
Background failures do not produce error notifications.
Turning the control off cancels future scheduling and background work where cancellation is supported; a request already sent cannot be unsent.[^coordinator]

## Installation ownership

| Installation                                   | Update route                          |
| ---------------------------------------------- | ------------------------------------- |
| Direct macOS, Windows and AppImage builds      | Manual download                       |
| Flatpak and native Linux packages              | Software center or package manager    |
| Microsoft Store, Mac App Store, Snap           | Owning store; no app release requests |
| Development, unknown or administrator-disabled | No app release requests               |

These controls do not download updates or invoke an installer.[^eligibility]

## Requests

Checks contact GitHub's public latest-release endpoint.
Requests contain no cookies, credentials, task content or persistent installation identifier.[^requests]
Only newer stable release versions produce an update notice.[^coordinator]

## Administrator override

| Environment variable | Type   | Default | Disabling value |
| -------------------- | ------ | ------- | --------------- |
| `SP_DISABLE_UPDATES` | String | Unset   | `1`             |

The disabling value overrides stored permission for that app process.
It prevents manual and background app release requests.[^requests]
It does not disable installation through the owning store, package manager or a manually obtained installer.

## Related

- [Update the desktop app](../how-to/update-the-desktop-app.md) — checking and manual installation steps

[^settings]: `src/app/ui/formly-desktop-update-settings/formly-desktop-update-settings.component.ts` — control visibility and save behavior.

[^consent]: `electron/desktop-update-coordinator.ts` and `src/app/features/config/form-cfgs/misc-settings-form.const.ts` — local consent and removal of the synced control.

[^coordinator]: `electron/desktop-update-coordinator.ts` and `src/app/core/update-check/update-check.service.ts` — scheduling, version admission, cancellation and foreground/background results.

[^eligibility]: `electron/update-eligibility.ts` and `electron/desktop-update-ipc.ts` — distribution routes without activating the engine or install ownership admission.

[^requests]: `electron/desktop-update-ipc.ts` — fixed public endpoint, request options and process-local policy override.
