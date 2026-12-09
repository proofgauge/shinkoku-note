'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const SN = require('../src/index.js'); const U = SN.util, G = SN.guard;
test('数字・日付の読み取り', () => {
  assert.equal(U.parseYen('１，２３０円'), 1230); assert.equal(U.parseYen('¥980'), 980); assert.equal(U.parseYen('abc'), null); assert.equal(U.parseYen('-5'), null);
  assert.equal(U.parseDate('2026/3/5'), '2026-03-05'); assert.equal(U.parseDate('令和8年3月5日'), '2026-03-05'); assert.equal(U.parseDate('R8.3.5'), '2026-03-05');
  assert.equal(U.parseDate('3/5', 2026), '2026-03-05'); assert.equal(U.parseDate('20260305'), '2026-03-05'); assert.equal(U.parseDate('2026-02-30'), null);
  assert.equal(U.serialToISO(43467), '2019-01-02'); assert.equal(U.isoToSerial('2019-01-02'), 43467); assert.equal(U.wareki(2026), '令和8年'); assert.equal(U.wareki(2019), '令和元年');
});
test('番号の遮断（マイナンバー・暗証番号・口座・カード）', () => {
  for (const s of ['1234 5678 9012', '１２３４−５６７８−９０１２', '4111-1111-1111-1111', '暗証番号は1234', 'パスワード', 'マイナンバー', '個人番号カード', '口座番号 1234567', '普通 1234567', '基礎年金番号', '被保険者番号', 'PIN 0000'])
    assert.equal(G.checkText(s).ok, false, s);
  for (const s of ['みどり整形外科', '3,200円', '2026-01-05 2026-01-12 2026-02-01', '電話 03-1234-5678', '居間の棚・青いファイル', '']) assert.equal(G.checkText(s).ok, true, s);
  assert.ok(G.scan({ a: { mynumber: 'x' } }).length > 0); assert.ok(G.scan({ cardNo: '1' }).length > 0);
  assert.equal(G.scan({ people: [{ id: 'p12345678901234abcdef' }] }).length, 0, 'id は番号扱いしない');
});
test('zip の書き出しと読み込み', async () => {
  const z = SN.zip.zip([{ name: 'a.txt', data: 'あいう' }, { name: 'フォルダ/b.bin', data: new Uint8Array([1, 2, 3]) }]);
  const u = await SN.zip.unzip(z); assert.equal(new TextDecoder().decode(u['a.txt']), 'あいう'); assert.deepEqual(Array.from(u['フォルダ/b.bin']), [1, 2, 3]);
});
test('規則ファイル: すべての決まりに出典URLと年がある', () => {
  for (const y of SN.rules.years()) {
    const rs = SN.rules.get(y); assert.equal(rs.taxYear, y); assert.ok(rs.verifiedOn);
    for (const [k, s] of Object.entries(rs.sources)) { assert.match(s.url, /^https:\/\//, k); assert.ok(s.title, k); }
    for (const r of rs.rules) { assert.ok(r.sources.length, r.id); r.sources.forEach((k) => assert.ok(rs.sources[k], r.id + ' ' + k)); if (r.status !== 'verified') assert.ok(r.unsure, r.id + ' は要確認の説明が要る'); }
    for (const d of rs.dates) { assert.ok(rs.sources[d.source], d.id); assert.ok(['公式', '目安', '要確認'].includes(d.kind), d.id); if (d.kind === '要確認') assert.equal(d.date, null, d.id); else assert.match(d.date, /^\d{4}-\d{2}-\d{2}$/); }
    for (const f of rs.flow) f.sources.forEach((k) => assert.ok(rs.sources[k], f.id + ' ' + k));
  }
  assert.equal(SN.rules.get(2031), null); assert.equal(SN.rules.missing(2031).level, '要確認');
});
