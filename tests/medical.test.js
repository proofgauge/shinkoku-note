'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const SN = require('../src/index.js'); const M = SN.model;
function setup() { const v = M.newVault(); const a = M.addPerson(v, { label: '母', name: '国税 花子' }); const b = M.addPerson(v, { label: '父', name: '国税 太郎' }); return { v, a, b }; }
test('医療費の記録: 年・金額を確かめ、番号は伏せる', () => {
  const { v, a } = setup(); let f0;
  assert.throws(() => M.addMedical(v, 2026, a.id, { patient: a.id, payee: 'A内科', paid: 'x' }), /数字/);
  assert.throws(() => M.addMedical(v, 2026, a.id, { patient: a.id, payee: 'A内科', paid: 100, date: '2025-12-31' }), /2026年ではありません/);
  assert.equal(M.addMedical(v, 2026, a.id, { patient: a.id, payee: 'A内科', paid: 100, note: '診察券 マイナンバー 123456789018' }).note, '診察券 マイナンバー ＊＊＊＊＊＊＊＊＊＊＊＊', '止めずに伏せる');
  v.settings.mask.mynumber = 'keep4'; assert.equal(M.addMedical(v, 2026, a.id, { patient: a.id, payee: 'A内科', paid: 100, note: '個人番号 123456789018' }).note, '個人番号 ＊＊＊＊＊＊＊＊9018', 'ノートの設定どおり');
  f0 = M.filing(v, 2026, a.id); f0.medical.length = 0; v.payees = []; v.settings.mask = Object.assign({}, SN.guard.DEFAULTS);
  const m = M.addMedical(v, 2026, a.id, { patient: a.id, payee: 'B薬局', paid: '1,000', date: '3/5' }); assert.equal(m.date, '2026-03-05'); assert.deepEqual(m.cats, { drug: true });
  assert.deepEqual(v.payees, ['B薬局']);
});
test('交通費: 往復・回数・タクシーは除外', () => {
  const { v, a } = setup();
  M.addTransport(v, 2026, a.id, { patient: a.id, mode: 'bus', carrier: 'Xバス', fare: 230, roundTrip: true, times: 3 });
  M.addTransport(v, 2026, a.id, { patient: a.id, mode: 'taxi', carrier: 'タクシー', fare: 1500, roundTrip: false });
  const r = SN.medical.formRows(v, 2026, a.id); assert.equal(r.rows.length, 1); assert.equal(r.rows[0].paid, 1380); assert.ok(r.rows[0].cats.other); assert.equal(r.excluded.length, 1); assert.match(r.warnings.join(), /M-004/);
  M.addTransport(v, 2026, a.id, { patient: a.id, mode: 'taxi', carrier: 'タクシー', fare: 1500, roundTrip: false, taxiNecessary: true });
  assert.equal(SN.medical.totals(v, 2026, a.id).paid, 2880);
});
test('書き出し行: 人×支払先×区分でまとめ、補填のある物はまとめない（M-002）・文字数を切る', () => {
  const { v, a, b } = setup();
  M.addMedical(v, 2026, a.id, { patient: a.id, payee: 'A内科', paid: 1000, date: '2026-01-05' });
  M.addMedical(v, 2026, a.id, { patient: a.id, payee: 'A内科', paid: 2000, date: '2026-02-05' });
  M.addMedical(v, 2026, a.id, { patient: b.id, payee: 'A内科', paid: 500 });
  M.addMedical(v, 2026, a.id, { patient: b.id, payee: 'C病院', paid: 50000, reimbursed: 60000 });
  M.addMedical(v, 2026, a.id, { patient: b.id, payee: 'C病院', paid: 10000, reimbursed: 0 });
  M.addMedical(v, 2026, a.id, { patient: a.id, payee: 'とてもとても長い名前の総合医療センター附属病院', paid: 10 });
  const r = SN.medical.formRows(v, 2026, a.id);
  const aa = r.rows.find((x) => x.patient === '国税 花子' && x.payee === 'A内科'); assert.equal(aa.paid, 3000); assert.equal(aa.date, null);
  assert.equal(r.rows.filter((x) => x.payee === 'C病院').length, 2);
  const c = r.rows.find((x) => x.reimbursed); assert.equal(c.reimbursed, 50000, '補填は支払額まで');
  assert.ok(r.rows.some((x) => Array.from(x.payee).length === 20)); assert.ok(r.warnings.some((w) => /20文字/.test(w)));
  assert.equal(SN.medical.formRows(v, 2026, a.id, { group: false }).rows.length, 6);
});
test('医療費控除の額（M-001）: 総所得金額等が無ければ要確認', () => {
  assert.equal(SN.medical.deduction(2026, 150000, null).level, '要確認');
  const d1 = SN.medical.deduction(2026, 150000, 3000000); assert.equal(d1.deduction, 50000); assert.equal(d1.floor, 100000);
  const d2 = SN.medical.deduction(2026, 150000, 890000); assert.equal(d2.floor, 44500); assert.equal(d2.deduction, 105500);
  assert.equal(SN.medical.deduction(2026, 80000, 3000000).deduction, 0);
  assert.equal(SN.medical.deduction(2026, 9000000, 30000000).deduction, 2000000);
  assert.equal(SN.medical.deduction(2026, 150000, 1999999).floor, 99999, '1円未満切り捨て');
  assert.equal(SN.medical.deduction(2031, 150000, 3000000).level, '要確認', '規則のない年');
});
test('医療費集計フォーム（xlsx）: 入力欄だけを埋め、読み戻せる', async () => {
  const { v, a, b } = setup();
  M.addMedical(v, 2026, a.id, { patient: a.id, payee: 'A内科 & <テスト>', paid: 1000, date: '2026-01-05', cats: ['treat'] });
  M.addMedical(v, 2026, a.id, { patient: b.id, payee: 'B薬局', paid: 2500, reimbursed: 500, cats: ['drug', 'other'] });
  const rows = SN.medical.formRows(v, 2026, a.id).rows;
  const x = SN.medical.buildXLSX(SN.template, rows);
  const files = await SN.zip.unzip(x); const dec = (n) => new TextDecoder().decode(files[n]);
  assert.deepEqual(Object.keys(files), SN.template.order, 'ファイルの並びはひな形と同じ');
  assert.ok(!Object.keys(files).some((n) => /media|drawings/.test(n)));
  assert.match(dec('xl/workbook.xml'), /fullCalcOnLoad="1"/);
  assert.match(dec('xl/worksheets/sheet1.xml'), /<c r="C3" s="\d+"><f>[^<]+<\/f><v>3500<\/v><\/c>/);
  const p = await SN.medical.parseForm(x); assert.equal(p.version, 'Ver.3.1'); assert.equal(p.rows.length, 2);
  const r0 = p.rows.find((r) => r.payee === 'A内科 & <テスト>'); assert.equal(r0.date, '2026-01-05'); assert.deepEqual(r0.cats, { treat: true }); assert.equal(r0.patientName, '国税 花子');
  const r1 = p.rows.find((r) => r.payee === 'B薬局'); assert.deepEqual(r1.cats, { drug: true, other: true }); assert.equal(r1.reimbursed, 500);
  // 入力欄以外（シート2・様式・保護）は変えていない
  for (const n of SN.template.order) if (!['xl/sharedStrings.xml', 'xl/worksheets/sheet1.xml', 'xl/workbook.xml', 'xl/styles.xml'].includes(n)) { const t = SN.template.files[n]; const orig = t.t != null ? new TextEncoder().encode(t.t) : Uint8Array.from(Buffer.from(t.b, 'base64')); assert.deepEqual(Buffer.from(files[n]), Buffer.from(orig), n); }
  assert.match(dec('xl/worksheets/sheet1.xml'), /<sheetProtection /);
  assert.throws(() => SN.medical.buildXLSX(SN.template, new Array(996).fill(rows[0])), /995/);
});
test('去年から引き継ぐ: 書類の置き場所・支払者・あてはまる物。金額は引き継がない', () => {
  const { v, a } = setup();
  const f25 = M.filing(v, 2025, a.id, true); f25.profile.pension = true; f25.documents.push(M.docRecord({ kind: '公的年金等の源泉徴収票', location: '青いファイル', received: '2026-01-20' }));
  f25.pension.push(M.pensionRecord({ issuer: '日本年金機構', paid: 1900000 })); f25.result = { method: 'e-Tax', filedOn: '2026-02-20', refund: 9000, memo: '' };
  M.addMedical(v, 2025, a.id, { patient: a.id, payee: 'A内科', paid: 5000 });
  const f26 = M.filing(v, 2026, a.id, true);
  assert.equal(f26.documents[0].location, '青いファイル'); assert.equal(f26.documents[0].received, null); assert.equal(f26.pension[0].issuer, '日本年金機構'); assert.equal(f26.pension[0].paid, null);
  assert.equal(f26.profile.pension, true); assert.equal(f26.medical.length, 0); assert.equal(f26.lastYear.result.refund, 9000); assert.equal(f26.lastYear.medicalTotal, 5000);
});
test('JSON の保存と読み込み: 形と番号を確かめる', () => {
  const v = SN.demo.build(); const s = JSON.stringify(v); const v2 = M.load(s); assert.equal(v2.people.length, 3);
  assert.throws(() => M.load({ app: 'other' }), /申告ノート/);
  const bad = JSON.parse(s); bad.people[0].name = 'マイナンバー 123456789018'; const l = M.load(bad); assert.equal(l.people[0].name, 'マイナンバー ＊＊＊＊＊＊＊＊＊＊＊＊'); assert.equal(l.maskedOnLoad, 1);
  const bad2 = JSON.parse(s); bad2.settings.mask = { mynumber: 'none', secret: 'all', card: 'keep4' }; bad2.people[0].name = 'マイナンバー 123456789018'; assert.equal(M.load(bad2).people[0].name, 'マイナンバー 123456789018', 'ファイルの設定（伏せない）を使う');
  const bad3 = JSON.parse(s); bad3.filings['2026'][v.settings.filer].pin = '1234'; assert.equal(M.load(bad3).filings['2026'][v.settings.filer].pin, '＊＊＊＊');
});
