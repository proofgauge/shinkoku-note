'use strict';
/* v0.4: 3つの道具に分けた後の申告ノート（医療費ノートのファイルの取り込み・v0.3 のファイル・画面） */
const test = require('node:test'); const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const SN = require('../src/index.js'); const M = SN.model;
const rd = (p) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', p), 'utf8'));
function setup() { const v = M.newVault(); const a = M.addPerson(v, { label: 'わたし', name: '試験 一郎', birthYear: 1952 }); v.settings.filer = a.id; v.settings.role = 'pension'; M.filing(v, 2026, a.id, true); return { v, a }; }

test('申告ノートの画面: 医療費・年末調整の画面は無く、行き先を案内する', () => {
  for (const t of ['medical', 'nencho']) { assert.ok(!SN.tools.hasTab(t)); assert.ok(SN.tools.whereTab(t)); }
  assert.equal(SN.tools.whereTab('medical').id, 'iryouhi'); assert.equal(SN.tools.whereTab('nencho').id, 'nenmatsu');
  const { v } = setup(); assert.ok(!SN.steps.visibleTabs(v).includes('medical'));
  assert.equal(SN.tool.nta, false, '申告ノートの HTML には国税庁の様式を入れない');
});
test('医療費ノートのファイルを取り込む: 合計が同じ・入れ替え・人のつながり・次にやることが済み', () => {
  const ex = rd('examples/iryouhi-note-example.json'); assert.equal(ex.madeBy, 'iryouhi');
  const { v, a } = setup(); const f = M.filing(v, 2026, a.id);
  f.medical.push({ id: 'old', patient: a.id, payee: '前の分', category: 'treat', paid: 999, reimbursed: 0, date: '2026-01-01' });
  assert.equal(SN.steps.steps(v, 2026, a.id).find((s) => s.id === 'medin').done, true);
  const r = M.importMedical(v, ex, 2026, a.id);
  assert.ok(r.count > 0); assert.ok(!M.filing(v, 2026, a.id).medical.some((m) => m.payee === '前の分'), '前の分と入れ替える');
  assert.equal(SN.medical.totals(v, 2026, a.id).net, SN.medical.totals(ex, 2026, ex.settings.filer).net);
  for (const m of M.filing(v, 2026, a.id).medical) assert.ok(v.people.some((p) => p.id === m.patient));
  assert.ok(r.addedPeople >= 0);
});
test('医療費ノートで「申告しない」にしたファイルは、医療費控除を受けないとして取り込む', () => {
  SN.useTool('iryouhi'); let w; try { w = M.newVault(); const b = M.addPerson(w, { label: 'わたし' }); w.settings.filer = b.id; M.filing(w, 2026, b.id, true).noMedical = true; } finally { SN.useTool('shinkoku'); }
  const { v, a } = setup(); const r = M.importMedical(v, w, 2026, a.id);
  assert.equal(r.noMedical, true); assert.equal(M.filing(v, 2026, a.id).noMedical, true);
});
test('v0.3 のファイル: 医療費・年末調整の答えは消さずに読み、分かれた案内を出す印（split04）は無い', () => {
  const v = rd('tests/fixtures/v03-note.json'); const c = M.contents(v);
  assert.equal(c.medical, 17); assert.equal(c.nencho, true); assert.ok(!v.settings.split04);
  const n = M.newVault(); assert.equal(n.settings.split04, true); assert.equal(n.madeBy, 'shinkoku');
  const into = M.newVault(); M.merge(into, v); const c2 = M.contents(into); assert.equal(c2.medical, 17); assert.equal(c2.nencho, true);
});
test('事業の取り込み（明細ノートの business ブロック）は申告ノートに残る', () => {
  const ex = rd('examples/business-example.json'); const { v, a } = setup();
  const pv = SN.importer.previewJSON(v, 2026, a.id, JSON.stringify(ex)); assert.ok(!pv.error, pv.error);
});
