# Isolated macOS updater experiment

This branch is a local test harness, **not an upstream PR**. It builds signed,
non-notarized Intel macOS A (20.2.0) and B (20.2.1) from the same updater source.
It does not yet test updating into a B that lacks updater code.

## Isolation and trust boundaries

- Worktree: `/Users/chris/code/super-productivity-updater-e2e`.
- Branch: `test/fork-macos-updater`, based on `dab906354f`.
- Bundle ID: `dev.b65.super-productivity.updater-e2e`.
- Product name: `Super Productivity Updater E2E`.
- Package name: `super-productivity-updater-e2e`.
- Both possible default profile names differ from the normal app. Verify the
  actual running profile before adding data or invoking installation. Do not
  copy a production profile or provide sync/integration credentials.
- Startup does not register the normal app's URL protocol. The experiment cannot
  claim its link handler; native updater relaunch does not need this protocol.
- All updater metadata, downloads, fallback links and publishing configuration
  point at `chrisirhc/super-productivity`, never upstream.
- Only `build/electron-builder.updater-e2e.cjs` sets the experimental build
  approval to 1 and notarization to false. Production YAML remains approved=0
  and notarize=true; production release validation is unchanged.
- A valid Developer ID Application identity is mandatory. No ad-hoc fallback.
- Upstream provisioning-profile configuration and the ASAR file inclusion are
  removed. Keep this test worktree free of `.provisionprofile` files, since the
  signing library otherwise auto-discovers profiles in its working directory.
- A and B use the same signing identity. Verify their actual team IDs, signatures,
  bundle IDs, versions, architectures and hashes before execution/publication.
- Initial test is signed replacement mechanics, not notarization or distribution
  acceptance. Normal signing may request an Apple timestamp; no app binary is
  submitted for notarization. Do not disable Gatekeeper or signature verification.
  Stop and record any OS trust block.
- Building does not publish, install or launch anything. No Actions secrets or
  App Store Connect API key are needed for these local builds.

## 1. Make a signing identity available

As of 2026-12-02, `security find-identity -v -p codesigning` reports one valid
Developer ID Application identity after the matching `.p12` was imported. A
standalone signing probe verifies successfully. Private-key authorization was
completed interactively; no private keys/passwords were sent through chat.

If an existing Developer ID Application identity is available on another Mac,
import its encrypted `.p12` into the login Keychain locally. Do not send its
password or private key through chat, Git or a public artifact.

Otherwise, the simplest bootstrap is Xcode Settings > Accounts > your paid
Developer team > Manage Certificates > + > Developer ID Application. Complete
Apple login/2FA and Keychain authorization yourself. Do not revoke existing
certificates to make room; stop if the team has reached its certificate limit.

For a CLI-generated CSR instead, run in an interactive terminal:

```sh
cd /Users/chris/code/super-productivity-updater-e2e
npm run updater:e2e:csr
```

This creates a passphrase-encrypted private key and public CSR outside Git under
`~/.config/super-productivity-updater-e2e/signing/`. Upload only the `.csr` at
<https://developer.apple.com/account/resources/certificates/add>, selecting
Developer ID Application. Issuance still requires your authenticated Apple
account. The downloaded certificate must be combined with its matching private
key and imported locally before signing; downloading a certificate alone does
not create a usable signing identity. The Xcode route avoids that manual import.

No notarization credentials or App Store Connect API key are required here.

## 2. Build locally

Use a physical `node_modules` in this worktree (`npm ci`, or a local filesystem
clone of the identical installed tree). Do not symlink it to another checkout:
a real signed launch reproduced missing transitive packages with that layout.
The test after-pack hook now audits required runtime package closure before
signing; build-only `electron/scripts/` files are excluded from the archive.

Select the public SHA-1 certificate selector shown by `security find-identity`,
not a secret/private key. Use the same selector for both stages:

```sh
export SP_UPDATER_E2E_IDENTITY='<40-character Developer ID certificate selector>'
npm run updater:e2e:build -- a
npm run updater:e2e:build -- b
```

Run these commands in an interactive Terminal session if signing from the
background agent waits for authorization. This session successfully signed the
first A/B pair; no Keychain ACLs or OS trust settings were changed by scripts.

Outputs are `.tmp/updater-e2e/a/` and `.tmp/updater-e2e/b/`, including signed ZIPs,
DMGs and `latest-mac.yml`. Builds always pass `--publish never`. The script
briefly adjusts this disposable worktree's package version so frontend and native
versions match, restoring the exact original file in `finally`. Do not build
concurrently or edit `package.json` during a build. After a forced process kill,
inspect `git diff -- package.json` before proceeding.

## 3. Release and execute — native Intel A→B passed (2026-12-03)

Before any push/tag/release, disable Actions **on this fork only**, or explicitly
audit and disable every unrelated workflow it could trigger. Inspection on
2026-12-01 found Actions enabled but zero registered workflows; pushing workflow
files may change that. Do not assume zero workflows remains safe after a push.
Do not upload local signing keys as repository secrets.

Publish B only to `chrisirhc/super-productivity`, with a stable semver tag and a
published, non-prerelease release. MacUpdater cannot use a draft or a DMG-only
release. Label the release as an isolated, non-notarized x64 experiment, not a
production download. Verify feed asset hashes and signatures before publishing.
Do not replace existing tags or published releases; choose fresh test versions
if these versions already exist.

Install A under a distinct writable Applications path, such as
`~/Applications/Super Productivity Updater E2E.app`. Verify default profile,
executable path and bundle identity before proceeding. Never target the normal
app installation. Use only disposable tasks and no sync credentials.

Exercise opt-in check, download, cancel/retry and explicit restart. Record native
A/B versions and actual task/time persistence after B launches. Check failed
handoff recovery and normal quit behavior. Before invoking the installer,
establish that no second process/profile can retain writers to the test
installation. A different bundle ID/profile does not by itself prove exclusive
ownership; native execution remains blocked until that check is established.

This does not satisfy notarized/Gatekeeper distribution, Apple Silicon, Windows,
production signer continuity or general multiple-process acceptance. Leave
upstream approval at zero.

## Validation so far

- Real electron-builder config inheritance/schema validation passes. A regression
  test caught inherited publishing arrays retaining a second provider; the test
  config now replaces those arrays before builder merges configuration.
- Tool and Electron suites pass; all 25 update-check Angular tests pass.
- Changed TypeScript/CJS files pass `checkFile`; full typecheck passes.
- A real missing-certificate build attempt fails before modifying `package.json`
  or starting a build; there is no unsigned fallback. CSR script syntax passes.
- First signed A/B pair built and passed actual native signature verification of
  ZIP apps, signed DMGs and their mounted apps; certificate fingerprint/team,
  x64 architecture, versions, artifact sizes/SHA-512 and fork feeds matched.
  The original ASAR check passed, but it checked exclusions/relative imports,
  not runtime dependency closure. That result did not establish launchability.
- A prelaunch audit found the normal URL-protocol registration attempt. It is
  removed on this test branch; rebuilt artifacts must pass the same checks.
- Both rebuilt archives passed signatures/hashes and the URL-handler check.
  A was copied to the distinct `~/Applications` path and launched normally via
  LaunchServices. Startup failed before creating its profile: `jsonfile` could
  not load `universalify` (and other required transitive modules were missing).
  Node-inspector diagnostics confirmed an application packaging error, not a
  Gatekeeper rejection. No updater handoff occurred; the failed process stopped.
- Required package-closure tests first reproduced three false passes in the
  original verifier (missing direct, transitive and host-fallback dependencies).
  The verifier now rejects the real broken archive with 20 missing runtime
  dependencies, and separately identified the dev-only build script to prune.
- Fork Actions are disabled; test branch `test/fork-macos-updater` was pushed
  only to `chrisirhc/super-productivity`; zero workflow runs were triggered.
- Physical dependency-tree rebuild succeeded from `60650c05e2`. Both rebuilt
  ZIPs/DMGs passed actual signatures, mounted-app verification, certificate/team,
  hashes, versions, fork feeds, disabled production protocol registration and
  required package closure (39 runtime manifests). A now launches normally.
- A's verified running profile is
  `/Users/chris/Library/Application Support/Super Productivity Updater E2E`;
  initial checks/downloads were both off and capability was `self-install`.
- A disposable task was created through the UI, tracked briefly, then paused.
  Actual BackupService UI export records task `K3ibRZ-lUnPmx3KhGOLXt`,
  `timeSpent = 121999`, `timeEstimate = 300000`, and day `2026-12-02`.
  Full backups remain local; no real user data/sync credentials were supplied.
- B is published only on the fork:
  <https://github.com/chrisirhc/super-productivity/releases/tag/v20.2.1>.
  All five uploaded asset sizes and GitHub SHA-256 digests matched local files
  before the draft was published as stable. No published assets were replaced.
- Automatic checks/downloads were enabled through A's owning setting. The real
  fork check/download reached `ready`, version `20.2.1`, download 100%.
- A single test main process was verified across profiles before requesting
  restart through the trusted UI. This is operational isolation, not a general
  cross-profile admission proof. The user approved native Save and restart;
  Squirrel replaced A and launched B under a new process.
- Actual installed version **20.2.1**, strict/deep signature and signing team
  passed. Installed ASAR bytes exactly match the signed B candidate.
- Native relaunch omitted the diagnostic port. After a normal quit and cold
  relaunch, a second real BackupService UI export preserved the **entire task
  object**, including the same ID, **121999 ms** total/per-day time and
  **300000 ms** estimate. Local check/download consent remained enabled.
- The tracked task was paused before handoff. This does not prove native active
  timer cutoffs, signature rejection/recovery, destination without updater,
  custom-profile launch-argument continuity, notarized distribution, production
  signer continuity, Windows/Apple Silicon or general multi-process ownership.
- After verification, automatic checks/downloads were deliberately disabled in
  the test profile and B quit normally. Installation and fixture data remain
  available for inspection; full fixture backups stay local.
- [Native acceptance evidence](https://static.slt.b65.dev/super-productivity-updater-native-acceptance.json).
  No notarization or upstream publication/approval occurred. Fork Actions remain
  disabled with zero workflow runs. Upstream approval remains zero.
