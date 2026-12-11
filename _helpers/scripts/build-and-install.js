#!/usr/bin/env node
/**
 * FastExtensionSwitcher - construit et installe le VSIX local.
 *
 * Usage :
 *   node _helpers/scripts/build-and-install.js [-AllProfiles] [-Quality stable|insiders]
 *
 * Comportement :
 *   1. `npm run package` produit `dist/fastexensionswitcher-<version>.vsix`.
 *   2. Le VSIX est installe avec la CLI `code` pour le profil demande.
 *   3. `-AllProfiles` installe le VSIX dans tous les dossiers de profil
 *      trouves sur la machine (un `--extensions-dir` par profil).
 */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : undefined;
}

const hasAllProfiles = process.argv.includes('-AllProfiles');
const quality = argValue('-Quality') ?? 'stable';

function run(command, args, options = {}) {
  return execFileSync(command, args, { encoding: 'utf8', stdio: 'pipe', ...options });
}

function findCli() {
  const candidates = [];
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA;
    if (localAppData) {
      candidates.push(path.join(localAppData, 'Programs', 'Microsoft VS Code', 'bin', 'code.cmd'));
    }
    candidates.push('C:\\Program Files\\Microsoft VS Code\\bin\\code.cmd');
  } else if (process.platform === 'darwin') {
    candidates.push('/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code');
  } else {
    candidates.push('/usr/bin/code', '/usr/local/bin/code', '/snap/bin/code');
  }
  for (const candidate of candidates) {
    if (candidate.includes(path.sep) && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return 'code';
}

function profileDirs() {
  const userDataRoot = path.join(os.homedir(), 'AppData', 'Roaming', quality === 'insiders' ? 'Code - Insiders' : 'Code');
  const profilesRoot = path.join(userDataRoot, 'User', 'profiles');
  if (!fs.existsSync(profilesRoot)) {
    return [];
  }
  return fs
    .readdirSync(profilesRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(profilesRoot, entry.name));
}

const cli = findCli();

console.log(`[build-and-install] Packaging (quality=${quality})...`);
run(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'package'], { stdio: 'inherit' });

const distDir = path.resolve(__dirname, '..', '..', 'dist');
const vsix = fs.readdirSync(distDir).find((file) => file.endsWith('.vsix'));
if (!vsix) {
  console.error('[build-and-install] ERREUR : aucun .vsix produit dans dist/.');
  process.exit(1);
}
const vsixPath = path.join(distDir, vsix);

const targets = hasAllProfiles ? profileDirs() : [];
if (hasAllProfiles && targets.length === 0) {
  console.error('[build-and-install] ERREUR : aucun dossier de profil trouve.');
  process.exit(1);
}

for (const profileDir of targets) {
  console.log(`[build-and-install] Installation dans le profil ${path.basename(profileDir)}...`);
  run(cli, ['--install-extension', vsixPath, '--force', '--extensions-dir', path.join(profileDir, 'extensions')], { stdio: 'inherit' });
}

if (targets.length === 0) {
  console.log(`[build-and-install] Installation dans le profil courant...`);
  run(cli, ['--install-extension', vsixPath, '--force'], { stdio: 'inherit' });
}

console.log('[build-and-install] Termine.');
