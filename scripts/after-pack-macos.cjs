'use strict';

const { execFileSync } = require('node:child_process');
const path = require('node:path');

/**
 * Ad-hoc signs the macOS .app bundle before electron-builder packages it into a .dmg,
 * preventing macOS Gatekeeper from reporting "app is damaged and can't be opened" on
 * Apple Silicon Macs when downloaded from GitHub Releases.
 */
exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'darwin') return;
  const appName = `${context.packager.appInfo.productFilename}.app`;
  const appPath = path.join(context.appOutDir, appName);
  console.log(`[afterPack] Ad-hoc signing ${appPath}`);
  try {
    execFileSync('xattr', ['-cr', appPath], { stdio: 'inherit' });
  } catch {
    // xattr may fail harmlessly if no extended attributes exist
  }
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', appPath], {
    stdio: 'inherit',
  });
  execFileSync('codesign', ['--verify', '--deep', '--strict', appPath], {
    stdio: 'inherit',
  });
};
