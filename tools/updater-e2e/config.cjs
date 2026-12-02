'use strict';

const { readFileSync } = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');

const STAGES = { a: '20.2.0', b: '20.2.1' };
const REPOSITORY = {
  provider: 'github',
  owner: 'chrisirhc',
  repo: 'super-productivity',
  releaseType: 'release',
};

const createConfig = (stage, identity) => {
  if (!Object.hasOwn(STAGES, stage)) throw new Error('Choose test stage a or b');
  if (!/^[a-f0-9]{40}$/i.test(identity ?? '')) {
    throw new Error(
      'SP_UPDATER_E2E_IDENTITY must be a Developer ID certificate SHA-1 selector',
    );
  }
  const base = yaml.load(
    readFileSync(path.resolve(__dirname, '../../electron-builder.yaml'), 'utf8'),
  );
  return {
    ...base,
    // Builder's extends/deepAssign concatenates publish arrays. Replace them
    // before builder sees the config, rather than retaining a second provider.
    extends: null,
    files: base.files.filter((entry) => entry !== 'embedded.provisionprofile'),
    appId: 'dev.b65.super-productivity.updater-e2e',
    productName: 'Super Productivity Updater E2E',
    forceCodeSigning: true,
    afterPack: './tools/updater-e2e/after-pack.cjs',
    artifactName: 'sp-updater-e2e-${version}-${arch}.${ext}',
    extraMetadata: {
      ...base.extraMetadata,
      name: 'super-productivity-updater-e2e',
      productName: 'Super Productivity Updater E2E',
      version: STAGES[stage],
      // Isolated experiment only. The production config remains ZERO.
      desktopUpdateBuild: 1,
      repository: {
        type: 'git',
        url: 'https://github.com/chrisirhc/super-productivity.git',
      },
    },
    directories: { ...base.directories, output: `.tmp/updater-e2e/${stage}` },
    publish: [REPOSITORY],
    mac: {
      ...base.mac,
      appId: 'dev.b65.super-productivity.updater-e2e',
      identity,
      notarize: false,
      provisioningProfile: null,
      publish: [REPOSITORY],
      target: [
        { target: 'zip', arch: ['x64'] },
        { target: 'dmg', arch: ['x64'] },
      ],
    },
    dmg: { ...base.dmg, sign: true, publish: [REPOSITORY] },
  };
};

const requireDeveloperId = (listing, identity) => {
  const matches = [
    ...listing.matchAll(
      /^\s*\d+\)\s+([A-F0-9]{40})\s+"(Developer ID Application: [^"]+)"/gim,
    ),
  ];
  const match = matches.find(
    (entry) => entry[1].toLowerCase() === identity.toLowerCase(),
  );
  if (!match)
    throw new Error(
      'Selected valid Developer ID Application identity is not available in Keychain',
    );
  return match[2];
};

module.exports = { createConfig, requireDeveloperId, STAGES };
