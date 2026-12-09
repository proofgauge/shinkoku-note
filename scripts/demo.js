#!/usr/bin/env node
/* 練習用の家族（架空）の JSON と、書き出し結果を examples/ に作り、要点を表示する */
'use strict';
const fs = require('fs'), path = require('path');
const SN = require('../src/index.js');
const root = path.join(__dirname, '..');
const v = SN.demo.build(); const P = v.settings.filer;
// 決まった出力にするため、id を順番の番号に置き換える
let n = 0; const map = new Map(); const fix = (o) => { if (Array.isArray(o)) return o.map(fix); if (o && typeof o === 'object') { const r = {}; for (const k of Object.keys(o)) { let x = o[k]; if (['id', 'patient', 'owner', 'filer', 'docId'].includes(k) && typeof x === 'string') { if (!map.has(x)) map.set(x, x[0] + (++n)); x = map.get(x); } r[k] = fix(x); } return r; } return o; };
const fv = fix(v); const filings = {}; for (const y of Object.keys(fv.filings)) { filings[y] = {}; for (const k of Object.keys(fv.filings[y])) filings[y][map.get(k)] = fv.filings[y][k]; } fv.filings = filings; fv.id = 'v-demo';
fs.writeFileSync(path.join(root, 'examples', 'demo-household.json'), JSON.stringify(fv, null, 1) + '\n');
const fid = fv.settings.filer; const t = SN.medical.totals(fv, 2026, fid); const fr = SN.medical.formRows(fv, 2026, fid);
console.log('2026年分 医療費: 支払 ' + t.paid + ' / 補填 ' + t.reimbursed + ' / 差引 ' + t.net + ' / 書き出し ' + fr.rows.length + '行 / 対象外タクシー ' + t.excludedCount + '件');
console.log('控除の目安: ' + SN.medical.deduction(2026, t.net, fv.filings['2026'][fid].sogo).text);
console.log('振り分け: ' + SN.flow.decide(2026, { work: 'pension', pensionIncome: 1990000, otherIncome: 0, iryou: true, hoken: true }).verdict);
