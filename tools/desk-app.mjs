// СИГНАЛЫ — ЦУ-1: подготовить папку desk/ к сборке программы для Windows: страница из dist/desk, значок, номер версии.
//   npm run build && node tools/desk-app.mjs [номер сборки]   → потом в desk/: npm ci && npm run dist (на Windows)
import { cpSync, mkdirSync, copyFileSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const desk = resolve(root, 'desk');
rmSync(resolve(desk, 'app'), { recursive: true, force: true });
mkdirSync(resolve(desk, 'app'), { recursive: true });
cpSync(resolve(root, 'dist/desk'), resolve(desk, 'app'), { recursive: true });
copyFileSync(resolve(root, 'assets/icon.png'), resolve(desk, 'icon.png'));
const n = process.argv[2];
if (n) {
  const f = resolve(desk, 'package.json'), p = JSON.parse(readFileSync(f, 'utf8'));
  p.version = p.version.replace(/\.\d+$/, '.' + (+n || 0));
  writeFileSync(f, JSON.stringify(p, null, 2) + '\n');
}
console.log('desk/app готово', n ? '— версия 0.1.' + n : '');
