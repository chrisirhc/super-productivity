'use strict';

const path = require('node:path');
const { execFileSync } = require('node:child_process');
const afterPack = require('../afterPack.js');

module.exports = async (context) => {
  await afterPack(context);
  const archive = path.join(
    context.appOutDir,
    `${context.packager.appInfo.productFilename}.app`,
    'Contents/Resources/app.asar',
  );
  // Fail before expensive signing, not at the first real launch.
  execFileSync(
    process.execPath,
    [path.resolve(__dirname, '../verify-electron-requires.js'), archive],
    { stdio: 'inherit', timeout: 60000 },
  );
};
