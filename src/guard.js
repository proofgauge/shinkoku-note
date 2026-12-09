/* 番号の遮断: マイナンバー・暗証番号・口座・カード・保険の番号は、このツールに入れない */
(function (G) {
  'use strict';
  const SN = G.SN = G.SN || {};
  const WORDS = [
    [/暗証|パスワード|ﾊﾟｽﾜｰﾄﾞ|password|passcode|\bPIN\b|ＰＩＮ/i, '暗証番号やパスワードは、このツールには書けません。国の画面（マイナポータル・e-Tax）にだけ入力してください。'],
    [/マイナンバー|個人番号/, '「マイナンバー」「個人番号」という言葉は書けません。番号は国の画面にだけ入力し、このツールには入れません。'],
    [/口座番号|カード番号|証券番号|被保険者番号|保険者番号|基礎年金番号|記号番号|記号・番号/, 'この種類の番号（口座・カード・保険・年金の番号）は、このツールには記録しません。']
  ];
  // 数字の並び（全角・空白・ハイフン区切りを含む）を取り出す
  function digitRuns(s) {
    // 日付（2026-01-05 や 2026/1/5）は番号ではないので先に除く
    const t = SN.util.toHalf(s).replace(/\d{4}[\-\/.年]\d{1,2}[\-\/.月]\d{1,2}日?/g, ' 日付 ');
    const runs = t.match(/\d(?:[\d\s\-.]*\d)?/g) || [];
    return runs.map((r) => r.replace(/[\s\-.]/g, ''));
  }
  function checkText(s) {
    if (s == null || s === '') return { ok: true };
    const str = String(s);
    for (const [re, msg] of WORDS) if (re.test(SN.util.toHalf(str)) || re.test(str)) return { ok: false, reason: msg };
    if (digitRuns(str).some((d) => d.length >= 12)) return { ok: false, reason: '12桁以上の数字は保存できません（マイナンバーやカード番号の可能性があるため）。' };
    if (/\d{7}/.test(SN.util.toHalf(str).replace(/[\s\-]/g, '')) && /口座|普通|当座/.test(str)) return { ok: false, reason: '口座番号のような数字は記録しません。' };
    return { ok: true };
  }
  // オブジェクトの文字列を全部しらべる（読み込んだファイルにも適用）
  function scan(obj, path, out) {
    out = out || []; path = path || '';
    if (typeof obj === 'string') { if (/^(id|docId|patient|owner|filer|filerId)$/.test(path.split('.').pop()) && /^[a-z][0-9a-z]{0,40}$/.test(obj)) return out; const r = checkText(obj); if (!r.ok) out.push({ path, reason: r.reason }); }
    else if (Array.isArray(obj)) obj.forEach((x, i) => scan(x, path + '[' + i + ']', out));
    else if (obj && typeof obj === 'object') for (const k of Object.keys(obj)) { if (/mynumber|pin|password|account|card|policy/i.test(k)) out.push({ path: path + '.' + k, reason: 'この項目名（' + k + '）はこのツールでは扱いません' }); scan(obj[k], path + '.' + k, out); }
    return out;
  }
  SN.guard = { checkText, scan };
})(typeof globalThis !== 'undefined' ? globalThis : this);
