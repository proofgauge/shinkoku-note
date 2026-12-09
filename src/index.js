/* Node 用の読み込み口（テスト・スクリプト用）。ブラウザでは build.js が同じファイルを1つのHTMLに埋め込む */
'use strict';
const path = require('path');
const fs = require('fs');
const ORDER = ['util', 'zip', 'guard', 'xlsx', 'rules', 'model', 'medical', 'importer', 'tax', 'ocr', 'steps', 'forms', 'history', 'checklist', 'flow', 'guides', 'tebiki', 'demo'];
for (const m of ORDER) require(path.join(__dirname, m + '.js'));
const SN = globalThis.SN;
const rulesDir = path.join(__dirname, '..', 'rules');
for (const f of fs.readdirSync(rulesDir).filter((x) => /^\d{4}\.json$/.test(x)).sort()) SN.rules.register(JSON.parse(fs.readFileSync(path.join(rulesDir, f), 'utf8')));
SN.template = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'templates', 'iryouhi_form_v3.1.json'), 'utf8'));
SN.assets = { selfmed: 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, '..', 'templates', 'selfmed_meisai_r04.jpg')).toString('base64') };
SN.ORDER = ORDER;
module.exports = SN;
