/* 画面（ブラウザ用）。データはこのパソコンのブラウザ（localStorage）と、保存した JSON ファイルにだけ残る */
(function (G) {
  'use strict';
  const SN = G.SN; const U = SN.util, M = SN.model; const E = U.esc;
  const KEY = 'shinkoku-note.v1';
  let V = null, Y = null, P = null, TAB = 'home'; let preview = null; let guideKind = 'pensioner';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600); }
  function defaultYear() { const d = new Date(); return d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; }
  // ---- 保存
  let saveT = null;
  function save() { clearTimeout(saveT); saveT = setTimeout(saveNow, 150); }
  function saveNow() { if (!V) return; try { localStorage.setItem(KEY, JSON.stringify(V)); $('#savestate').textContent = 'このパソコンに自動保存しました ' + new Date().toLocaleTimeString('ja-JP'); } catch (e) { $('#savestate').textContent = '自動保存できません（ファイルに保存してください）'; } }
  function loadLocal() { try { const s = localStorage.getItem(KEY); return s ? M.load(s) : null; } catch (e) { return null; } }
  function dl(name, data, mime) { const b = new Blob([data], { type: mime }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
  const F = (create) => (V && P ? M.filing(V, Y, P, create) : null);
  const nameOf = (id) => { const p = M.person(V, id); return p ? (p.name || p.label) : ''; };
  const short = (id) => { const p = M.person(V, id); return p ? p.label : ''; };
  function srcLinks(list) { list = (list || []).filter(Boolean); return list.length ? '<div class="src">出典: ' + list.map((s) => '<a href="' + E(s.url) + '" target="_blank" rel="noopener noreferrer">' + E(s.title) + '</a>' + (s.asOf ? '（' + E(s.asOf) + '）' : '')).join(' ／ ') + '</div>' : ''; }
  function ruleBox(id) { const r = SN.rules.rule(Y, id); if (!r) return ''; return '<div class="muted">［' + E(r.id) + '］' + E(r.text) + (r.status !== 'verified' ? ' <span class="yo">要確認</span> ' + E(r.unsure || '') : '') + srcLinks(r.sources.map((k) => SN.rules.source(Y, k))) + '</div>'; }
  function lvl(l) { return l === '要確認' ? '<span class="badge b-warn">要確認</span>' : l === '目安' ? '<span class="badge b-warn">目安</span>' : l === '確定' || l === '公式' ? '<span class="badge b-ok">' + l + '</span>' : '<span class="badge b-mut">' + E(l) + '</span>'; }
  function peopleOptions(sel) { return V.people.map((p) => '<option value="' + E(p.id) + '"' + (p.id === sel ? ' selected' : '') + '>' + E(p.label + (p.name && p.name !== p.label ? '（' + p.name + '）' : '')) + '</option>').join(''); }
  function yearsList() { const ys = new Set(Object.keys(V.filings).map(Number)); ys.add(defaultYear()); SN.rules.years().forEach((y) => ys.add(y)); ys.add(Math.max.apply(null, Array.from(ys)) + 1); return Array.from(ys).sort((a, b) => b - a); }
  // ---- 上の「だれの・何年分」
  function renderWho() {
    const w = $('#who'); if (!V || !V.people.length) { w.innerHTML = ''; return; }
    w.innerHTML = '<label class="row" style="margin:0"><span>申告する人</span><select id="sel-filer">' + peopleOptions(P) + '</select></label><label class="row" style="margin:0"><span>年</span><select id="sel-year">' + yearsList().map((y) => '<option value="' + y + '"' + (y === Y ? ' selected' : '') + '>' + U.wareki(y) + '分（' + y + '）</option>').join('') + '</select></label>';
    const rs = SN.rules.get(Y); $('#ruleinfo').textContent = rs ? rs.label + '（確認日 ' + rs.verifiedOn + '）' : U.wareki(Y) + '分は未収録';
  }
  function setTab(t) { TAB = t; $$('#tabs button').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === t ? 'page' : 'false')); render(); window.scrollTo(0, 0); }
  function render() {
    renderWho(); const m = $('#main');
    if (!V || !V.people.length) { $('#tabs').style.display = 'none'; m.innerHTML = welcome(); return; }
    $('#tabs').style.display = '';
    const fn = SN.app.parts[TAB] || home;
    m.innerHTML = fn();
    if (SN.app.after) SN.app.after();
  }
  // ---- はじめての画面
  function welcome() {
    return '<div class="card big hi"><h2>はじめに</h2><p>このノートは、確定申告の準備（医療費の集計・書類の置き場所・届く時期・手順）を1つのファイルにまとめ、<b>来年はそのまま引き継げる</b>ようにする道具です。</p>' +
      '<p class="warn">共用のパソコン（図書館・職場など）では使わないでください。入力した内容はこのパソコンのブラウザに保存されます。</p>' +
      '<p class="okmsg">このノートは <b>マイナンバー・暗証番号・口座番号・カード番号・保険の番号</b> を入れる場所がありません。書こうとしても保存しません。番号は国の画面（作成コーナー・e-Tax・マイナポータル）にだけ入力してください。</p>' +
      '<h3>申告する人</h3><div class="grid"><label><span class="l">呼び名（例: 母、わたし）</span><input id="w-label" value="わたし"></label><label><span class="l">氏名（任意・医療費集計フォームの「医療を受けた人」に使います）</span><input id="w-name" placeholder="例: 国税 花子"></label></div>' +
      '<h3>あてはまる物</h3><div class="row"><label><input type="checkbox" id="w-pension" checked>年金を受け取っている</label><label><input type="checkbox" id="w-salary">給与を受け取っている（年末調整あり）</label><label><input type="checkbox" id="w-medical" checked>医療費が多かった</label></div>' +
      '<p class="row"><button class="btn" data-act="start">この内容で始める</button><button class="btn sec" data-act="open">保存したファイルを開く</button><button class="btn sec" data-act="demo">練習用の家族（架空）で見てみる</button></p></div>';
  }
  // ---- はじめに（毎年の入口）
  function home() {
    const f = F(false); const prevYearF = M.filing(V, Y - 1, P, false); const rs = SN.rules.get(Y);
    let h = '<h2>' + E(nameOf(P)) + 'さんの ' + U.wareki(Y) + '分（' + Y + '年分）</h2>';
    if (!rs) h += '<p class="warn">' + E(SN.rules.missing(Y).text) + '</p>';
    if (!f) {
      h += '<div class="card hi big"><p>' + U.wareki(Y) + '分の記録はまだありません。</p>' + (prevYearF ? '<p>去年（' + (Y - 1) + '年分）の記録があります。<b>書類の種類と置き場所・年金の支払者・あてはまる物</b>を引き継いで始めます（金額は引き継ぎません）。</p><button class="btn" data-act="newyear">' + U.wareki(Y) + '分を始める（去年から引き継ぐ）</button>' : '<button class="btn" data-act="newyear">' + U.wareki(Y) + '分を始める</button>') + '</div>';
      return h;
    }
    if (f.lastYear) h += '<div class="card"><h3>去年の結果</h3><p>' + (f.lastYear.result.filedOn ? E(f.lastYear.result.filedOn) + ' に ' + E(f.lastYear.result.method || '') + ' で提出。' : '提出の記録なし。') + (f.lastYear.result.refund != null ? ' 戻った（戻る）金額: <b>' + U.yen(f.lastYear.result.refund) + '</b>。' : '') + ' 去年の医療費の合計（補填を引いた額）: ' + U.yen(f.lastYear.medicalTotal) + '</p>' + (f.lastYear.result.memo ? '<p class="muted">メモ: ' + E(f.lastYear.result.memo) + '</p>' : '') + '</div>';
    const t = SN.medical.totals(V, Y, P);
    const ck = SN.checklist.items(V, Y, P).items; const next = ck.filter((i) => ['now', 'late', 'future', 'unknown'].includes(i.status)).slice(0, 4);
    const docsMissing = f.documents.filter((d) => !d.received).length;
    h += '<div class="card big"><h3>いまの状況</h3><ul class="steps"><li>医療費: ' + (f.medical.length + f.transport.length) + '件、合計 <b>' + U.yen(t.net) + '</b>（補填を引いた額）' + (t.excludedCount ? ' <span class="badge b-warn">タクシー ' + t.excludedCount + '件は対象外にしています</span>' : '') + '</li><li>書類: ' + f.documents.length + '種類のうち、まだ受け取っていない物 <b>' + docsMissing + '</b>種類</li><li>年金の源泉徴収票: ' + (f.pension.some((x) => x.paid != null) ? '入力済み' : (f.profile.pension ? '<span class="badge b-warn">まだ</span>' : '—')) + '</li></ul>' +
      '<div class="row"><button class="btn" data-tab-go="medical">医療費を入れる</button><button class="btn sec" data-tab-go="docs">書類の置き場所</button><button class="btn sec" data-tab-go="guides">手順書を印刷</button></div></div>';
    h += '<div class="card"><h3>このあと</h3><ul class="steps">' + next.map((i) => '<li>' + (i.date ? '<b>' + E(i.date) + (i.dateEnd ? '〜' + E(i.dateEnd) : '') + '</b> ' : '') + lvl(i.kind) + ' ' + E(i.title) + ' <span class="muted">（' + E(SN.checklist.STATUS[i.status]) + '）</span></li>').join('') + '</ul><button class="btn sec small" data-tab-go="schedule">すべて見る・カレンダーに入れる</button></div>';
    if (f.memo) h += '<div class="card"><b>メモ</b>: ' + E(f.memo) + '</div>';
    h += '<div class="card"><h3>このノートのきまり</h3><ul class="steps"><li>国税庁などが公表している決まりを、入力した内容に当てはめるだけです。個別の相談には答えません。決まりにはすべて出典を付けています。</li><li>はっきりしない所は「<span class="yo">要確認</span>」と出して、確かめる先を示します。推測はしません。</li><li>申告書そのものは作りません。国税庁の「確定申告書等作成コーナー」で作ります。</li></ul></div>';
    return h;
  }
  // ---- 医療費
  function catBoxes(prefix, cats) { return '<div class="cats">' + M.CATS.map((c) => '<label><input type="checkbox" name="' + prefix + '-cat" value="' + c + '"' + (cats && cats[c] ? ' checked' : '') + '>' + M.CAT_LABEL[c] + '</label>').join('') + '</div>'; }
  function medical() {
    const f = F(true); const t = SN.medical.totals(V, Y, P);
    const ded = SN.medical.deduction(Y, t.net, f.sogo);
    let h = '<h2>医療費（' + U.wareki(Y) + '分）</h2>';
    h += '<div class="card hi"><div class="row"><span>医療費の合計（補填を引いた額）</span><span class="total" id="med-total">' + U.yen(t.net) + '</span></div><p class="muted">支払った額 ' + U.yen(t.paid) + ' − 補填される額 ' + U.yen(t.reimbursed) + '。人ごと: ' + Object.entries(t.byPatient).map(([k, v]) => E(k) + ' ' + U.yen(v)).join('、') + '</p>' +
      '<label><span class="l">総所得金額等（分かれば。年金だけの人は「年金の収入 − 公的年金等控除」）</span><input class="short" id="sogo" inputmode="numeric" value="' + (f.sogo == null ? '' : f.sogo) + '"></label>' +
      '<p>' + lvl(ded.level) + ' ' + E(ded.text) + '</p>' + srcLinks(ded.sources) + '<p class="muted">医療費控除で戻る税金の額は、税率などで変わるのでこのノートでは計算しません。作成コーナーで確かめてください。</p>' +
      '<div class="row"><button class="btn" data-act="xlsx">国税庁の医療費集計フォーム（Excel）を書き出す</button></div><div id="xlsx-msg"></div>' + ruleBox('F-001') + '</div>';
    // 1件ずつ入れる
    const last = f.medical[f.medical.length - 1] || {};
    h += '<div class="card"><h3>1件ずつ入れる</h3><div class="grid"><label><span class="l">医療を受けた人</span><select id="m-patient">' + peopleOptions(last.patient || P) + '</select></label>' +
      '<label><span class="l">病院・薬局などの名前</span><input id="m-payee" list="payees" data-guard autocomplete="off" placeholder="例: ○○内科"></label><datalist id="payees">' + M.payeeList(V).map((x) => '<option value="' + E(x) + '">').join('') + '</datalist>' +
      '<label><span class="l">支払った金額（円）</span><input id="m-paid" inputmode="numeric" placeholder="例: 1230"></label>' +
      '<label><span class="l">支払った日（任意。例: 3/5）</span><input id="m-date" placeholder="例: 3/5 や 2026/3/5" value="' + E(last.date ? '' : '') + '"></label></div>' +
      '<div><span class="l">区分（名前から自動で選びます。違えば直してください）</span>' + catBoxes('m', { treat: true }) + '</div>' +
      '<details><summary>保険などで戻る金額がある</summary><label><span class="l">補填される金額（円）</span><input id="m-reimb" class="short" inputmode="numeric"></label>' + ruleBox('M-002') + '</details>' +
      '<label><span class="l">メモ（任意）</span><input id="m-note" data-guard></label><p><button class="btn" data-act="addmed">追加する</button></p><div id="m-msg"></div></div>';
    // 貼り付け
    h += '<div class="card"><h3>まとめて貼り付ける（入力の手間を省く）</h3><p class="muted">領収書を見ながら書いたメモや、表計算・家計簿アプリからコピーした表をそのまま貼り付けます。1行に「日付・名前・金額」があれば読み取ります。例:<br>3/5 さくら内科 1,230円<br>3/5 ひかり薬局 860（母）</p>' +
      '<textarea id="paste" data-guard placeholder="ここに貼り付け"></textarea><div class="row"><button class="btn" data-act="readpaste">読み取る</button><button class="btn sec" data-act="file">ファイルから（CSV・Excel・取り込み用JSON）</button><button class="btn sec" data-act="prevform">去年の医療費集計フォームを読み込む</button></div><div id="preview">' + previewHTML() + '</div></div>';
    // 交通費
    h += '<div class="card"><h3>通院の交通費</h3>' + ruleBox('M-004') + '<div class="grid"><label><span class="l">通院した人</span><select id="t-patient">' + peopleOptions(P) + '</select></label><label><span class="l">病院の名前</span><input id="t-fac" data-guard list="payees"></label>' +
      '<label><span class="l">乗り物</span><select id="t-mode">' + M.MODES.map((k) => '<option value="' + k + '">' + M.MODE_LABEL[k] + '</option>').join('') + '</select></label><label><span class="l">交通機関の名前（例: ○○バス）</span><input id="t-carrier" data-guard></label>' +
      '<label><span class="l">片道の運賃（円）</span><input id="t-fare" class="short" inputmode="numeric"></label><label><span class="l">回数</span><input id="t-times" class="short" inputmode="numeric" value="1"></label><label><span class="l">日付（任意）</span><input id="t-date" class="short"></label></div>' +
      '<div class="row"><label><input type="checkbox" id="t-round" checked>往復</label><label><input type="checkbox" id="t-taxi">（タクシーのとき）電車やバスが使えなかった</label></div><p class="muted">自家用車のガソリン代・駐車場代は対象外なので入れられません。</p><p><button class="btn" data-act="addtr">交通費を追加</button></p><div id="t-msg"></div>' +
      (f.transport.length ? '<div class="scroll"><table><tr><th>人</th><th>病院</th><th>交通機関</th><th>運賃</th><th>回数</th><th>合計</th><th></th></tr>' + f.transport.map((x) => '<tr><td>' + E(short(x.patient)) + '</td><td>' + E(x.facility) + '</td><td>' + E(x.carrier) + (x.mode === 'taxi' && !x.taxiNecessary ? ' <span class="badge b-warn">対象外</span>' : '') + '</td><td class="n">' + U.yen(x.fare) + (x.roundTrip ? '×往復' : '') + '</td><td class="n">' + x.times + '</td><td class="n">' + U.yen(M.fareTotal(x)) + '</td><td><button class="btn small ng" data-del-t="' + E(x.id) + '">消す</button></td></tr>').join('') + '</table></div>' : '') + '</div>';
    // 一覧
    const list = f.medical.slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    h += '<div class="card"><h3>入れた医療費（' + list.length + '件）</h3>' + (list.length ? '<div class="scroll"><table id="medlist"><tr><th>日付</th><th>人</th><th>病院・薬局など</th><th>区分</th><th>支払額</th><th>補填</th><th></th></tr>' + list.map((x) => '<tr><td>' + E(x.date || '—') + '</td><td>' + E(short(x.patient)) + '</td><td>' + E(x.payee) + (x.note ? '<div class="muted">' + E(x.note) + '</div>' : '') + '</td><td>' + M.CATS.filter((c) => x.cats[c]).map((c) => M.CAT_LABEL[c]).join('・') + (x.catGuessed ? ' <span class="badge b-mut">自動</span>' : '') + '</td><td class="n">' + U.yen(x.paid) + '</td><td class="n">' + (x.reimbursed ? U.yen(x.reimbursed) : '') + '</td><td><button class="btn small ng" data-del-m="' + E(x.id) + '">消す</button></td></tr>').join('') + '</table></div>' : '<p class="muted">まだありません。</p>') + '</div>';
    h += '<div class="card">' + ruleBox('M-008') + ruleBox('M-003') + ruleBox('M-005') + ruleBox('M-006') + ruleBox('M-007') + '</div>';
    return h;
  }
  function previewHTML() {
    if (!preview) return '';
    if (preview.error) return '<div class="err">' + E(preview.error) + '</div>';
    const all = preview.items.concat(preview.transport || [], preview.documents || []);
    const okN = all.filter((i) => i.ok).length;
    return '<h3>読み取った結果（' + okN + '件 取り込めます' + (all.length - okN ? '、' + (all.length - okN) + '件 取り込めません' : '') + '）</h3>' + (preview.version ? '<p class="muted">国税庁 医療費集計フォーム ' + E(preview.version) + '</p>' : '') +
      '<div class="scroll"><table id="pv"><tr><th></th><th>日付</th><th>人</th><th>名前</th><th>区分</th><th>金額</th><th>注意</th></tr>' + preview.items.map((i) => i.ok ? '<tr><td><span class="badge b-ok">OK</span></td><td>' + E(i.rec.date || '—') + '</td><td>' + E(short(i.rec.patient)) + '</td><td>' + E(i.rec.payee) + '</td><td>' + M.CATS.filter((c) => i.rec.cats[c]).map((c) => M.CAT_LABEL[c]).join('・') + '</td><td class="n">' + U.yen(i.rec.paid) + (i.rec.reimbursed ? '（補填 ' + U.yen(i.rec.reimbursed) + '）' : '') + '</td><td>' + E((i.warns || []).join(' ')) + '</td></tr>' : '<tr><td><span class="badge b-ng">×</span></td><td colspan="5">' + E(JSON.stringify(i.cand).slice(0, 80)) + '</td><td class="err">' + E(i.error) + '</td></tr>').join('') + '</table></div>' +
      ((preview.transport || []).length ? '<p>交通費 ' + preview.transport.filter((i) => i.ok).length + '件</p>' : '') + ((preview.documents || []).length ? '<p>書類 ' + preview.documents.filter((i) => i.ok).length + '件</p>' : '') +
      (okN ? '<div class="row"><button class="btn" data-act="commit">OKの ' + okN + '件を取り込む</button><button class="btn sec" data-act="cancelpv">やめる</button></div>' : '<button class="btn sec" data-act="cancelpv">閉じる</button>');
  }
  G.SNApp = { get V() { return V; }, get Y() { return Y; }, get P() { return P; }, render: () => render(), setTab: (t) => setTab(t) };
  SN.app = { E, $, $$, toast, save, saveNow, dl, F, nameOf, short, srcLinks, ruleBox, lvl, peopleOptions, render, setTab, defaultYear, loadLocal, KEY, state: () => ({ V, Y, P, TAB }), set: (o) => { if ('V' in o) V = o.V; if ('Y' in o) Y = o.Y; if ('P' in o) P = o.P; if ('preview' in o) preview = o.preview; if ('guideKind' in o) guideKind = o.guideKind; }, getPreview: () => preview, getGuideKind: () => guideKind, catBoxes, previewHTML };
  const parts = { home, medical, welcome };
  SN.app.parts = parts;
})(typeof globalThis !== 'undefined' ? globalThis : this);
