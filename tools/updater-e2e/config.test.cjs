'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');
const { createConfig, requireDeveloperId } = require('./config.cjs');
const identity = 'A'.repeat(40);

for (const stage of ['a', 'b']) {
  test(`stage ${stage} stays signed, isolated and fork-only without notarization`, () => {
    const config = createConfig(stage, identity);
    assert.equal(config.forceCodeSigning, true);
    assert.equal(config.mac.identity, identity);
    assert.equal(config.mac.notarize, false);
    assert.equal(config.mac.provisioningProfile, null);
    assert.equal(config.appId, config.mac.appId);
    const production = yaml.load(
      readFileSync(path.resolve(__dirname, '../../electron-builder.yaml'), 'utf8'),
    );
    assert.notEqual(config.appId, production.mac.appId);
    assert.notEqual(config.productName, production.productName);
    assert.equal(config.files.includes('embedded.provisionprofile'), false);
    assert.equal(config.extraMetadata.name, 'super-productivity-updater-e2e');
    assert.equal(config.extraMetadata.desktopUpdateBuild, 1);
    for (const publish of [config.publish, config.mac.publish, config.dmg.publish]) {
      assert.equal(publish[0].owner, 'chrisirhc');
      assert.equal(publish[0].repo, 'super-productivity');
      assert.equal(publish[0].releaseType, 'release');
    }
    assert.deepEqual(
      config.mac.target.map((entry) => entry.arch),
      [['x64'], ['x64']],
    );
  });
}

test('test config leaves production approval and notarization unchanged', () => {
  const root = path.resolve(__dirname, '../..');
  const production = yaml.load(
    readFileSync(path.join(root, 'electron-builder.yaml'), 'utf8'),
  );
  assert.equal(production.extraMetadata.desktopUpdateBuild, 0);
  assert.equal(production.mac.notarize, true);
  assert.equal(createConfig('a', identity).extraMetadata.version, '20.2.0');
  assert.equal(createConfig('b', identity).extraMetadata.version, '20.2.1');
});

test('the real builder merges and validates the isolated config without inheriting upstream publishing', async () => {
  const {
    getConfig,
    validateConfiguration,
  } = require('app-builder-lib/out/util/config/config');
  const { DebugLogger } = require('builder-util');
  const originalStage = process.env.SP_UPDATER_E2E_STAGE;
  const originalIdentity = process.env.SP_UPDATER_E2E_IDENTITY;
  process.env.SP_UPDATER_E2E_STAGE = 'a';
  process.env.SP_UPDATER_E2E_IDENTITY = identity;
  try {
    const root = path.resolve(__dirname, '../..');
    const config = await getConfig(root, 'build/electron-builder.updater-e2e.cjs', null);
    await validateConfiguration(config, new DebugLogger(false));
    assert.equal(config.mac.notarize, false);
    assert.equal(config.mac.provisioningProfile, null);
    assert.equal(config.forceCodeSigning, true);
    assert.equal(config.extraMetadata.name, 'super-productivity-updater-e2e');
    for (const publish of [config.publish, config.mac.publish, config.dmg.publish]) {
      assert.deepEqual(
        publish.map((entry) => entry.owner),
        ['chrisirhc'],
      );
    }
    assert.deepEqual(
      config.mac.target.map((entry) => entry.arch),
      [['x64'], ['x64']],
    );
  } finally {
    if (originalStage === undefined) delete process.env.SP_UPDATER_E2E_STAGE;
    else process.env.SP_UPDATER_E2E_STAGE = originalStage;
    if (originalIdentity === undefined) delete process.env.SP_UPDATER_E2E_IDENTITY;
    else process.env.SP_UPDATER_E2E_IDENTITY = originalIdentity;
  }
});

test('the isolated experiment does not claim the production URL protocol at startup', () => {
  const startup = readFileSync(
    path.resolve(__dirname, '../../electron/start-app.ts'),
    'utf8',
  );
  assert.doesNotMatch(startup, /\binitializeProtocolHandling\s*\(/);
});

test('ad-hoc, missing, development and absent signing identities are rejected', () => {
  for (const invalid of [undefined, '-', '', 'Apple Development: Someone']) {
    assert.throws(() => createConfig('a', invalid), /certificate SHA-1/);
  }
  assert.throws(() => createConfig('other', identity), /stage/);
  assert.throws(
    () => requireDeveloperId('0 valid identities found', identity),
    /not available/,
  );
  assert.throws(
    () => requireDeveloperId(`1) ${identity} "Apple Development: Test"`, identity),
    /not available/,
  );
  assert.equal(
    requireDeveloperId(
      `1) ${identity} "Developer ID Application: Test (AAAAAAAAAA)"`,
      identity,
    ),
    'Developer ID Application: Test (AAAAAAAAAA)',
  );
});
