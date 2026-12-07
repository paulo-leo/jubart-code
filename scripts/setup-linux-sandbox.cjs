'use strict';

// Explicit development setup: reuse an installed, administrator-managed
// Chromium helper. Never elevate privileges or disable sandboxing.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

function trustedHelper(file) {
  try {
    if (fs.realpathSync(file) !== file) return false;
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.uid !== 0 || (stat.mode & 0o7777) !== 0o4755) return false;
    for (let dir = path.dirname(file); ; dir = path.dirname(dir)) {
      const parent = fs.lstatSync(dir);
      if (!parent.isDirectory() || parent.uid !== 0 || (parent.mode & 0o022)) return false;
      if (dir === '/') break;
    }
    return true;
  } catch {
    return false;
  }
}

function apiVersion(file) {
  return execFileSync(file, ['--get-api'], { encoding: 'utf8', timeout: 3000 }).trim();
}

function setup() {
  if (process.platform !== 'linux') {
    console.log('Este ajuste é específico do Linux.');
    return;
  }
  const local = path.join(path.dirname(require('electron')), 'chrome-sandbox');
  const current = fs.realpathSync(local);
  if (trustedHelper(current)) {
    console.log('O auxiliar de sandbox já está configurado.');
    return;
  }
  if (!fs.lstatSync(local).isFile()) throw Error('Auxiliar npm inesperado. Reinstale as dependências.');
  const expected = apiVersion(local);
  if (!/^\d+$/.test(expected)) throw Error('Não foi possível confirmar a API do auxiliar npm.');
  const candidates = ['/usr/share/code/chrome-sandbox', '/opt/google/chrome/chrome-sandbox'];
  const source = candidates.find(file => {
    try { return trustedHelper(file) && apiVersion(file) === expected; }
    catch { return false; }
  });
  if (!source) throw Error('Não foi encontrado um auxiliar oficial compatível. Consulte o README para configurar o sandbox com seu administrador.');
  const backup = local + '.npm-original';
  if (fs.existsSync(backup)) throw Error('Já existe um backup do auxiliar. Revise a instalação antes de continuar.');
  fs.renameSync(local, backup);
  try {
    fs.symlinkSync(source, local);
  } catch (error) {
    fs.renameSync(backup, local);
    throw error;
  }
  console.log('Sandbox Chromium configurado: ' + source);
  console.log('O auxiliar original foi preservado. Nenhuma permissão do sistema foi alterada. Execute npm run smoke para verificar.');
}

try { setup(); }
catch (error) {
  console.error('Jubart Code: ' + error.message);
  process.exitCode = 1;
}
