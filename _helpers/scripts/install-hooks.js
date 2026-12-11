#!/usr/bin/env node
/**
 * FastExtensionSwitcher - installation des hooks git versionnés.
 *
 * Configure `core.hooksPath` pour pointer vers le dossier `.githooks/`
 * du dépôt, afin que les hooks soient partagés et versionnés avec le code.
 *
 * Usage :
 *   node _helpers/scripts/install-hooks.js
 *
 * Recommandation : ajouter à package.json :
 *   "scripts": { "prepare": "node _helpers/scripts/install-hooks.js" }
 */
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

function git(args, options = {}) {
  return execSync(`git ${args}`, { encoding: 'utf8', ...options }).trim();
}

function gitConfigGet(key) {
  try {
    return git(`config --get ${key}`);
  } catch {
    return '';
  }
}

let root;
let isGitRepository = true;
try {
  root = git('rev-parse --show-toplevel');
  if (process.platform === 'win32' && /^\/[a-zA-Z]\//.test(root)) {
    root = root[1] + ':' + root.slice(2);
  }
} catch {
  isGitRepository = false;
  root = path.resolve(__dirname, '..', '..');
}

let hooksDir = path.join(root, '.githooks');
if (!fs.existsSync(hooksDir)) {
  root = path.resolve(__dirname, '..', '..');
  hooksDir = path.join(root, '.githooks');
}

if (!fs.existsSync(hooksDir)) {
  console.error('[install-hooks] ERREUR : dossier .githooks/ introuvable.');
  process.exit(1);
}

if (!isGitRepository) {
  console.warn('[install-hooks] Aucun depot git detecte : hooks non installes (rien a faire).');
  process.exit(0);
}

git('config core.hooksPath .githooks');

// Bit d'execution requis sur Linux/macOS (ignore sous Windows).
for (const file of fs.readdirSync(hooksDir)) {
  try {
    fs.chmodSync(path.join(hooksDir, file), 0o755);
  } catch {
    /* Windows : ignore */
  }
}

const brainMode = gitConfigGet('hooks.brainMode') || 'strict (defaut)';
const pullCheck = gitConfigGet('hooks.pullCheck') || 'true (defaut)';

console.log('[install-hooks] core.hooksPath = .githooks  OK');
console.log(`[install-hooks] hooks.brainMode = ${brainMode}`);
console.log(`[install-hooks] hooks.pullCheck = ${pullCheck}`);
console.log('[install-hooks] Hooks actifs : pre-commit (pull requis + journal BRAIN).');
