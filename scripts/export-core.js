#!/usr/bin/env node
/* 共通の中身（core）を、各ノートのリポジトリへ写す。
 * 使い方: node scripts/export-core.js ../iryouhi-note iryouhi
 * 写す物: src/ app/ rules/ schema/ と、ビルド・配布・e2e の共通スクリプト。国税庁の様式（templates/）は医療費ノートにだけ写す。
 * 写した先の core/ は直接直さない（直すのは申告ノートのリポジトリ。core/README.md）。 */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const SRC = path.join(__dirname, '..');
const [dest, toolId] = process.argv.slice(2);
if (!dest || !toolId) { console.error('使い方: node scripts/export-core.js <写す先のリポジトリ> <iryouhi|nenmatsu|nenkin|fukugyo|kojin>'); process.exit(2); }
globalThis.SN_TOOL = toolId; const SN = require(path.join(SRC, 'src', 'index.js')); SN.useTool(toolId);
const core = path.join(path.resolve(dest), 'core');
fs.rmSync(core, { recursive: true, force: true }); fs.mkdirSync(core, { recursive: true });
const copyDir = (rel, filter) => { const from = path.join(SRC, rel); for (const f of fs.readdirSync(from)) { const p = path.join(from, f); if (fs.statSync(p).isFile() && (!filter || filter(f))) { fs.mkdirSync(path.join(core, rel), { recursive: true }); fs.copyFileSync(p, path.join(core, rel, f)); } } };
copyDir('src'); copyDir('app'); copyDir('rules'); copyDir('schema');
copyDir('scripts', (f) => ['build.js', 'release.js', 'paths.js', 'e2e-lib.mjs', 'e2e.mjs', 'e2e-nenkin.mjs', 'e2e-kits.mjs', 'e2e-chooser.mjs', 'e2e-personas.mjs', 'sources.js', 'demo.js'].includes(f));
if (SN.tool.nta) copyDir('templates');
let rev = 'unknown'; try { rev = cp.execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: SRC }).toString().trim(); } catch (e) { /* */ }
const note = ['# core（共通の中身の写し）', '',
  'このフォルダは、申告ノート（shinkoku-note）のリポジトリから scripts/export-core.js で写した物です（写した元: shinkoku-note ' + rev + '）。',
  '5つのノート（年金・副業・個人事業・医療費・年末調整）と、入口の申告ノートは、計算・画面の部品・保存の形をこの共通の中身で持ち、src/tool.js で見せる画面だけを変えています。', '',
  '直すときは、ここではなく shinkoku-note の側を直して、もう一度写してください。'];
if (SN.tool.nta) note.push('', 'templates/ は国税庁の様式を加工した物です（../NOTICE.md）。');
fs.writeFileSync(path.join(core, 'README.md'), note.join('\n') + '\n');
console.log('写しました: ' + core + '（' + toolId + '、元 ' + rev + '）');
