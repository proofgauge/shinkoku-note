'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const SN = require('../src/index.js'); const M = SN.model, I = SN.importer;
const fs = require('fs'), path = require('path');
function setup() { const v = M.newVault(); const a = M.addPerson(v, { label: '母', name: '試験 梅子' }); const b = M.addPerson(v, { label: '父', name: '試験 一郎' }); M.filing(v, 2026, a.id, true); return { v, a, b }; }
test('区分の推測', () => { assert.equal(I.guessCategory('ひかり薬局'), 'drug'); assert.equal(I.guessCategory('デイサービスこもれび'), 'care'); assert.equal(I.guessCategory('あおば歯科医院'), 'treat'); assert.equal(I.guessCategory('JR'), 'other'); assert.equal(I.guessCategory('山田商店'), null); });
test('メモの貼り付け（1行ずつ）', () => {
  const { v, a, b } = setup(); const txt = fs.readFileSync(path.join(__dirname, '..', 'examples', 'paste-example.txt'), 'utf8');
  const p = I.previewText(v, 2026, a.id, txt); assert.equal(p.mode, 'lines'); assert.equal(p.items.length, 4);
  assert.ok(p.items.every((i) => i.ok), JSON.stringify(p.items.filter((i) => !i.ok)));
  assert.equal(p.items[0].rec.paid, 3200); assert.equal(p.items[0].rec.date, '2026-01-15'); assert.equal(p.items[0].rec.payee, 'みどり整形外科（架空）');
  assert.equal(p.items[2].rec.patient, b.id, '（父）で人が決まる'); assert.equal(p.items[3].rec.date, '2026-03-04'); assert.ok(p.items[3].rec.cats.care);
  const r = I.commit(v, 2026, a.id, p); assert.equal(r.added, 4); assert.equal(I.commit(v, 2026, a.id, I.previewText(v, 2026, a.id, txt)).dup, 4, '同じ物は二重に入らない');
});
test('見出しつきCSV（Shift_JIS）とタブ区切り', () => {
  const { v, a } = setup();
  const csv = '日付,医療を受けた人,病院・薬局,金額,補填\r\n2026/2/1,父,"みどり市民病院",12000,2000\r\n2026/2/1,母,ひかり薬局,"1,200",\r\n';
  const sj = fs.readFileSync(path.join(__dirname, 'fixtures', 'sjis-header.csv'));
  for (const text of [csv, I.decodeText(new Uint8Array(sj))]) {
    const p = I.previewText(v, 2026, a.id, text); assert.equal(p.mode, 'comma'); assert.equal(p.items.length, 2, text);
    assert.ok(p.items.every((i) => i.ok), JSON.stringify(p.items)); assert.equal(p.items[0].rec.reimbursed, 2000); assert.equal(p.items[1].rec.paid, 1200);
  }
  const tsv = '2026/3/1\tあおば歯科\t5000\n2026/3/8\tあおば歯科\t3000\n'; const p2 = I.previewText(v, 2026, a.id, tsv);
  assert.equal(p2.mode, 'tab'); assert.ok(p2.items.every((i) => i.ok)); assert.equal(p2.items[1].rec.paid, 3000);
});
test('貼り付け: 年が違う・番号が混ざる・分からない人は取り込まない', () => {
  const { v, a } = setup();
  const p = I.previewText(v, 2026, a.id, '2025/12/30 A内科 1000円\n1234-5678-9018 C薬局 1000円\n3/1 B内科 500円（祖母）\n暗証 1234');
  assert.deepEqual(p.items.map((i) => i.ok), [false, true, false, false]);
  assert.match(p.items[0].error, /2026年ではありません/); assert.match(p.items[2].error, /だれか/); assert.match(p.items[3].error, /数字/);
  assert.equal(p.masked, 2); assert.equal(JSON.stringify(p).includes('5678'), false, '番号は伏せてから読み取る（画面用の結果にも残さない）');
  assert.match(p.items[1].rec.payee, /＊＊＊＊-＊＊＊＊-＊＊＊＊/);
  // 「伏せない」を選んだノートでは、そのまま
  v.settings.mask.mynumber = 'none'; const q = I.previewText(v, 2026, a.id, '1234-5678-9018 C薬局 1000円'); assert.match(q.items[0].rec.payee, /1234-5678-9018/);
});
test('取り込み用JSON（Grok スキルの出力）を確かめる', () => {
  const { v, a } = setup(); const ex = fs.readFileSync(path.join(__dirname, '..', 'examples', 'import-example.json'), 'utf8');
  const p = I.previewJSON(v, 2026, a.id, ex); assert.ok(!p.error, p.error); assert.equal(p.items.length, 3); assert.ok(p.items.every((i) => i.ok));
  assert.equal(p.transport.length, 1); assert.equal(p.documents.length, 1);
  assert.equal(I.commit(v, 2026, a.id, p).added, 5);
  assert.match(I.previewJSON(v, 2025, a.id, ex).error, /2026年分/);
  assert.match(I.previewJSON(v, 2026, a.id, { format: 'shinkoku-note-import', version: 1, medical: [], mynumber: '1' }).error, /知らない項目|mynumber/);
  const c = I.previewJSON(v, 2026, a.id, { format: 'shinkoku-note-import', version: 1, medical: [{ payee: 'A', paid: 1, date: '2026-01-02', note: 'カード 4111 1111 1111 1111' }] });
  assert.ok(!c.error); assert.equal(c.items[0].rec.note, 'カード ＊＊＊＊ ＊＊＊＊ ＊＊＊＊ 1111'); assert.equal(c.masked, 1);
  assert.match(I.previewJSON(v, 2026, a.id, '{oops').error, /JSON/);
});
test('JSON Schema とアプリの確かめが一致する（項目の一覧）', () => {
  const s = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'schema', 'import.schema.json'), 'utf8'));
  assert.deepEqual(Object.keys(s.properties).sort(), ['business', 'documents', 'format', 'generator', 'medical', 'note', 'transport', 'version', 'year']);
  assert.equal(s.properties.format.const, I.IMPORT_FORMAT);
});
test('去年の医療費集計フォームから読み込む・支払先を覚える', async () => {
  const { v, a } = setup(); M.filing(v, 2025, a.id, true);
  M.addMedical(v, 2025, a.id, { patient: a.id, payee: 'みどり整形外科', paid: 3000, date: '2025-04-01' });
  const x = SN.medical.buildXLSX(SN.template, SN.medical.formRows(v, 2025, a.id).rows);
  const parsed = await SN.medical.parseForm(x);
  const p = I.previewForm(v, 2026, a.id, parsed); assert.equal(p.items[0].ok, false, '2025年の行は2026年分に入らない');
  const v2 = setup().v; assert.equal(I.learnPayees(v2, parsed), 1); assert.deepEqual(v2.payees, ['みどり整形外科']);
  const p3 = I.previewForm(v, 2025, a.id, parsed); assert.ok(p3.items[0].ok);
  await assert.rejects(SN.medical.parseForm(SN.zip.zip([{ name: 'x', data: 'y' }])), /xlsx|Excel/);
});
test('貼り付け: 「2月12日」の形の日付も読む', () => {
  const r = I.parseFreeLine('2月12日 あおば歯科医院 12,400円（父）', 2026); assert.equal(r.date, '2026-02-12'); assert.equal(r.payee, 'あおば歯科医院');
  assert.equal(I.parseFreeLine('令和8年3月4日 A内科 500円', 2026).date, '2026-03-04');
});
