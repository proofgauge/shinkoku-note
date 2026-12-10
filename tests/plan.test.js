'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const SN = require('./legacy.js')(require('../src/index.js'));
test('届く時期: 状況に合わせて絞り、受け取った物は済みにする', () => {
  const v = SN.demo.build(); const P = v.settings.filer;
  const c = SN.checklist.items(v, 2026, P, '2026-12-09').items; const ids = c.map((i) => i.id);
  assert.ok(ids.includes('pension-slip')); assert.ok(!ids.includes('salary-slip'), '給与の無い人には出さない'); assert.ok(!ids.includes('housing-2nd'));
  assert.equal(c.find((i) => i.id === 'life-ins').status, 'done'); assert.equal(c.find((i) => i.id === 'pension-slip').status, 'future'); assert.equal(c.find((i) => i.id === 'socins-notice').status, 'unknown');
  assert.ok(c.every((i) => i.source || i.id.startsWith('doc-')));
});
test('.ics: 日付のある物だけ、終日・前日に通知、CRLF・75バイトで折り返し', () => {
  const v = SN.demo.build(); const P = v.settings.filer;
  const c = SN.checklist.items(v, 2026, P, '2026-12-09').items; const r = SN.checklist.ics(c, 2026, '梅子');
  assert.ok(r.text.startsWith('BEGIN:VCALENDAR\r\n')); assert.ok(r.text.endsWith('END:VCALENDAR\r\n'));
  assert.equal((r.text.match(/BEGIN:VEVENT/g) || []).length, r.count); assert.ok(r.count >= 5);
  assert.match(r.text, /DTSTART;VALUE=DATE:20270216\r\nDTEND;VALUE=DATE:20270316/); assert.match(r.text, /TRIGGER:-P1D/);
  for (const line of r.text.split('\r\n')) assert.ok(new TextEncoder().encode(line).length <= 75, line);
  assert.ok(!/socins-notice/.test(r.text), '日付の無い物は入れない');
});
test('年末調整か確定申告か', () => {
  const D = (a) => SN.flow.decide(2026, a);
  let d = D({ work: 'salary', hoken: true, fuyou: true, furusato: 3 }); assert.equal(d.verdict, '年末調整で済む'); assert.equal(d.items.find((i) => i.id === 'furusato').route, 'onestop');
  d = D({ work: 'salary', iryou: true, furusato: 3 }); assert.equal(d.items.find((i) => i.id === 'furusato').route, 'kakutei'); assert.match(d.items.find((i) => i.id === 'furusato').text, /ワンストップ特例は使えません/);
  d = D({ work: 'salary', furusato: 6 }); assert.equal(d.items.find((i) => i.id === 'furusato').route, 'kakutei');
  d = D({ work: 'salary', housing: 'first' }); assert.equal(d.items[0].route, 'kakutei'); d = D({ work: 'salary', housing: 'later' }); assert.equal(d.items[0].route, 'nencho');
  d = D({ work: 'pension', pensionIncome: 1990000, otherIncome: 0, iryou: true }); assert.equal(d.verdict, '出すと戻る可能性'); assert.match(d.reasons[0], /住民税/);
  d = D({ work: 'pension', pensionIncome: 1990000, otherIncome: 0 }); assert.equal(d.verdict, '不要');
  d = D({ work: 'pension', pensionIncome: 4500000, otherIncome: 0 }); assert.equal(d.verdict, '必要');
  d = D({ work: 'pension', pensionIncome: 3000000, otherIncome: 250000 }); assert.equal(d.verdict, '必要');
  d = D({ work: 'pension' }); assert.equal(d.verdict, '要確認');
  d = D({ work: 'both', pensionIncome: 1000000, otherIncome: 0 }); assert.equal(d.verdict, '要確認');
  d = D({ work: 'pension', hoken: true, pensionIncome: 1, otherIncome: 0 }); assert.equal(d.items.find((i) => i.id === 'hoken').route, 'kakutei');
  for (const i of D({ work: 'salary', iryou: true, hoken: true, fuyou: true, furusato: 2, housing: 'first', other20: true }).items) assert.ok(i.sources.length && i.sources.every((s) => /^https:/.test(s.url)), i.id);
  assert.equal(SN.flow.decide(2031, { work: 'salary' }).verdict, '要確認');
});
test('手順書: 本人用・手伝う人用・準備メモ。番号を書かせない', () => {
  const v = SN.demo.build(); const P = v.settings.filer;
  // 申告ノート: 医療費の段は医療費ノートへの案内1つ
  const s1 = SN.guides.pensioner(v, 2026, P); assert.ok(s1.steps.some((s) => s.k === 'med-pointer' && /医療費ノート/.test(s.text))); assert.ok(s1.steps.some((s) => s.k === 'pen-slip')); assert.ok(s1.steps.some((s) => /居間の棚/.test(s.text)), '置き場所が手順書に出る');
  assert.ok(!s1.steps.some((s) => s.k === 'export'));
  const m = SN.guides.prepMemo(v, 2026, P);
  SN.useTool('iryouhi');
  try {
  const g1 = SN.guides.pensioner(v, 2026, P), g2 = SN.guides.helper(v, 2026, P);
  assert.ok(!g1.steps.some((s) => s.k === 'pen-slip'), '医療費ノートの手順書に年金の段は無い'); assert.match(g1.title, /医療費控除/);
  assert.ok(g1.steps.length >= 7); assert.ok(g2.steps.length >= 6); assert.match(g1.title, /試験 梅子/);
  assert.ok(g1.steps.some((s) => /2027年2月16日〜2027年3月15日/.test(s.when)));
  assert.ok(g1.steps.some((s) => s.level === '要確認' && /作成コーナー/.test(s.text)));
  assert.ok(g2.steps.some((s) => /暗証番号は本人が入力/.test(s.text)));
  for (const s of g1.steps.concat(g2.steps)) s.sources.forEach((x) => assert.match(x.url, /^https:/));
  assert.ok(m.items.length >= 3); assert.match(m.footer, /暗証番号/);
  const html = SN.guides.toHTML(g1); assert.ok(!/<script/i.test(html));
  } finally { SN.useTool('shinkoku'); }
});
test('ビルドした HTML: 通信の記述なし・CSP・規則とひな形を埋め込み', () => {
  const fs = require('fs'), path = require('path'), cp = require('child_process');
  const os = require('os');
  const build = (tool) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'build-' + tool + '-'));
    fs.writeFileSync(path.join(dir, 'tool.json'), JSON.stringify({ tool })); fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ version: '9.9.9' }));
    cp.execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'build.js')], { env: Object.assign({}, process.env, { NOTE_ROOT: dir }) });
    return fs.readFileSync(path.join(dir, 'site', SN.TOOLS[tool].slug + '.html'), 'utf8');
  };
  for (const tool of ['shinkoku', 'iryouhi', 'nenmatsu']) {
    const html = build(tool);
    assert.match(html, /connect-src 'none'/); assert.match(html, /default-src 'none'/);
    assert.ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon/.test(html));
    assert.ok(html.includes('SN.rules.register(')); assert.ok(!/<script[^>]+src=/i.test(html));
    assert.match(html, new RegExp('<title>' + SN.TOOLS[tool].name)); assert.match(html, /v9\.9\.9/);
    // 国税庁の様式（加工物）は医療費ノートにだけ入れる
    assert.equal(html.includes('SN.template = '), tool === 'iryouhi', tool + ' の様式');
    assert.equal(html.includes('data:image/jpeg;base64'), tool === 'iryouhi', tool + ' の明細書の画像');
  }
});
