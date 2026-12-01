'use strict';

const { execFileSync, spawnSync } = require('node:child_process');
const { readFileSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const { createConfig, requireDeveloperId } = require('./config.cjs');

const root = path.resolve(__dirname, '../..');
const stage = process.argv[2];
const identity = process.env.SP_UPDATER_E2E_IDENTITY;
const config = createConfig(stage, identity);
if (process.platform !== 'darwin' || process.arch !== 'x64') {
  throw new Error('This experiment targets the local Intel Mac only');
}
const listing = execFileSync(
  '/usr/bin/security',
  ['find-identity', '-v', '-p', 'codesigning'],
  { encoding: 'utf8' },
);
console.log(`Signing identity: ${requireDeveloperId(listing, identity)}`);
const packagePath = path.join(root, 'package.json');
const original = readFileSync(packagePath, 'utf8');
const metadata = JSON.parse(original);
const npm = process.env.npm_execpath;
if (!npm) throw new Error('Run through npm run updater:e2e:build -- a|b');
const run = (args) => {
  const result = spawnSync(process.execPath, [npm, ...args], {
    cwd: root,
    env: { ...process.env, SP_UPDATER_E2E_STAGE: stage },
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(`Build command failed (${result.status ?? result.signal})`);
};
try {
  // Keep the renderer's displayed version consistent with the signed bundle.
  // Only this disposable worktree is changed, and the exact file is restored.
  writeFileSync(
    packagePath,
    `${JSON.stringify({ ...metadata, version: config.extraMetadata.version }, null, 2)}\n`,
  );
  run(['run', 'quiet', '--', 'buildFrontend:prod:es6']);
  run(['run', 'quiet', '--', 'electron:build']);
  run([
    'run',
    'quiet',
    '--',
    'electronBuilderOnly',
    '--config',
    'build/electron-builder.updater-e2e.cjs',
    '--mac',
    '--publish',
    'never',
  ]);
  console.log(
    `Built ${stage}: ${path.join(root, config.directories.output)}; nothing published or installed`,
  );
} finally {
  writeFileSync(packagePath, original);
}
