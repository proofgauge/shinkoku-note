/* 1つのファイル（vault）に、人ごと・年ごとの記録を全部まとめる */
(function (G) {
  'use strict';
  const SN = G.SN = G.SN || {};
  const U = () => SN.util;
  const SCHEMA = 1;
  const CATS = ['treat', 'drug', 'care', 'other'];
  const CAT_LABEL = { treat: '診療・治療', drug: '医薬品購入', care: '介護保険サービス', other: 'その他の医療費' };
  const MODES = ['train', 'bus', 'taxi', 'other'];
  const MODE_LABEL = { train: '電車', bus: 'バス', taxi: 'タクシー', other: 'その他の公共交通機関' };
  function newVault() {
    return { app: 'shinkoku-note', schemaVersion: SCHEMA, id: U().uid('v'), people: [], filings: {}, payees: [], settings: { year: null, filer: null, mode: null, warnedShared: false } };
  }
  function blankFiling() {
    return { profile: { pension: false, salary: false, business: false, medical: true, housing: false, hasMyna: null, device: null, submit: null }, sogo: null, medical: [], transport: [], pension: [], socialIns: [], documents: [], result: { method: null, filedOn: null, refund: null, memo: '' }, memo: '' };
  }
  function checkStr(s, what) { const r = SN.guard.checkText(s); if (!r.ok) throw new Error((what ? what + ': ' : '') + r.reason); return s == null ? '' : String(s); }
  function addPerson(v, p) {
    const person = { id: U().uid('p'), label: checkStr(p.label || p.name || '本人', '呼び名').slice(0, 20), name: checkStr(p.name || '', '氏名').slice(0, 30), relation: p.relation || 'self', birthYear: p.birthYear ? +p.birthYear : null };
    v.people.push(person); return person;
  }
  function person(v, id) { return v.people.find((p) => p.id === id) || null; }
  // 年×申告する人 の記録を返す（なければ作る。前の年があれば、毎年おなじ物は引き継ぐ）
  function filing(v, year, filerId, create) {
    const y = String(year);
    if (v.filings[y] && v.filings[y][filerId]) return v.filings[y][filerId];
    if (!create) return null;
    v.filings[y] = v.filings[y] || {};
    const f = blankFiling();
    const prev = v.filings[String(year - 1)] && v.filings[String(year - 1)][filerId];
    if (prev) carryOver(prev, f);
    v.filings[y][filerId] = f; return f;
  }
  // 去年 → 今年: 状況（年金・給与など）、書類の種類・発行元・置き場所を引き継ぐ。金額や受け取り状況は引き継がない
  function carryOver(prev, f) {
    f.profile = Object.assign({}, prev.profile);
    f.documents = prev.documents.map((d) => ({ id: U().uid('d'), kind: d.kind, owner: d.owner, issuer: d.issuer, form: d.form, location: d.location, received: null, note: '', fromLastYear: true }));
    f.pension = prev.pension.map((p) => ({ id: U().uid('n'), issuer: p.issuer, paid: null, withheld: null, socIns: null, docId: null, note: '', fromLastYear: true }));
    f.socialIns = prev.socialIns.map((s) => ({ id: U().uid('s'), kind: s.kind, how: s.how, amount: null, note: '', fromLastYear: true }));
    f.lastYear = { result: Object.assign({}, prev.result), memo: prev.memo || '', medicalTotal: prev.medical.reduce((a, m) => a + (m.paid || 0) - Math.min(m.reimbursed || 0, m.paid || 0), 0) + prev.transport.reduce((a, t) => a + fareTotal(t), 0) };
  }
  function fareTotal(t) { return (t.fare || 0) * (t.roundTrip ? 2 : 1) * (t.times || 1); }
  function normCats(c) { const out = {}; if (Array.isArray(c)) c.forEach((k) => { if (CATS.includes(k)) out[k] = true; }); else if (c && typeof c === 'object') CATS.forEach((k) => { if (c[k]) out[k] = true; }); else if (typeof c === 'string' && CATS.includes(c)) out[c] = true; return out; }
  function rememberPayee(v, name) { if (!name) return; v.payees = [name].concat((v.payees || []).filter((x) => x !== name)).slice(0, 200); }
  // 医療費の1件。year は申告する年（支払った日がその年か確かめる）
  function medicalRecord(v, year, r) {
    const paid = U().parseYen(r.paid); if (paid == null || paid === 0) throw new Error('支払った金額を数字で入れてください');
    const reimbursed = r.reimbursed == null || r.reimbursed === '' ? 0 : U().parseYen(r.reimbursed);
    if (reimbursed == null) throw new Error('補填される金額は数字で入れてください');
    const date = r.date ? U().parseDate(r.date, year) : null;
    if (r.date && !date) throw new Error('日付が読めません: ' + r.date);
    if (date && +date.slice(0, 4) !== +year) throw new Error('支払った日（' + date + '）が' + year + '年ではありません。医療費控除は実際に支払った年の分です');
    if (!r.patient || !person(v, r.patient)) throw new Error('医療を受けた人を選んでください');
    const cats = normCats(r.cats); if (!Object.keys(cats).length) cats[SN.importer ? (SN.importer.guessCategory(r.payee) || 'treat') : 'treat'] = true;
    return { id: r.id || U().uid('m'), patient: r.patient, payee: checkStr(String(r.payee || '').trim(), '病院・薬局などの名称'), cats, paid, reimbursed, date, docId: r.docId || null, note: checkStr(r.note || '', 'メモ'), catGuessed: !!r.catGuessed };
  }
  function transportRecord(v, year, r) {
    const fare = U().parseYen(r.fare); if (!fare) throw new Error('運賃（片道）を数字で入れてください');
    const date = r.date ? U().parseDate(r.date, year) : null;
    if (r.date && !date) throw new Error('日付が読めません: ' + r.date);
    if (date && +date.slice(0, 4) !== +year) throw new Error('通院した日（' + date + '）が' + year + '年ではありません');
    if (!r.patient || !person(v, r.patient)) throw new Error('通院した人を選んでください');
    const mode = MODES.includes(r.mode) ? r.mode : 'other';
    return { id: r.id || U().uid('t'), patient: r.patient, date, facility: checkStr(r.facility || '', '病院名'), carrier: checkStr(r.carrier || MODE_LABEL[mode], '交通機関'), mode, fare, roundTrip: r.roundTrip !== false, times: Math.max(1, parseInt(r.times, 10) || 1), taxiNecessary: !!r.taxiNecessary, note: checkStr(r.note || '', 'メモ') };
  }
  function addMedical(v, year, filerId, r) { const f = filing(v, year, filerId, true); const m = medicalRecord(v, year, r); f.medical.push(m); rememberPayee(v, m.payee); return m; }
  function addTransport(v, year, filerId, r) { const f = filing(v, year, filerId, true); const t = transportRecord(v, year, r); f.transport.push(t); return t; }
  function remove(list, id) { const i = list.findIndex((x) => x.id === id); if (i >= 0) list.splice(i, 1); return i >= 0; }
  function pensionRecord(r) {
    const n = (x, w) => { if (x == null || x === '') return null; const y = U().parseYen(x); if (y == null) throw new Error(w + 'は数字で入れてください'); return y; };
    return { id: r.id || U().uid('n'), issuer: checkStr(r.issuer || '日本年金機構', '支払者'), paid: n(r.paid, '支払金額'), withheld: n(r.withheld, '源泉徴収税額'), socIns: n(r.socIns, '社会保険料の金額'), docId: r.docId || null, note: checkStr(r.note || '', 'メモ') };
  }
  const SOCINS = { kaigo: '介護保険料', koki: '後期高齢者医療保険料', kokuho: '国民健康保険料（税）', kokunen: '国民年金保険料', other: 'その他の社会保険料' };
  function socInsRecord(r) { const a = U().parseYen(r.amount); if (a == null) throw new Error('金額を数字で入れてください'); return { id: r.id || U().uid('s'), kind: SOCINS[r.kind] ? r.kind : 'other', how: r.how === 'pension' ? 'pension' : 'direct', amount: a, note: checkStr(r.note || '', 'メモ') }; }
  function docRecord(r) { return { id: r.id || U().uid('d'), kind: checkStr(r.kind || 'その他', '書類の種類'), owner: r.owner || null, issuer: checkStr(r.issuer || '', '発行元'), form: ['paper', 'pdf', 'photo', 'none'].includes(r.form) ? r.form : 'paper', location: checkStr(r.location || '', '置き場所'), received: r.received ? U().parseDate(r.received) : null, note: checkStr(r.note || '', 'メモ') }; }
  // 読み込んだ JSON を確かめる（形と、番号が混ざっていないか）
  function validate(v) {
    const errs = [];
    if (!v || v.app !== 'shinkoku-note') errs.push('申告ノートのファイルではありません');
    else {
      if (typeof v.schemaVersion !== 'number' || v.schemaVersion > SCHEMA) errs.push('新しい版で作られたファイルです（schemaVersion ' + v.schemaVersion + '）');
      if (!Array.isArray(v.people)) errs.push('people がありません');
      if (!v.filings || typeof v.filings !== 'object') errs.push('filings がありません');
      for (const g of SN.guard.scan(v)) errs.push('保存できない内容: ' + g.path + ' — ' + g.reason);
    }
    return errs;
  }
  function load(json) {
    const v = typeof json === 'string' ? JSON.parse(json) : json;
    const errs = validate(v); if (errs.length) { const e = new Error(errs.slice(0, 5).join('\n')); e.errors = errs; throw e; }
    v.payees = v.payees || []; v.settings = Object.assign({ year: null, filer: null, mode: null, warnedShared: false }, v.settings || {});
    for (const y of Object.keys(v.filings)) for (const k of Object.keys(v.filings[y])) v.filings[y][k] = Object.assign(blankFiling(), v.filings[y][k]);
    return v;
  }
  function payeeList(v) { return (v.payees || []).slice(); }
  SN.model = { SCHEMA, CATS, CAT_LABEL, MODES, MODE_LABEL, SOCINS, newVault, blankFiling, addPerson, person, filing, carryOver, fareTotal, normCats, medicalRecord, transportRecord, addMedical, addTransport, remove, pensionRecord, socInsRecord, docRecord, validate, load, payeeList, rememberPayee, checkStr };
})(typeof globalThis !== 'undefined' ? globalThis : this);
