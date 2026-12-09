#!/usr/bin/env node
/* app/template.html に CSS・JS・規則ファイル・医療費集計フォームのひな形を埋め込み、1ファイルで動く site/shinkoku-note.html を作る（ネットワーク不要・依存なし） */
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const SRC = ['src/util.js', 'src/zip.js', 'src/guard.js', 'src/xlsx.js', 'src/rules.js', 'src/model.js', 'src/medical.js', 'src/importer.js', 'src/tax.js', 'src/ocr.js', 'src/steps.js', 'src/forms.js', 'src/history.js', 'src/checklist.js', 'src/flow.js', 'src/guides.js', 'src/tebiki.js', 'src/demo.js'];
const APP = fs.readdirSync(path.join(root, 'app')).filter((x) => /^app\d*\.js$/.test(x)).sort((a, b) => (parseInt(a.slice(3)) || 1) - (parseInt(b.slice(3)) || 1)).map((x) => 'app/' + x);
const safe = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const rules = fs.readdirSync(path.join(root, 'rules')).filter((x) => /^\d{4}\.json$/.test(x)).sort();
const data = rules.map((r) => '/* ---- rules/' + r + ' ---- */\nSN.rules.register(' + JSON.stringify(JSON.parse(read('rules/' + r))) + ');').join('\n') +
  '\n/* ---- templates/iryouhi_form_v3.1.json（国税庁 医療費集計フォーム Ver.3.1 を加工。NOTICE.md 参照） ---- */\nSN.template = ' + JSON.stringify(JSON.parse(read('templates/iryouhi_form_v3.1.json'))) + ';' +
  '\n/* ---- templates/selfmed_meisai_r04.jpg（国税庁 セルフメディケーション税制の明細書の画像を縮小。NOTICE.md 参照） ---- */\nSN.assets = { selfmed: "data:image/jpeg;base64,' + fs.readFileSync(path.join(root, 'templates', 'selfmed_meisai_r04.jpg')).toString('base64') + '" };';
const code = SRC.map((p) => '/* ---- ' + p + ' ---- */\n' + read(p)).join('\n');
const js = safe(code + '\n' + data + '\n' + APP.map((p) => '/* ---- ' + p + ' ---- */\n' + read(p)).join('\n'));
const html = read('app/template.html').replace('/*STYLE*/', () => read('app/style.css')).replace('/*SCRIPTS*/', () => js);
// module 読み込み・fetch・XHR は使わない（file:// で開いても動くように。通信もしない）
if (/type=["']module["']/.test(html) || /\bfetch\s*\(|XMLHttpRequest|sendBeacon|importScripts|new\s+WebSocket|EventSource/.test(code + APP.map(read).join('\n'))) { console.error('通信や file:// で動かなくなるおそれのある記述があります（module / fetch / XHR / WebSocket）'); process.exit(1); }
if (/<(script|link|img|iframe|object|embed)[^>]+(src|href)=["']?https?:/i.test(html)) { console.error('外部リソースへの参照があります'); process.exit(1); }
const out = path.join(root, 'site', 'shinkoku-note.html');
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  if (cur !== html) { console.error('site/shinkoku-note.html が古いです。npm run build を実行してください'); process.exit(1); }
  console.log('site/shinkoku-note.html は最新です'); process.exit(0);
}
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('書き出しました: site/shinkoku-note.html（' + Math.round(html.length / 1024) + 'KB）');
