'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const SN = require('./legacy.js')(require('../src/index.js')); const M = SN.model, T = SN.tax;
function setup(birthYear) { const v = M.newVault(); const a = M.addPerson(v, { label: '母', name: '国税 花子', birthYear: birthYear === undefined ? 1950 : birthYear }); v.settings.filer = a.id; return { v, a }; }
test('公的年金等控除: 国税庁 No.1600 の計算例（65歳以上・他の所得500万円・年金350万円 → 雑所得 2,350,000円）', () => {
  assert.equal(3500000 - T.pensionDeduction(2026, 3500000, true, 5000000), 2350000);
  // 表の各段（65歳以上・他の所得1,000万円以下）
  assert.equal(T.pensionDeduction(2026, 2000000, true, 0), 1100000);
  assert.equal(T.pensionDeduction(2026, 3300000, true, 0), 1100000);
  assert.equal(T.pensionDeduction(2026, 4000000, true, 0), 4000000 * 0.25 + 275000);
  assert.equal(T.pensionDeduction(2026, 5000000, true, 0), 5000000 * 0.15 + 685000);
  assert.equal(T.pensionDeduction(2026, 9000000, true, 0), 9000000 * 0.05 + 1455000);
  assert.equal(T.pensionDeduction(2026, 12000000, true, 0), 1955000);
  // 他の所得の列・65歳未満
  assert.equal(T.pensionDeduction(2026, 2000000, true, 15000000), 1000000);
  assert.equal(T.pensionDeduction(2026, 2000000, true, 25000000), 900000);
  assert.equal(T.pensionDeduction(2026, 1000000, false, 0), 600000);
  assert.equal(T.pensionDeduction(2026, 2000000, false, 0), 2000000 * 0.25 + 275000);
});
test('年金の所得 → 総所得金額等 → 医療費控除の計算に使う', () => {
  const { v, a } = setup(1950); const f = M.filing(v, 2026, a.id, true); f.profile.pension = true;
  assert.equal(T.pensionIncome(2026, v, a.id).level, '要確認');
  f.pension.push(M.pensionRecord({ paid: 1800000, withheld: 0, socIns: 120000 }));
  const pi = T.pensionIncome(2026, v, a.id); assert.equal(pi.zatsu, 700000); assert.equal(pi.over65, true);
  const s = T.sogo(2026, v, a.id); assert.equal(s.value, 700000); assert.equal(s.level, '目安');
  const d = SN.medical.deduction(2026, 150000, s.value); assert.equal(d.deduction, 150000 - 35000);
  f.sogo = 900000; f.sogoManual = true; assert.equal(T.sogo(2026, v, a.id).value, 900000, '自分で入れた額が優先');
  // 生まれた年が分からないと要確認
  const w = setup(null); const g = M.filing(w.v, 2026, w.a.id, true); g.profile.pension = true; g.pension.push(M.pensionRecord({ paid: 1000000 }));
  assert.equal(T.pensionIncome(2026, w.v, w.a.id).level, '要確認');
});
test('セルフメディケーション税制: (購入額−補填)−12,000円、最高88,000円', () => {
  const { v, a } = setup(); const f = M.filing(v, 2026, a.id, true);
  f.selfmed.push(M.selfmedRecord(v, 2026, { payee: 'Aドラッグ', drug: 'かぜ薬', paid: 30000, date: '2026-02-01' }));
  f.selfmed.push(M.selfmedRecord(v, 2026, { payee: 'Aドラッグ', drug: '湿布', paid: 5000, reimbursed: 1000 }));
  const r = T.selfmed(2026, f); assert.equal(r.net, 34000); assert.equal(r.deduction, 22000);
  f.selfmed.push(M.selfmedRecord(v, 2026, { payee: 'B薬局', drug: '目薬', paid: 200000 })); assert.equal(T.selfmed(2026, f).deduction, 88000);
  assert.throws(() => M.selfmedRecord(v, 2026, { payee: 'x', paid: 100, date: '2025-12-31' }), /2026年ではありません/);
  // 印刷用: 支払先ごとにまとめる
  const rows = SN.forms.selfmedRows(f.selfmed); assert.equal(rows.length, 2); assert.equal(rows[0].drug, 'かぜ薬、湿布'); assert.equal(rows[0].reimb, 1000);
  const html = SN.forms.selfmedHTML(v, 2026, a.id, 'data:image/jpeg;base64,AA=='); assert.match(html, /出典：国税庁ホームページ/); assert.match(html, /88,000/); assert.match(html, /国税 花子/);
});
test('事業: 科目 → 収支内訳書の欄、空き欄、所得', () => {
  const b = { year: 2026, income: [{ account: '売上', amount: 3600000 }, { account: '雑収入', amount: 10000 }], expenses: [{ account: '通信費', amount: 84000 }, { account: '地代家賃', amount: 360000 }, { account: '外注費', amount: 200000 }, { account: 'ソフトウェア利用料', amount: 50000 }, { account: '会議費', amount: 12000 }, { account: '仕入高', amount: 100000 }] };
  const r = T.businessTotals(b, 2026);
  assert.equal(r.line['1'], 3600000); assert.equal(r.line['3'], 10000); assert.equal(r.line['4'], 3610000);
  assert.equal(r.line['ho'], 84000); assert.equal(r.line['15'], 360000); assert.equal(r.line['12'], 200000); assert.equal(r.line['6'], 100000);
  assert.deepEqual(r.free.map((s) => [s.mark, s.account]), [['ヲ', 'ソフトウェア利用料'], ['ワ', '会議費']]);
  assert.equal(r.line['18'], 84000 + 360000 + 200000 + 50000 + 12000);
  assert.equal(r.line['21'], 3610000 - 100000 - (84000 + 360000 + 200000 + 50000 + 12000));
  assert.ok(r.unsure.some((u) => /棚卸/.test(u)));
  // 空き欄が足りないときは雑費へ（要確認）
  const many = { income: [], expenses: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'].map((k) => ({ account: k, amount: 1 })) };
  const r2 = T.businessTotals(many, 2026); assert.equal(r2.free.length, 5); assert.equal(r2.line['re'], 1); assert.equal(r2.unsure.length, 1);
});
test('取り込み: business ブロック（任意・以前の形はそのまま読める）', () => {
  const { v, a } = setup(); const I = SN.importer;
  const ok = I.previewJSON(v, 2026, a.id, { format: 'shinkoku-note-import', version: 1, year: 2026, business: { year: 2026, income: [{ account: '売上', amount: 1000000 }], expenses: [{ account: '通信費', amount: 50000 }], allocation_note: '家賃30%' } });
  assert.ok(!ok.error, ok.error); assert.ok(ok.business.ok); assert.equal(I.commit(v, 2026, a.id, ok).added, 1);
  const f = M.filing(v, 2026, a.id); assert.equal(f.business.income[0].amount, 1000000); assert.equal(f.profile.business, true); assert.equal(T.sogo(2026, v, a.id).value, 950000);
  assert.match(I.previewJSON(v, 2026, a.id, { format: 'shinkoku-note-import', version: 1, business: { year: 2026, income: [{ account: '売上', amount: '1万' }], expenses: [] } }).error, /整数/);
  assert.match(I.previewJSON(v, 2026, a.id, { format: 'shinkoku-note-import', version: 1, business: { year: 2026, income: [], expenses: [], bank: 'x' } }).error, /知らない項目/);
  assert.ok(I.previewJSON(v, 2026, a.id, { format: 'shinkoku-note-import', version: 1, medical: [] }).business === null, 'business が無くても読める');
});
test('写真の読み取り結果（meisai-ocr）→ 1件ずつの候補', () => {
  const obj = { format: 'meisai-ocr', version: 1, files: [{ name: 'r1.jpg', type: 'image', pages: [{ source: 'ocr', thumb: 'data:image/jpeg;base64,AA==', lines: [{ text: 'みどり内科クリニック' }, { text: '国税 花子 様' }, { text: '2026年3月5日' }, { text: '保険点数 120点' }, { text: '領収金額 1,230円' }] }] }, { name: 'bad.pdf', type: 'pdf', error: '読めません' }] };
  assert.ok(SN.ocr.isOcr(obj)); const c = SN.ocr.candidates(obj, 2026); assert.equal(c.length, 2);
  assert.deepEqual([c[0].cand.date, c[0].cand.paid, c[0].cand.payee, c[0].cand.patientName], ['2026-03-05', 1230, 'みどり内科クリニック', '国税 花子']);
  assert.deepEqual(c[0].cand.cats, ['treat']); assert.ok(c[0].thumb); assert.equal(c[1].error, '読めません');
  const c2 = SN.ocr.guessPage([{ text: 'さくら薬局' }, { text: 'R8.4.1' }, { text: '¥2,000' }, { text: '¥480' }], 2026); assert.equal(c2.paid, 2000); assert.equal(c2.date, '2026-04-01');
});
test('戻る・進む（何段でも）と、前の状態', () => {
  const H = SN.history; const h = H.create(3);
  assert.equal(H.canUndo(h), false); H.record(h, 's0', '1件目の追加'); H.record(h, 's1', '2件目の追加');
  const u = H.undo(h, 's2'); assert.equal(u.state, 's1'); assert.equal(u.label, '2件目の追加'); assert.ok(H.canRedo(h));
  assert.equal(H.redo(h, 's1').state, 's2'); H.undo(h, 's2'); H.record(h, 's1', '別の変更'); assert.equal(H.canRedo(h), false, '新しい変更で「進む」は消える');
  for (let i = 0; i < 5; i++) H.record(h, 'x' + i, 'n' + i); assert.equal(h.past.length, 3, '上限');
  let list = []; for (let i = 0; i < 25; i++) list = H.addSnapshot(list, { at: '2026-03-0' + (i < 10 ? 1 : 2) + 'T10:' + String(i).padStart(2, '0') + ':00', data: 'd' + i, label: 'l' });
  assert.equal(list.filter((x) => !x.daily || list.indexOf(x) < 20).length >= 20, true); assert.ok(list.some((x) => x.data === 'd0'), '日ごとの1個は残る'); assert.ok(list.length <= 22);
  assert.equal(H.addSnapshot(list, { at: '2026-03-03', data: list[0].data }).length, list.length, '同じ中身は増やさない');
});
test('ゴミ箱・複製・合わせる・鍵', () => {
  const { v, a } = setup(); const m = M.addMedical(v, 2026, a.id, { patient: a.id, payee: 'A内科', paid: 1000 }); M.addMedical(v, 2026, a.id, { patient: a.id, payee: 'B薬局', paid: 500 });
  const t = M.softDelete(v, 2026, a.id, 'medical', m.id); assert.equal(M.filing(v, 2026, a.id).medical.length, 1); assert.equal(v.trash.length, 1); assert.match(M.describe('medical', t.item), /A内科/);
  M.restore(v, t.id); assert.equal(M.filing(v, 2026, a.id).medical[0].payee, 'A内科', '元の位置に戻る'); assert.equal(v.trash.length, 0);
  const c = M.duplicate(v, 2026, a.id, 'medical', m.id); assert.notEqual(c.id, m.id); assert.equal(M.filing(v, 2026, a.id).medical.length, 3);
  const other = M.newVault(); const a2 = M.addPerson(other, { label: '母', name: '国税 花子' }); const b2 = M.addPerson(other, { label: '父', name: '国税 太郎' });
  M.addMedical(other, 2026, a2.id, { patient: b2.id, payee: 'C歯科', paid: 3000 });
  const res = M.merge(v, other); assert.equal(res.added, 1); assert.equal(v.people.length, 2); const f = M.filing(v, 2026, a.id); assert.equal(f.medical.length, 4); assert.equal(M.person(v, f.medical[3].patient).label, '父');
  assert.equal(M.merge(v, other).added, 0, '二度目は増えない（同じ記録は二重に入れない）');
});
test('鍵・立場ごとの画面と次にやること', () => {
  const { v, a } = setup(); v.settings.role = 'pension'; const S = SN.steps;
  assert.equal(S.steps(v, 2026, a.id)[0].act, 'newyear');
  const f = M.filing(v, 2026, a.id, true); let st = S.steps(v, 2026, a.id); assert.equal(S.next(st).id, 'docs'); assert.equal(st.length, 5);
  assert.ok(!S.visibleTabs(v, f).includes('business')); v.settings.role = 'business'; assert.ok(S.visibleTabs(v, f).includes('business')); assert.ok(!S.visibleTabs(v, f).includes('pension'));
  v.settings.showAll = true; assert.equal(S.visibleTabs(v, f).length, S.TABS.length);
  assert.equal(SN.history.isLocked(v, 2026, a.id), false); f.locked = true; assert.equal(SN.history.isLocked(v, 2026, a.id), true);
  assert.match(S.term('reimbursed'), /保険などから戻るお金.*補填される金額/);
});
test('作成コーナーの入力順ガイド・収支内訳書の転記メモ', () => {
  const { v, a } = setup(); const f = M.filing(v, 2026, a.id, true); f.profile.pension = true;
  f.pension.push(M.pensionRecord({ paid: 1800000, withheld: 12000, socIns: 120000 }));
  const g = SN.forms.kcGuideHTML(v, 2026, a.id); assert.match(g, /公的年金等の入力/); assert.match(g, /1,800,000円/); assert.match(g, /令和7年分/); assert.match(g, /要確認/); assert.match(g, /マイナンバー・口座番号・暗証番号は、作成コーナーの画面で直接/);
  f.business = { year: 2026, income: [{ account: '売上', amount: 1000000 }], expenses: [{ account: '通信費', amount: 50000 }] };
  const s = SN.forms.shushiMemoHTML(v, 2026, a.id); assert.match(s, /国税庁の様式ではありません/); assert.match(s, /950,000 円/);
});

test('使う人の確認で直した所: 置き場所の残り・医療費の申告をしない', () => {
  const { v, a } = setup(); v.settings.role = 'business'; const S = SN.steps;
  const f = M.filing(v, 2026, a.id, true);
  if (!f.documents.length) f.documents.push({ id: 'd1', kind: '年金の源泉徴収票', location: '' }, { id: 'd2', kind: '国民健康保険の納付', location: '' });
  f.documents[0].location = '机';
  let d = S.steps(v, 2026, a.id).find((s) => s.id === 'docs');
  assert.equal(d.done, false); assert.match(d.hint, /あと\d+つ/);
  for (const x of f.documents) x.location = x.location || '机';
  d = S.steps(v, 2026, a.id).find((s) => s.id === 'docs'); assert.equal(d.done, true);
  assert.equal(S.steps(v, 2026, a.id).find((s) => s.id === 'medin').done, false);
  f.noMedical = true; assert.equal(S.steps(v, 2026, a.id).find((s) => s.id === 'medin').done, true);
});
