#!/usr/bin/env node
/* 国税庁の「医療費集計フォーム Ver.3.1」(iryouhi_form_v3.1.xlsx) から、配布用のひな形を作る。
 * 使い方: node scripts/make-template.js <国税庁からダウンロードした xlsx のパス>
 * 加工の内容（公共データ利用規約 第1.0版 1.1.2 による加工の表示は SOURCES.md / NOTICE.md）:
 *   - シート「ご利用に当たって」の画面写真（xl/media/*.png、xl/drawings/*）を取り除く
 *     （画面写真には第三者の権利が含まれる可能性があるため。規約 1.2）
 *   - zip 内の不要な "[trash]/" を取り除く
 *   入力欄・書式・入力規則・数式・シート保護は変えない。 */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const src = process.argv[2];
if (!src) { console.error('使い方: node scripts/make-template.js <iryouhi_form_v3.1.xlsx>'); process.exit(2); }
const buf = fs.readFileSync(src);
const sha = crypto.createHash('sha256').update(buf).digest('hex');
// 中央ディレクトリを読む
let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
const n = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16);
const order = []; const files = {};
for (let k = 0; k < n; k++) {
  const method = buf.readUInt16LE(p + 10), cs = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lo = buf.readUInt32LE(p + 42);
  const name = buf.subarray(p + 46, p + 46 + nl).toString('utf8');
  const ds = lo + 30 + buf.readUInt16LE(lo + 26) + buf.readUInt16LE(lo + 28);
  const raw = buf.subarray(ds, ds + cs);
  files[name] = method === 8 ? zlib.inflateRawSync(raw) : Buffer.from(raw); order.push(name);
  p += 46 + nl + xl + cl;
}
const removed = order.filter((f) => /^xl\/media\/|^xl\/drawings\/|^\[trash\]\//.test(f));
const keep = order.filter((f) => !removed.includes(f));
const text = (f) => files[f].toString('utf8');
let ct = text('[Content_Types].xml').replace(/<Override PartName="\/xl\/drawings\/drawing1\.xml"[^>]*\/>/, '');
let rels2 = text('xl/worksheets/_rels/sheet2.xml.rels').replace(/<Relationship Id="rId2"[^>]*drawing[^>]*\/>/, '');
let s2 = text('xl/worksheets/sheet2.xml').replace(/<drawing r:id="rId2"\/>/, '');
if (ct.includes('drawing1') || rels2.includes('drawing') || s2.includes('<drawing')) { console.error('画像の取り除きに失敗しました（様式が変わった可能性）'); process.exit(1); }
const out = { meta: { title: '医療費集計フォーム Ver.3.1（国税庁）を加工して作成', source: 'https://www.nta.go.jp/taxes/shiraberu/shinkoku/tokushu/keisubetsu/iryou-shuukei.htm', file: 'https://www.nta.go.jp/taxes/shiraberu/shinkoku/tokushu/keisubetsu/iryouhi_form_v3.1.xlsx', license: '公共データ利用規約（第1.0版） https://www.digital.go.jp/resources/open_data/public_data_license_v1.0', originalSha256: sha, retrievedOn: '2026-12-09', removed, modifiedBy: 'proofgauge/shinkoku-note' }, order: keep, files: {} };
for (const f of keep) {
  let d = files[f];
  if (f === '[Content_Types].xml') d = Buffer.from(ct); if (f === 'xl/worksheets/_rels/sheet2.xml.rels') d = Buffer.from(rels2); if (f === 'xl/worksheets/sheet2.xml') d = Buffer.from(s2);
  out.files[f] = /\.(xml|rels)$/.test(f) ? { t: d.toString('utf8') } : { b: d.toString('base64') };
}
const dst = path.join(__dirname, '..', 'templates', 'iryouhi_form_v3.1.json');
fs.writeFileSync(dst, JSON.stringify(out));
console.log('書き出しました: ' + dst + '（' + Math.round(fs.statSync(dst).size / 1024) + 'KB、取り除いたもの ' + removed.length + '件、元ファイルSHA-256 ' + sha + '）');
