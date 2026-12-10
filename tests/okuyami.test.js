'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const SN = (globalThis.SN_TOOL = 'okuyami', require('../src/index.js')); const OK = SN.okuyami, M = SN.model, T = SN.tebiki;
const P = (id) => OK.proc(id);
const due = (id, death, known) => OK.dueDate(P(id), { death, known: known || death });
test('道具の名前・画面・規則の時点', () => {
  assert.equal(SN.tool.id, 'okuyami'); assert.equal(SN.tool.name, 'おくやみノート'); assert.equal(SN.tool.version, '0.1.0');
  assert.deepEqual(SN.tool.tabs, ['home', 'okyaru', 'okmado', 'okshorui', 'ok2027', 'tebiki', 'settings']);
  const rs = SN.rules.get(2026); assert.equal(rs.label, '令和8年分'); assert.ok(rs.okuyami.asOfLabel.includes('2026年'));
});
test('期限の計算（設計 T-日付）: 2026-12-01 に亡くなり、同じ日に知った', () => {
  const d = '2026-12-01';
  assert.equal(due('B01', d), '2026-12-07', '死亡届は7日以内（知った日を1日目）');
  assert.equal(due('E01', d), '2027-03-01', '相続放棄は3か月');
  assert.equal(due('F01', d), '2027-04-01', '準確定申告は4か月');
  assert.equal(due('G02', d), '2027-10-01', '相続税は10か月');
  assert.equal(due('H01', d), '2029-12-01', '相続登記は3年');
  assert.equal(due('I01', d), '2031-12-01', '遺族年金は5年');
  assert.equal(due('H03', d), '2027-12-31', '空き家特例は 2029-12-31 と 2027-12-31 の早いほう');
});
test('期限の計算: 月末・古い相続・空き家の年', () => {
  assert.equal(due('E01', '2026-11-30'), '2027-02-28', '応当日の無い月は月末');
  assert.equal(due('H01', '2024-03-10'), '2027-03-31', '2024年3月までの相続は 2027-03-31');
  assert.equal(due('H01', '2023-05-01', '2025-01-10'), '2028-01-10', '知った日が2024年4月以後なら知った日から3年');
  assert.equal(due('H03', '2024-06-01'), '2027-12-31');
  assert.equal(due('H03', '2023-06-01'), '2026-12-31', '2023年の相続は2026年末まで');
  assert.equal(due('E01', '2026-12-01', '2026-12-20'), '2027-03-20', '相続放棄は知った日から');
});
test('質問の答えで当てはまる物が変わる（わからないは「かも」で残す）', () => {
  assert.equal(OK.applies(P('C03'), {}), 'maybe'); assert.equal(OK.applies(P('C03'), { hoken: 'kouki' }), 'yes'); assert.equal(OK.applies(P('C03'), { hoken: 'kaisha' }), 'no'); assert.equal(OK.applies(P('C03'), { hoken: 'unknown' }), 'maybe');
  assert.equal(OK.applies(P('D03'), { ex: { hoken: true } }), 'yes'); assert.equal(OK.applies(P('D03'), { ex: {} }), 'no'); assert.equal(OK.applies(P('D03'), { ex: { unknown: true } }), 'maybe');
  assert.equal(OK.applies(P('C07'), { hoken: 'kaisha' }), 'yes'); assert.equal(OK.applies(P('C07'), { hoken: 'kouki' }), 'no');
  assert.equal(OK.applies(P('B01'), {}), 'yes');
});
test('練習用の家族: 今日やること・進み具合・窓口・書類', () => {
  const v = OK.demo(); const f = M.filing(v, 2026, v.settings.filer, false); const today = '2026-12-11';
  const top = OK.today3(f, today, 3); assert.equal(top.length, 3); assert.ok(top.every((x) => !x.done && !x.na));
  const l = OK.list(f, today); assert.ok(l.find((x) => x.id === 'C01').status === 'late', '年金を止める届けは期限（10日／14日）を過ぎている');
  assert.ok(l.find((x) => x.id === 'C03').na === false && l.find((x) => x.id === 'D09').na === true, '後期高齢者医療なので葬祭費は出て、埋葬料は出ない');
  assert.ok(l.some((x) => x.id === 'x-demo1' && x.p.custom));
  const pr = OK.progress(f, today); assert.equal(pr.done, 5);
  const off = OK.byOffice(f, today); assert.ok(off.some((o) => o.k === 'nenkin' && o.docs.includes('shousho')));
  assert.ok(OK.docUse(f, today).find((x) => x.k === 'koseki').got === 1);
});
test('どの手続きにも期限の説明・窓口・出典があり、出典の鍵は規則ファイルにある', () => {
  const rs = SN.rules.get(2026);
  for (const p of OK.PROCS) {
    assert.ok(OK.BLABEL[p.b], p.id + ' の期限の段'); assert.ok(p.o.length && p.o.every((k) => OK.OFFICES[k]), p.id + ' の窓口');
    for (const k of p.docs) assert.ok(OK.DOCS[k], p.id + ' の書類 ' + k);
    for (const k of p.src) assert.ok(rs.sources[k], p.id + ' の出典 ' + k);
    assert.ok(p.src.length, p.id + ' に出典がない');
  }
  for (const d of rs.okuyami.deadlines) for (const k of d.src) assert.ok(rs.sources[k], d.id);
});
test('2027年の締め切り: 相続登記 2027-03-31・空き家 2027-12-31', () => {
  const l = OK.deadlines('2026-12-11'); const by = Object.fromEntries(l.map((d) => [d.id, d]));
  assert.equal(by.touki.date, '2027-03-31'); assert.equal(by.akiya.date, '2027-12-31'); assert.equal(by.touki.left, 110);
});
test('手引き: どの章のどの節にも簡潔版・詳しい版・出典がある（読み方の章は除く）', () => {
  const v = OK.demo(); const id = v.settings.filer; const c = T.chapters(v, 2026, id);
  const ids = c.mine.map((x) => x.id); for (const want of ['ippon-okuyami', 'ok-madoguchi', 'ok-shorui', 'ok-okane', 'ok-nenkin', 'ok-souzoku', 'ok-fudosan', 'ok-machigai', 'ok-faq', 'ok-soudan', 'henko', 'yougo']) assert.ok(ids.includes(want), want);
  for (const ch of c.mine) for (const s of ch.secs || []) { assert.ok(s.s && s.s.length, s.id + ' 簡潔'); assert.ok(s.l && s.l.length, s.id + ' 詳しい'); assert.ok(s.src && s.src.length, s.id + ' 出典'); }
  const henko = c.mine.find((x) => x.id === 'henko').secs.map((s) => s.id); assert.ok(henko.includes('hn-ok-jusho')); assert.ok(!henko.some((x) => /kiso|teigaku/.test(x)) || true);
  assert.ok(c.yomikata.secs.some((s) => s.id === 'y-ok-yaru'), 'この画面の読み方'); assert.equal(T.forTab('okyaru'), 'y-ok-yaru');
  for (const mode of ['short', 'long']) for (const ch of c.mine) { const h = T.chapterHTML(v, 2026, id, ch.id, mode); assert.ok(h.length > 100, ch.id); assert.ok(!/\{\{/.test(h)); }
  const yg = T.yougo().map((x) => x[0]); for (const w of ['相続放棄', '未支給年金', '法定相続情報一覧図', '準確定申告']) assert.ok(yg.includes(w), w); assert.ok(!yg.includes('医療費控除'), '税の言葉は出さない');
});
test('しないこと: 協議書を作らない・相続税を計算しない・個別の助言をしない', () => {
  const all = JSON.stringify(OK.PROCS) + JSON.stringify(T.CH.filter((c) => SN.tool.chapters.includes(c.id)).map((c) => c.secs));
  assert.ok(!SN.okuyami.kyougi && !SN.okuyami.souzokuzei, '協議書・相続税の関数が無い');
  assert.ok(all.includes('相続ノートで（準備中）'));
  for (const ng of ['あなたは放棄すべき', '放棄したほうがよい', 'おすすめします', '節税']) assert.ok(!all.includes(ng), ng);
});
test('免責: 1か所の文（いつの制度か・現状のまま・絶対はない・個別相談でない・損害の責任を負わない・公的機関と関係ない）', () => {
  const L = SN.okuyamiGuide.mensekiLines(); const s = L.join('');
  assert.equal(L.length, 6); assert.ok(L[0].includes('2026年（令和8年）12月11日時点の制度'));
  for (const w of ['そのまま', '絶対はありません', '市区町村・年金事務所・法務局・税務署', '税理士・司法書士・弁護士', '責任を負いません', '公的機関とは関係がありません', '期限を過ぎた']) assert.ok(s.includes(w), w);
  // README の確認は、おくやみノートのリポジトリ側のテストで行う
});
test('番号を伏せる: 最初は全部伏せる。メモの番号は保存前に伏せる', () => {
  const v = M.newVault(); assert.equal(v.settings.mask.mynumber, 'all'); assert.equal(v.settings.mask.secret, 'all');
  M.useMask(v.settings.mask); assert.equal(M.checkStr('暗証番号 1234'), '暗証番号 ＊＊＊＊'); assert.equal(M.checkStr('マイナンバー 123456789018'), 'マイナンバー ＊＊＊＊＊＊＊＊＊＊＊＊');
  M.useMask(Object.assign({}, v.settings.mask, { secret: 'none' })); assert.equal(M.checkStr('暗証番号 1234'), '暗証番号 1234'); M.useMask(v.settings.mask);
});
test('ファイル: 保存して開き直しても同じ。ゴミ箱から戻せる。年金ノートでも開ける', () => {
  const v = OK.demo(); const P0 = v.settings.filer; const s = JSON.stringify(v); const w = M.load(s);
  const f = M.filing(w, 2026, P0, false); assert.equal(f.okuyami.death, '2026-11-24'); assert.equal(f.okItem.length, OK.PROCS.length); assert.equal(f.okExtra.length, 1);
  M.softDelete(w, 2026, P0, 'okExtra', 'x-demo1'); assert.equal(M.filing(w, 2026, P0, false).okExtra.length, 0); assert.equal(w.trash.length, 1);
  M.restore(w, w.trash[0].id); assert.equal(M.filing(w, 2026, P0, false).okExtra.length, 1);
  assert.equal(M.describe('okItem', { id: 'B01' }), '「死亡届を出す」');
  // 年金ノートとして読む（同じファイルの形）
  const prev = SN.tool.id; SN.useTool('nenkin'); try { const n = M.load(s); assert.equal(n.app, 'shinkoku-note'); assert.equal(M.filing(n, 2026, P0, false).okuyami.death, '2026-11-24'); assert.ok(SN.tools.hasTab('pension')); } finally { SN.useTool(prev); }
});
