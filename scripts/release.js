#!/usr/bin/env node
/* 配布用の zip を作る: release/shinkoku-note-v<version>.zip
 * 中身: 申告ノート.html（1ファイル・ダブルクリックで動く）、使い方.txt、LICENSE、NOTICE.md、練習用データ、Grok Bot 用スキル */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const root = path.join(__dirname, '..');
const SN = require('../src/index.js');
const ver = require('../package.json').version;
cp.execFileSync(process.execPath, [path.join(__dirname, 'build.js')], { stdio: 'inherit' });
const rd = (p) => fs.readFileSync(path.join(root, p));
const crlf = (s) => '\uFEFF' + s.replace(/\r?\n/g, '\r\n');
const dir = 'shinkoku-note-v' + ver + '/';
const files = [
  { name: dir + '申告ノート.html', data: rd('site/shinkoku-note.html') },
  { name: dir + '使い方.txt', data: crlf(rd('docs/使い方.txt').toString('utf8')) },
  { name: dir + 'LICENSE', data: rd('LICENSE') },
  { name: dir + 'NOTICE.md', data: rd('NOTICE.md') },
  { name: dir + 'examples/練習用の家族（架空）.json', data: rd('examples/demo-household.json') },
  { name: dir + 'examples/取り込み用JSONの例.json', data: rd('examples/import-example.json') },
  { name: dir + 'examples/貼り付けの例.txt', data: crlf(rd('examples/paste-example.txt').toString('utf8')) },
  { name: dir + 'examples/写真の読み取り結果の例.json', data: rd('examples/ocr-example.json') },
  { name: dir + 'examples/事業の取り込みの例.json', data: rd('examples/business-example.json') },
  { name: dir + 'grok/SKILL.md', data: rd('skills/shinkoku-import/SKILL.md') },
  { name: dir + 'grok/import.schema.json', data: rd('schema/import.schema.json') }
];
fs.mkdirSync(path.join(root, 'release'), { recursive: true });
const out = path.join(root, 'release', 'shinkoku-note-v' + ver + '.zip');
fs.writeFileSync(out, SN.zip.zip(files));
console.log('書き出しました: release/shinkoku-note-v' + ver + '.zip（' + Math.round(fs.statSync(out).size / 1024) + 'KB）');
