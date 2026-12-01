'use strict';

// Explicitly selected fork-test config; never referenced by production builds.
module.exports = require('../tools/updater-e2e/config.cjs').createConfig(
  process.env.SP_UPDATER_E2E_STAGE,
  process.env.SP_UPDATER_E2E_IDENTITY,
);
