'use strict';
// v0.6: 副業ノート・個人事業ノート・年の文字の差し込み・家内労働者の特例（給与あり）・控除（ふるさと・住宅ローン）
const test = require('node:test'); const assert = require('node:assert/strict');
const fs = require('fs'); const path = require('path');
const SN = require('../src/index.js'); const M = SN.model;
const withTool = (id, fn) => { const was = SN.tool.id; SN.useTool(id); try { return fn(); } finally { SN.useTool(was); } };
function who(fn) { const v = M.newVault(); const p = M.addPerson(v, { label: 'わたし', relation: 'self' }); const f = M.filing(v, 2026, p.id, true); fn(f, v, p); return { v, f, p, id: p.id }; }
const sal = (paid, nencho) => ({ id: 'w' + Math.random(), payer: '試験', paid, afterDed: null, withheld: 0, socialIns: 0, nencho: nencho === undefined ? 'done' : nencho });
const zat = (income, expense, kind, useMin) => ({ id: 'z' + Math.random(), payer: '相手', kind: kind || 'gyomu', income, expense, withheld: 0, useMin: !!useMin });

test('年の文字: {{年分}} などは規則ファイルから埋まる（年が変われば文章も変わる）', () => {
  assert.equal(SN.rules.fill(2026, '{{年分}}は{{申告期間}}'), '令和8年分は令和9年2月16日〜3月15日');
  assert.equal(SN.rules.fill(2026, '{{申告期限}}・{{翌年}}・{{画面基準}}・{{作成コーナー公開}}'), '令和9年3月15日・令和9年・令和7年分・令和9年1月');
  assert.equal(SN.rules.fill(2026, '最低額 {{家内労働者の最低額}}'), '最低額 69万円');
  assert.equal(SN.rules.fill(2026, '{{知らない鍵}}'), '{{知らない鍵}}');
  assert.equal(SN.rules.fill(2026, '年の文字なし'), '年の文字なし');
});
test('年の文字: 手引きの全章（簡潔版・詳しい版）に、埋まっていない {{ が残らない（全部の道具）', () => {
  for (const t of ['nenkin', 'fukugyo', 'kojin', 'shinkoku', 'iryouhi', 'nenmatsu']) withTool(t, () => {
    const { v, id } = who((f) => { f.profile.salary = true; });
    const c = SN.tebiki.chapters(v, 2026, id); for (const x of [c.yomikata].concat(c.mine, c.others)) for (const mode of ['short', 'long']) assert.ok(!/\{\{/.test(SN.tebiki.chapterHTML(v, 2026, id, x.id, mode)), t + ' ' + x.id + ' ' + mode);
  });
});
test('年の文字: 新しい手引きの文章に、年の文字が直に書かれていない（規則ファイルから埋める）', () => {
  for (const f of ['guide-fukugyo.js', 'guide-kojin.js', 'fukugyo.js', 'kojin.js', 'kojo.js']) assert.ok(!/令和\d+年|20\d\d年/.test(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8').replace(/^\s*\/\*[\s\S]*?\*\//, '')), f);
});
test('家内労働者の特例: 給与がなければ最低額（収入が限度）、給与が最低額以上なら使えない、給与が少なければ「最低額 − 給与所得控除額」', () => {
  const calc = (f) => SN.tax.zatsuWorkCalc(2026, f);
  assert.equal(calc({ zatsuWork: [zat(800000, 20000, 'kanai', true)] }).expense, 690000);
  assert.equal(calc({ zatsuWork: [zat(300000, 20000, 'kanai', true)] }).expense, 300000);
  const a = calc({ salaries: [sal(700000)], zatsuWork: [zat(500000, 10000, 'kanai', true)] }); assert.equal(a.expense, 10000); assert.ok(a.notes.some((n) => /使えません/.test(n)));
  const b = calc({ salaries: [sal(400000, 'none')], zatsuWork: [zat(500000, 10000, 'kanai', true)] }); assert.equal(b.expense, 290000); assert.equal(b.shotoku, 210000); assert.ok(!b.notes.some((n) => /要確認/.test(n)));
  assert.equal(calc({ zatsuWork: [zat(800000, 20000, 'gyomu', true)] }).expense, 20000);
});
test('副業ノートの判定: 副業20万円超 → 必要／20万円以下 → 不要（住民税の案内）／給与なし・副業の答えなし → まだ分からない', () => withTool('fukugyo', () => {
  const H = (p) => SN.kits.fukugyo.hantei(p.v, 2026, p.id);
  assert.equal(H(who((f) => { f.salaries = [sal(4200000)]; f.zatsuWork = [zat(480000, 60000)]; })).verdict, '必要');
  const small = H(who((f) => { f.salaries = [sal(5000000)]; f.zatsuWork = [zat(150000, 40000)]; })); assert.equal(small.verdict, '不要'); assert.ok(small.notes.some((n) => /住民税/.test(n)));
  assert.equal(H(who((f) => { f.salaries = [sal(5000000)]; f.zatsuWork = [zat(250000, 40000)]; })).verdict, '必要');
  assert.equal(H(who((f) => { f.salaries = [sal(5000000)]; })).verdict, 'まだ分からない');
  assert.equal(H(who((f) => { f.salaries = [sal(5000000)]; f.noWork = true; })).verdict, '不要');
  assert.equal(H(who((f) => { })).verdict, 'まだ分からない');
  assert.equal(H(who((f) => { f.salaries = [sal(21000000)]; f.noWork = true; })).verdict, '必要');
  const two = who((f) => { f.salaries = [sal(5000000, 'done'), sal(150000, 'none')]; f.zatsuWork = [zat(100000, 0)]; }); const t = H(two); assert.equal(t.verdict, '必要'); assert.equal(t.level, '要確認');
  assert.equal(H(who((f) => { f.salaries = [sal(5000000, 'done'), sal(80000, null)]; f.noWork = true; })).verdict, 'まだ分からない');
}));
test('副業ノート: ふるさと納税の寄附金控除の目安（合計 − 2,000円・総所得金額等の40%まで）と、書類・作成コーナーの表', () => withTool('fukugyo', () => {
  const p = who((f) => { f.salaries = [sal(4200000)]; f.zatsuWork = [zat(480000, 60000)]; f.furusato = [{ id: 'u1', city: 'a', amount: 30000, onestop: false }, { id: 'u2', city: 'b', amount: 60000, onestop: false }]; f.housing = 'first'; f.juminHow = 'self'; });
  const fu = SN.kojo.furusato(p.v, 2026, p.id); assert.equal(fu.total, 90000); assert.equal(fu.deduction, 88000); assert.equal(fu.count, 2);
  const ids = SN.kits.fukugyo.docs(p.v, 2026, p.id).map((d) => d.id); for (const k of ['kyuyo-slip', 'gyomu-paper', 'keihi-paper', 'furusato-cert', 'housing-zan', 'housing-keiyaku', 'card', 'kouza']) assert.ok(ids.includes(k), k);
  const kc = SN.kits.fukugyo.kcMap(p.v, 2026, p.id); const all = JSON.stringify(kc);
  assert.ok(/雑（業務・その他）/.test(all) && /寄附金控除/.test(all) && /住宅借入金等特別控除/.test(all) && /自分で納付/.test(all) && !/\{\{/.test(all));
  const big = who((f) => { f.salaries = [sal(4000000)]; f.furusato = [{ id: 'u', city: 'a', amount: 9000000, onestop: false }]; f.noWork = true; }); assert.equal(SN.kojo.furusato(big.v, 2026, big.id).deduction, big.f && SN.kojo.furusato(big.v, 2026, big.id).limit - 2000);
}));
test('副業ノート: 内職（家内労働者）で特例を使うと、支払者欄の末尾「（措法27）」を表に出す', () => withTool('fukugyo', () => {
  const p = who((f) => { f.salaries = [sal(400000, 'none')]; f.zatsuWork = [zat(500000, 10000, 'kanai', true)]; });
  assert.ok(JSON.stringify(SN.kits.fukugyo.kcMap(p.v, 2026, p.id)).includes('（措法27）'));
  assert.equal(SN.tax.zatsuWorkCalc(2026, p.f).shotoku, 210000);
}));
test('副業ノート: 一本道は8つの段・申告しないにすると2〜7段目は「今年はしない」', () => withTool('fukugyo', () => {
  const p = who((f) => { f.salaries = [sal(5000000)]; f.noWork = true; });
  const k = SN.kits.fukugyo; assert.equal(k.ippon(p.v, 2026, p.id).length, 8); assert.deepEqual(k.ippon(p.v, 2026, p.id).map((s) => s.done), [false, false, true, false, false, false, false, false]);
  p.f.ippon = { hantei: true, noFile: true }; assert.deepEqual(k.ippon(p.v, 2026, p.id).map((s) => s.done), [true, true, true, true, true, true, true, false]);
  assert.equal(SN.steps.steps(p.v, 2026, p.id).length, 8);
}));
test('個人事業ノートの判定（目安）: 所得が基礎控除より多い → 必要／以下 → 不要（住民税の案内）／売上なし → まだ分からない。表は収支内訳書の欄', () => withTool('kojin', () => {
  const H = (p) => SN.kits.kojin.hantei(p.v, 2026, p.id); const biz = (inc, exp) => ({ year: 2026, income: inc.map(([account, amount], i) => ({ id: 'i' + i, account, amount })), expenses: exp.map(([account, amount], i) => ({ id: 'e' + i, account, amount })), allocation_note: '', map: {} });
  const a = who((f) => { f.profile.business = true; f.business = biz([['売上', 3200000]], [['通信費', 100000]]); }); assert.equal(H(a).verdict, '必要');
  const b = who((f) => { f.profile.business = true; f.business = biz([['売上', 800000]], [['通信費', 100000]]); }); const hb = H(b); assert.equal(hb.verdict, '不要'); assert.ok(hb.notes.some((n) => /住民税/.test(n)));
  assert.equal(H(who(() => { })).verdict, 'まだ分からない');
  const kc = JSON.stringify(SN.kits.kojin.kcMap(a.v, 2026, a.id)); assert.ok(/事業（営業等）/.test(kc) && /3,200,000円/.test(kc) && !/年末調整で済んだ/.test(kc));
  const ids = SN.kits.kojin.docs(a.v, 2026, a.id).map((d) => d.id); for (const k of ['sales-record', 'keihi-record', 'kaigyo', 'shakai']) assert.ok(ids.includes(k), k);
}));
test('手引き: 副業ノート・個人事業ノートの章は、規則ファイルにある出典だけを使い、章の並びは道具の設定どおり', () => {
  const rs = SN.rules.get(2026);
  for (const t of ['fukugyo', 'kojin']) withTool(t, () => {
    const { v, id } = who((f) => { f.profile.salary = true; }); const c = SN.tebiki.chapters(v, 2026, id);
    assert.deepEqual(c.mine.map((x) => x.id), SN.tool.chapters.filter((k) => c.mine.some((x) => x.id === k)));
    for (const x of c.mine) for (const s of x.secs || []) { assert.ok((s.s || []).length, x.id + s.id); for (const k of s.src || []) assert.ok(/^[A-Z]-\d{3}$/.test(k) || rs.sources[k], t + ' ' + x.id + ' ' + s.id + ' ' + k); }
    assert.equal(c.mine[0].id, SN.kits[t].chapter); assert.equal(c.mine[0].secs.length, 8);
  });
});
test('規則ファイル: 新しい決まり（K-001〜K-006）は出典つき、近似の日付はワンストップの期限と、要確認の2つ', () => {
  const rs = SN.rules.get(2026);
  for (const id of ['K-001', 'K-002', 'K-003', 'K-004', 'K-005', 'K-006']) { const r = rs.rules.find((x) => x.id === id); assert.ok(r && r.sources.length, id); }
  assert.equal(rs.dates.find((d) => d.id === 'onestop-deadline').date, '2027-01-10');
  assert.equal(rs.dates.find((d) => d.id === 'housing-loan-cert').date, null);
});
test('v0.3 の申告ノートのファイルは、副業ノート・個人事業ノート・申告ノートのどれでも開け、中身が消えない', () => {
  const file = path.join(__dirname, 'fixtures', 'v03-note.json'); const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const t of ['fukugyo', 'kojin', 'shinkoku', 'nenkin']) withTool(t, () => {
    const v = M.load(JSON.parse(JSON.stringify(raw)));
    for (const y of Object.keys(raw.filings)) for (const k of Object.keys(raw.filings[y])) { const f = v.filings[y][k]; const r = raw.filings[y][k]; assert.equal(f.medical.length, r.medical.length); assert.equal(f.pension.length, r.pension.length); assert.ok(Array.isArray(f.furusato)); assert.equal(f.housing, null); }
    assert.equal(JSON.stringify(v.people.map((p) => p.label)), JSON.stringify(raw.people.map((p) => p.label)));
  });
});

test('申告ノート v0.5: 「どのノートを使えばいいか」の小さな画面（画面は2つ、手引きは持たない）', () => withTool('shinkoku', () => {
  assert.deepEqual(SN.tool.tabs, ['home', 'settings']); assert.deepEqual(SN.tool.chapters, []);
  assert.equal(SN.tool.id, 'shinkoku'); assert.equal(SN.tool.version, '0.5.1');
  for (const t of ['nenkin', 'fukugyo', 'kojin', 'iryouhi', 'nenmatsu']) assert.ok(SN.TOOLS[t] && SN.TOOLS[t].version, t + ' の道具がある');
}));
test('申告ノート v0.5: v0.3 のファイルは消えずに読め、中身ぶんだけ合うノートを案内できる', () => withTool('shinkoku', () => {
  const j = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'v03-note.json'), 'utf8'));
  const before = JSON.stringify(j);
  const v = M.load(JSON.parse(before)); const c = M.contents(v);
  assert.ok(c && typeof c === 'object');
  assert.ok(v.people.length === j.people.length, '人が減っていない');
  assert.equal(JSON.stringify(j), before, '読み込みで元のデータを書き換えない');
  for (const y of Object.keys(j.filings)) for (const k of Object.keys(j.filings[y])) {
    const a = j.filings[y][k], b = v.filings[y][k];
    for (const key of ['medical', 'transport', 'selfmed', 'pension', 'salaries']) if (a[key]) assert.equal(b[key].length, a[key].length, key + ' が減っていない');
  }
}));


test('家内労働者等の特例の最低額（令和8年分）: 規則・計算・手引きが69万円でそろい、「要確認」は出さない', () => {
  const r = SN.rules.rule(2026, 'P-008');
  assert.equal(r.params.minimum, 690000); assert.equal(r.status, 'verified'); assert.ok(!r.unsure);
  for (const k of ['NENCHO-R8-CHANGES', 'KISO-R8-QA']) assert.ok(r.sources.includes(k), k);
  assert.equal(SN.rules.fill(2026, '{{家内労働者の最低額}}'), '69万円');
  const M = SN.model;
  for (const t of ['nenkin', 'fukugyo']) { const was = SN.tool.id; SN.useTool(t);
    const v = M.newVault(); const p = M.addPerson(v, { label: 'a' });
    for (const c of SN.tebiki.CH) { if (!SN.tool.chapters.includes(c.id)) continue;
      for (const mode of ['short', 'long']) { const h = SN.tebiki.chapterHTML(v, 2026, p.id, c.id, mode).replace(/<[^>]+>/g, ' ');
        const i = h.indexOf('家内労働者'); if (i < 0) continue;
        const seg = h.slice(i, i + 700);
        assert.ok(!/読み替え/.test(seg), t + ' ' + c.id + ' に読み替えの注記');
      } }
    SN.useTool(was); }
});
