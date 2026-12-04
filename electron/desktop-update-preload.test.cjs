const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const { EventEmitter } = require('node:events');
const ts = require('typescript');
require('ts-node/register/transpile-only');

test('startup claims only check consent commands once, without download or install capability', async () => {
  const ipcRenderer = new EventEmitter();
  const invocations = [];
  ipcRenderer.invoke = async (...args) => {
    invocations.push(args);
    return null;
  };
  ipcRenderer.send = () => {};
  ipcRenderer.sendSync = () => {};
  let ea;
  const filename = path.join(__dirname, 'preload.ts');
  const localRequire = createRequire(filename);
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(
    source,
    {
      exports: {},
      process,
      require: (name) =>
        name === 'electron'
          ? {
              ipcRenderer,
              webFrame: {},
              webUtils: {},
              contextBridge: {
                exposeInMainWorld: (_name, api) => {
                  ea = api;
                },
              },
            }
          : localRequire(name),
    },
    { filename },
  );
  const api = ea.consumeDesktopUpdateApi();
  assert.ok(api);
  assert.equal(ea.consumeDesktopUpdateApi(), null);
  for (const name of ['checkDesktopUpdates', 'setDesktopAutomaticUpdates'])
    assert.equal(ea[name], undefined);
  for (const name of [
    'downloadDesktopUpdate',
    'installDesktopUpdate',
    'cancelDesktopUpdate',
    'commitDesktopUpdateShutdown',
  ])
    assert.equal(api[name], undefined);
  await api.checkDesktopUpdates();
  await api.setDesktopAutomaticUpdates(true);
  assert.deepEqual(
    invocations.filter(([channel]) => channel.startsWith('DESKTOP_UPDATE_')),
    [['DESKTOP_UPDATE_CHECK'], ['DESKTOP_UPDATE_SET_AUTOMATIC', true]],
  );
});
