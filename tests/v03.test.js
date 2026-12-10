/* v0.3: 手引き（簡潔版・詳しい版）・年末調整・用語集・期限カレンダー */
const test = require('node:test'); const assert = require('node:assert/strict');
const SN = require('./legacy.js')(require('../src/index.js')); const T = SN.tebiki, M = SN.model;
const strip = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
function inTool(id, fn) { SN.useTool(id); try { return fn(); } finally { SN.useTool('shinkoku'); } }
function demo() { const v = SN.demo.build(); return { v, Y: 2026, P: v.settings.filer }; }

test('どの節にも出典があり、出典のキーはすべて規則ファイルにある', () => {
  const Y = 2026; const keys = new Set();
  for (const ch of T.CH) for (const s of ch.secs) {
    if (ch.id !== 'yomikata') assert.ok((s.src || []).length || s.rule, s.id + ' に出典がない');
    for (const k of (s.src || []).concat(s.rule ? [s.rule] : [])) keys.add(k);
  }
  for (const [, , k] of T.YOUGO) keys.add(k);
  for (const k of keys) assert.ok(/^[A-Z]-\d{3}$/.test(k) ? SN.rules.rule(Y, k) : SN.rules.source(Y, k), '出典が無い: ' + k);
});
test('簡潔版と詳しい版: 詳しい版は手順・よくある間違い・こんなときはを持ち、どちらも同じ出典', () => {
  const { v, Y, P } = demo();
  const where = { 'kc-medical': 'iryouhi', iryou: 'iryouhi', nencho: 'nenmatsu' };
  for (const id of ['kc-medical', 'kc-pension', 'kc-business', 'iryou', 'jigyou', 'nencho', 'yougo', 'karenda']) inTool(where[id] || 'shinkoku', () => {
    const s = T.chapterHTML(v, Y, P, id, 'short'), l = T.chapterHTML(v, Y, P, id, 'long');
    assert.ok(s.length > 200 && l.length > s.length, id + ' の長さ');
    const src = (h) => (h.match(/class="url">[^<]+/g) || []).sort().join('|');
    if (id !== 'yougo') assert.equal(src(s), src(l), id + ' の出典が版で違う');
  });
  inTool('nenmatsu', () => {
    const l = strip(T.chapterHTML(v, Y, P, 'nencho', 'long')); assert.match(l, /よくある間違い/); assert.match(l, /こんなときは/);
    assert.doesNotMatch(strip(T.chapterHTML(v, Y, P, 'nencho', 'short')), /よくある間違い/);
  });
  // ほかの道具の章は出さない
  assert.equal(T.chapterHTML(v, Y, P, 'nencho', 'long'), ''); assert.equal(T.chapterHTML(v, Y, P, 'iryou', 'long'), '');
  inTool('nenmatsu', () => assert.equal(T.chapterHTML(v, Y, P, 'kc-pension', 'long'), ''));
});
test('医療費の早分かり: 入れた数字で計算し、見比べは計算だけ', () => {
  const { v, Y, P } = demo(); const t = inTool('iryouhi', () => strip(T.chapterHTML(v, Y, P, 'iryou', 'long')));
  assert.match(t, /169,010円/); assert.match(t, /数字の上では/); assert.doesNotMatch(t, /おすすめ|お得|選ぶべき|した方がよい/);
});
test('作成コーナー: 年金は規則の画面順、事業は収支内訳書の欄と所得', () => {
  const { v, Y, P } = demo(); const t = strip(T.chapterHTML(v, Y, P, 'kc-pension', 'long'));
  assert.match(t, /公的年金等の入力/); assert.match(t, /あなたの数字/);
  const f = M.filing(v, Y, P, true); const bb = M.businessBlock({ year: 2026, income: [{ account: '売上', amount: 3600000 }], expenses: [{ account: '通信費', amount: 84000 }, { account: 'ソフトウェア利用料', amount: 66000 }] }, 2026); f.business = bb.block || bb;
  const b = strip(T.chapterHTML(v, Y, P, 'kc-business', 'short')); assert.match(b, /① 売上（収入）金額: 3,600,000円/); assert.match(b, /ヲ ソフトウェア利用料: 66,000円/); assert.match(b, /事業の所得/);
});
test('令和8年分の数字（基礎控除・給与だけの区切り・扶養の条件）', () => {
  assert.equal(T.kisoByIncome(2026, 4890000), 1040000); assert.equal(T.kisoByIncome(2026, 4890001), 670000); assert.equal(T.kisoByIncome(2026, 6550001), 620000); assert.equal(T.kisoByIncome(2026, 25000001), 0);
  assert.equal(T.kisoBySalary(2026, 6655556), 1040000); assert.equal(T.kisoBySalary(2026, 8500000), 670000); assert.equal(T.kisoBySalary(2026, 25450001), null);
  const p = SN.rules.rule(2026, 'N-003').params; assert.equal(p.dependent, 620000); assert.equal(p.dependentSalary, 1360000); assert.equal(p.tokuteiMax, 1230000);
  assert.equal(SN.rules.rule(2026, 'N-002').params.minimum, 740000);
});
test('年末調整: 答え → 出す申告書・証明書', () => {
  let p = T.nenchoPlan({}); assert.deepEqual(p.forms.map((x) => x.id), ['fuyou', 'kiso']); assert.equal(p.certs.length, 0);
  p = T.nenchoPlan({ life: true, quake: true, house2: true, abroad: true, spouse: true, tokutei: true });
  assert.deepEqual(p.forms.map((x) => x.id), ['fuyou', 'kiso', 'hoken', 'house']);
  assert.ok(p.certs.includes('生命保険料控除証明書') && p.certs.includes('住宅ローンの年末残高証明書'));
  assert.match(p.forms[1].why, /配偶者の欄/); assert.match(p.forms[1].why, /特定親族の欄/);
  for (const x of p.forms) assert.ok(T.find(null, 2026, null, x.sec) || T.CH.some((c) => c.secs.some((s) => s.id === x.sec)), x.sec);
});
test('会社員: 年末調整の画面と手順、手引きはどの立場にも', () => {
  const { v, Y, P } = demo(); v.settings.role = 'employee'; const f = M.filing(v, Y, P, true);
  assert.ok(!SN.steps.visibleTabs(v, f).includes('nencho'), '申告ノートに年末調整の画面は無い');
  SN.useTool('nenmatsu'); try {
  assert.ok(SN.steps.visibleTabs(v, f).includes('nencho')); for (const r of ['pension', 'helper', 'employee', 'business']) { v.settings.role = r; assert.ok(SN.steps.visibleTabs(v, f).includes('tebiki'), r); }
  v.settings.role = 'employee'; let st = SN.steps.steps(v, Y, P).find((s) => s.id === 'nencho'); assert.equal(st.done, false);
  f.nencho = { answers: { life: true }, done: true }; st = SN.steps.steps(v, Y, P).find((s) => s.id === 'nencho'); assert.equal(st.done, true);
  const back = M.load(JSON.parse(JSON.stringify(v))); assert.equal(M.filing(back, Y, P, false).nencho.answers.life, true);
  assert.equal(M.defaultSettings().guideDetail, 'short');
  } finally { SN.useTool('shinkoku'); }
});
test('さがす・この画面の読み方・用語集・期限カレンダー', () => {
  const { v, Y, P } = demo();
  inTool('nenmatsu', () => { const r = T.search(v, Y, P, '扶養'); assert.ok(r.some((x) => x.sec === 'nc-fuyou')); assert.ok(r.some((x) => x.ch === 'yougo')); });
  assert.ok(!T.search(v, Y, P, '扶養').some((x) => x.sec === 'nc-fuyou'), '申告ノートでは年末調整の節を探さない');
  assert.equal(T.search(v, Y, P, '').length, 0); assert.equal(T.search(v, Y, P, 'ありえない言葉ですxyz').length, 0);
  for (const tool of ['shinkoku', 'iryouhi', 'nenmatsu']) inTool(tool, () => { for (const [k] of SN.steps.TABS) { const id = T.forTab(k); assert.ok(T.find(v, Y, P, id), tool + ' この画面の読み方: ' + k); assert.ok(k === 'home' || id !== 'y-home', tool + ': ' + k + ' の読み方が無い'); } });
  assert.ok(T.YOUGO.length >= 30); for (const [w, d] of T.YOUGO) assert.ok(d.length <= 70, w + ' の説明が長い');
  const cal = T.calendar(v, Y, P, '2026-12-10'); assert.ok(cal.items.some((i) => i.id === 'filing-period')); assert.ok(!cal.items.some((i) => i.id === 'nencho-submit'));
  v.settings.role = 'employee'; M.filing(v, Y, P, true).profile.salary = true;
  assert.ok(!T.calendar(v, Y, P, '2026-12-10').items.some((i) => i.id === 'nencho-submit'), '申告ノートの期限に年末調整は出さない');
  inTool('nenmatsu', () => { const c = T.calendar(v, Y, P, '2026-12-10').items; assert.ok(c.some((i) => i.id === 'nencho-submit')); assert.ok(!c.some((i) => i.id === 'filing-period')); });
  inTool('iryouhi', () => { const c = T.calendar(v, Y, P, '2026-12-10').items; assert.ok(c.some((i) => i.id === 'filing-period')); assert.ok(!c.some((i) => i.id === 'pension-slip')); });
});
test('手順書の簡潔版にも出典が出る', () => {
  const { v, Y, P } = demo(); const g = SN.guides.pensioner(v, Y, P);
  const s = SN.guides.toHTML(g, 'short'), l = SN.guides.toHTML(g, 'long');
  assert.ok(s.length < l.length); assert.equal((s.match(/class="src"|出典/g) || []).length > 0, true);
});
