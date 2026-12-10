/* おくやみノートの画面: はじめに（亡くなった方と日付）・質問（1画面に1問）・今日やること・やること一覧・窓口と持ち物・書類のそろえ方・近い締め切り・設定の差し替え
 * 変更はすべて A.mutate を通す（戻る・進む・自動保存）。入れた文字は M.checkStr で番号を伏せる。 */
(function (G) {
  'use strict';
  const SN = G.SN; if (SN.tool.id !== 'okuyami') return;
  const U = SN.util, M = SN.model, A = SN.app, OK = SN.okuyami; const E = U.esc;
  const $ = (s, r) => (r || document).querySelector(s); const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const today = () => U.todayISO();
  const RS = () => { const r = SN.rules.get(SN.rules.years().slice(-1)[0]); return (r && r.okuyami) || {}; };
  const S = () => A.state();
  const F = () => { const { V, Y, P } = S(); return V && P ? M.filing(V, Y, P, false) : null; };
  const O = () => { const f = F(); return (f && f.okuyami) || {}; };
  const detail = () => { const { V } = S(); return (V && V.settings.guideDetail) === 'long' ? 'long' : 'short'; };
  let qOpen = false, qi = 0; const open = new Set(); let showNa = false;
  const md = (d) => d ? OK.md(d, true) : '';
  const wd = (d) => d ? '（' + '日月火水木金土'[new Date(d + 'T00:00:00').getDay()] + '）' : '';
  function leftBadge(x) {
    if (x.done) return '<span class="badge b-ok">済み</span>';
    if (x.left == null) return x.b === 'soon' ? '<span class="badge b-warn">すぐ</span>' : '';
    if (x.left < 0) return x.ap === 'maybe' ? '<span class="badge b-mut">当てはまるなら、期限（' + E(md(x.date)) + '）を過ぎています</span>' : '<span class="badge b-ng">期限を ' + (-x.left) + ' 日過ぎています</span>';
    if (x.left === 0) return '<span class="badge b-ng">今日まで</span>';
    return '<span class="badge ' + (x.left <= 7 ? 'b-warn' : 'b-mut') + '">あと ' + x.left + ' 日</span>';
  }
  const offs = (p) => p.o.map((k) => (OK.OFFICES[k] || [k])[0]).join('・');
  const srcs = (keys) => { const l = (keys || []).map((k) => SN.rules.source(SN.rules.years().slice(-1)[0], k)).filter(Boolean); return l.length ? '<div class="src"><span class="badge b-mut">国の資料</span> ' + l.map((s) => '<a href="' + E(s.url) + '" target="_blank" rel="noopener noreferrer">' + E(s.title) + '</a>' + (s.via ? ' <small class="via">（' + E(s.via) + '）</small>' : '')).join(' ／ ') + '</div>' : ''; };

  // ---- 上の帯: 亡くなった方の名前と、制度の時点
  A.whoHTML = function () {
    const { V, P } = S(); const o = O();
    const sel = V.people.length > 1 ? '<label class="row" style="margin:0"><span>だれの手続き</span><select id="ok-who" aria-label="亡くなった方">' + A.peopleOptions(P) + '</select></label>' : '<span class="okwho">' + E(A.short(P)) + 'さんの手続き</span>';
    return sel + (o.death ? '<span class="muted okday"> 亡くなった日 ' + E(md(o.death)) + '</span>' : '');
  };
  A.ruleInfo = () => ' · ' + (RS().asOfLabel || '') + 'の制度';

  // ---- はじめに
  A.parts.welcome = function () {
    return '<h2>おくやみノート</h2><div class="card hi"><p class="big">' + E(SN.tool.intro) + '</p><p>入れた内容は、このパソコン（スマホ）の中と、保存したファイルにだけ残ります。外には送りません。</p></div>' +
      '<div class="card" id="ok-start"><h3>はじめに、3つだけ入れてください</h3>' +
      '<label><span class="l">亡くなった方の呼び名（例: 父、母、夫）</span><input id="ok-name" maxlength="20" autocomplete="off" placeholder="父"></label>' +
      '<label><span class="l">亡くなった日</span><input id="ok-death" type="date" max="' + today() + '"></label>' +
      '<label><span class="l">亡くなったことを知った日（同じ日なら空けたまま）</span><input id="ok-known" type="date" max="' + today() + '"></label>' +
      '<p id="ok-err" class="warn" role="alert"></p><p class="row"><button class="btn big" data-oa="start">はじめる</button></p></div>' +
      '<p class="row"><button class="btn sec" data-act="open">保存したファイルを開く</button><button class="btn sec" data-act="demo">練習用の家族（架空）で見てみる</button></p>' +
      '<p class="muted"><a href="#" data-oa="menseki">このノートについて（免責）</a></p>';
  };
  function start() {
    const name = ($('#ok-name').value || '').trim() || '亡くなった方'; const death = $('#ok-death').value; const known = $('#ok-known').value || '';
    const err = $('#ok-err');
    if (!death) { err.textContent = '亡くなった日を入れてください（カレンダーから選べます）'; $('#ok-death').focus(); return; }
    if (death > today()) { err.textContent = '亡くなった日が今日より後になっています'; return; }
    if (known && known < death) { err.textContent = '知った日が、亡くなった日より前になっています'; return; }
    const y = +death.slice(0, 4); const { V } = S();
    const make = (v) => { const p = M.addPerson(v, { label: name, relation: 'other' }); const f = M.filing(v, y, p.id, true); OK.ensure(f); Object.assign(f.okuyami, { death, known: known || null, started: true, answers: {}, qi: 0 }); v.settings.year = y; v.settings.filer = p.id; return p; };
    if (V && V.people.length) { let p; A.mutate('亡くなった方を足す', () => { p = make(V); }); A.set({ Y: y, P: p.id }); }
    else { const v = M.newVault(); M.useMask(v.settings.mask); const p = make(v); A.set({ V: v, Y: y, P: p.id }); A.saveNow(); }
    qOpen = true; qi = 0; A.setTab('home');
  }
  // ---- 質問（1画面に1問）
  const Q = OK.QUESTIONS;
  const answered = (a) => Q.filter((q) => a[q.k] != null).length;
  function qHTML() {
    const a = O().answers || {}; const q = Q[qi];
    let h = '<h2>質問 ' + (qi + 1) + ' / ' + Q.length + '</h2><div class="card hi okq"><h3>' + E(q.t) + '</h3>' + (q.help ? '<p class="muted">' + E(q.help) + '</p>' : '');
    if (q.multi) {
      const ex = a.ex || {};
      h += '<div class="okopts">' + q.opts.map(([v, t]) => '<label class="okopt"><input type="checkbox" name="okex" value="' + v + '"' + (ex[v] ? ' checked' : '') + '> ' + E(t) + '</label>').join('') + '</div><p class="row"><button class="btn big" data-oa="ansmulti">これで決める</button><button class="btn sec" data-oa="ans" data-v="unknown">わからない</button></p>';
    } else {
      h += '<div class="okopts">' + q.opts.map(([v, t]) => '<button class="btn okbig' + (a[q.k] === v ? ' on' : '') + '" data-oa="ans" data-v="' + v + '" aria-pressed="' + (a[q.k] === v) + '">' + E(t) + '</button>').join('') +
        '<button class="btn sec okbig' + (a[q.k] === 'unknown' ? ' on' : '') + '" data-oa="ans" data-v="unknown">わからない</button></div>';
    }
    h += '</div><p class="row"><button class="btn sec" data-oa="qprev"' + (qi === 0 ? ' disabled' : '') + '>← 前の質問</button><button class="btn sec" data-oa="qskip">あとで答える →</button><button class="btn sec" data-oa="qclose">質問を閉じる</button></p>' +
      '<p class="muted">わからない物は「わからない」で大丈夫です。その手続きは「当てはまるかも」として一覧に残ります。</p>';
    return h;
  }
  function answer(v) {
    const q = Q[qi];
    A.mutate('質問「' + q.t.slice(0, 14) + '…」の答え', () => { const f = OK.ensure(F()); const a = f.okuyami.answers = f.okuyami.answers || {}; if (q.multi) { if (v === 'unknown') a.ex = { unknown: true }; else { const ex = {}; $$('input[name=okex]:checked').forEach((el) => { ex[el.value] = true; }); a.ex = ex; } } else a[q.k] = v; f.okuyami.qi = qi + 1; });
    nextQ();
  }
  function nextQ() { qi++; if (qi >= Q.length) { qOpen = false; A.toast('質問は終わりです。今日やることを出しました'); } A.render(); G.scrollTo(0, 0); }

  // ---- 今日やること
  function card(x, small) {
    const p = x.p; const lst = p.custom ? 'okExtra' : 'okItem';
    return '<div class="card okitem st-' + x.status + (x.ap === 'maybe' ? ' maybe' : '') + '"' + A.rowAttrs(lst, x.id, p.t) + '><div class="okhead"><button class="okchk" data-oa="done" data-id="' + E(x.id) + '" aria-pressed="' + !!x.done + '" aria-label="' + E(p.t) + 'を済みにする">' + (x.done ? '✓' : '') + '</button><div class="okt"><b>' + E(p.t) + '</b> ' + leftBadge(x) +
      '<div class="muted">' + E(x.text || '') + (x.date ? wd(x.date) : '') + (p.custom ? '' : ' ／ ' + E(offs(p))) + (x.owner ? ' ／ 担当: ' + E(x.owner) : '') + (x.ap === 'maybe' ? ' ／ <span class="yo">当てはまるかも（質問が未回答）</span>' : '') + '</div></div>' +
      (small ? '' : A.opsBtn(lst, x.id)) + '</div>' + (small ? '<p class="row"><button class="btn small sec" data-oa="more" data-id="' + E(x.id) + '">くわしく</button></p>' : itemBody(x)) + '</div>';
  }
  function itemBody(x) {
    const p = x.p; const isOpen = open.has(x.id); const long = detail() === 'long';
    let h = '<p class="row"><button class="btn small sec" data-oa="toggle" data-id="' + E(x.id) + '" aria-expanded="' + isOpen + '">' + (isOpen ? 'とじる' : 'くわしく（持ち物・手順）') + '</button></p>';
    if (!isOpen) return h;
    h += '<div class="okbody">';
    if (p.why) h += '<p>' + E(p.why) + '</p>';
    if (p.who) h += '<p><b>誰が:</b> ' + E(p.who) + '</p>';
    if (p.off) h += '<p><b>使う書類:</b> ' + E(p.off) + '</p>';
    if (p.docs && p.docs.length) h += '<p><b>持ち物:</b></p><ul>' + p.docs.map((k) => '<li>' + E((OK.DOCS[k] || {}).t || k) + '</li>').join('') + '</ul>';
    if (p.l && p.l.length) h += '<p><b>手順:</b></p><ol>' + (long ? p.l : p.l.slice(0, 2)).map((s) => '<li>' + E(s) + '</li>').join('') + '</ol>' + (!long && p.l.length > 2 ? '<p class="muted">残りの手順は「詳しい版」で出ます（設定または手引きで切り替え）。</p>' : '');
    if (long && p.miss && p.miss.length) h += '<div class="tb-miss"><b>よくある間違い</b><ul>' + p.miss.map((s) => '<li>' + E(s) + '</li>').join('') + '</ul></div>';
    if (x.status === 'late' && p.late) h += '<p class="okmsg">期限を過ぎたとき: ' + E(p.late) + '</p>';
    else if (x.status === 'late') h += '<p class="okmsg">期限を過ぎていても、多くの手続きはまだできます。窓口に聞いてください。</p>';
    if (p.link === 'nenkin') h += '<p class="okmsg">年金の方の申告は「年金ノート」で準備できます。このノートで保存したファイルを、年金ノートでそのまま開けます。</p>';
    if (p.link === 'souzoku') h += '<p class="okmsg">相続税がかかるかの目安は相続ノートで（準備中）。</p>';
    h += '<label><span class="l">担当（する人）</span><input data-okf="owner" data-id="' + E(x.id) + '" value="' + E(x.owner) + '" maxlength="20" placeholder="例: 長女"></label>' +
      '<label><span class="l">メモ（電話した日・番号・聞いたこと）</span><textarea data-okf="memo" data-id="' + E(x.id) + '" rows="2" maxlength="400">' + E(x.memo) + '</textarea></label>';
    h += '<p class="row">' + (p.custom ? '<button class="btn small sec ng" data-oa="delx" data-id="' + E(x.id) + '">この用事を消す（ゴミ箱へ）</button>' : '<button class="btn small sec" data-oa="na" data-id="' + E(x.id) + '">' + (x.userNa ? '関係あるに戻す' : 'うちには関係ない') + '</button>') + '</p>';
    h += srcs(p.src) + '</div>';
    return h;
  }
  A.parts.home = function () {
    if (qOpen) return qHTML();
    const f = F(); const o = O(); const t = today();
    if (!o.death) return '<h2>今日やること</h2><div class="card"><p>亡くなった日が入っていません。「設定」で入れてください。</p><button class="btn" data-tab-go="settings">設定へ</button></div>';
    const days = OK.diffDays(o.death, t) + 1; const pr = OK.progress(f, t); const top = OK.today3(f, t, 3); const a = o.answers || {}; const n = answered(a);
    let h = '<h2>今日やること</h2><p class="okmeta">' + E(A.short(S().P)) + 'さんが亡くなって <b>' + days + ' 日目</b> ／ 済んだ手続き <b>' + pr.done + ' / ' + pr.total + '</b></p>';
    if (n < Q.length) h += '<div class="card hi"><h3>質問に答えると、関係する手続きだけになります（' + n + ' / ' + Q.length + '問）</h3><p>年金・健康保険・家や土地のことなど、はい・いいえで答えます。わからない物は「わからない」で大丈夫です。</p><button class="btn big" data-oa="qopen">質問に答える</button></div>';
    const early = OK.visible(OK.list(f, t)).filter((x) => !x.done && (x.b === 'soon' || x.b === 'd7'));
    if (days >= 8 && early.length) h += '<div class="card" id="ok-early"><h3>最初の数日の物は、もう済んでいますか？</h3><p>亡くなってから日がたっています。死亡診断書・葬儀・死亡届など「すぐ」「7日以内」の物（' + early.length + '件）が済んでいれば、まとめて済みにできます（あとで「戻る」で取り消せます）。</p><button class="btn sec" data-oa="earlydone">すぐ・7日以内の物は済んだ</button></div>';
    if (!top.length) h += '<div class="card okdone"><h3>出ている手続きは全部済みました</h3><p>おつかれさまでした。「やること一覧」で、関係ないにした物も見直せます。</p></div>';
    else h += '<p class="muted">期限の近い順に3つです。済んだら □ を押します。</p>' + top.map((x) => card(x, true)).join('');
    h += '<p class="row"><button class="btn" data-tab-go="okyaru">やること一覧（全部）</button><button class="btn sec" data-tab-go="okmado">窓口と持ち物</button></p>';
    const dl = OK.deadlines(t).filter((d) => d.left >= 0).slice(0, 2);
    if (dl.length) h += '<div class="card"><h3>近い締め切り（制度）</h3><ul>' + dl.map((d) => '<li><b>' + E(md(d.date)) + '</b> ' + E(d.t) + '</li>').join('') + '</ul><button class="btn small sec" data-tab-go="ok2027">くわしく</button></div>';
    h += '<div class="card"><h3>ほかのノート</h3><ul><li>亡くなった方の所得税の申告（準確定申告）の準備は「年金ノート」でできます。保存したファイルをそのまま開けます。</li><li>相続税がかかるかの目安は相続ノートで（準備中）。</li></ul></div>';
    h += '<p class="muted okfoot">' + E((RS().asOfLabel || '') + 'の制度で作っています。') + ' <a href="#" data-oa="menseki">このノートについて（免責）</a></p>';
    return h;
  };
  // ---- やること一覧
  A.parts.okyaru = function () {
    const f = F(); const t = today(); const all = OK.list(f, t); const l = showNa ? all : OK.visible(all); const hidden = all.length - OK.visible(all).length;
    let h = '<h2>やること一覧</h2><p class="muted">期限ごとに並べています。右クリック・長押し・「操作 ▾」でも、済み・担当・関係ないを付けられます。</p>' + SN.app5.modeBarHTML();
    h += '<p class="row noprint"><button class="btn small sec" data-oa="qopen">質問に答え直す</button><button class="btn small sec" data-oa="shownna" aria-pressed="' + showNa + '">' + (showNa ? '関係ない物を隠す' : '関係ない物も出す（' + hidden + '件）') + '</button><button class="btn small sec" data-oa="print">印刷</button></p>';
    for (const [b, title, desc] of OK.BUCKETS) {
      const items = l.filter((x) => x.b === b); if (!items.length) continue;
      h += '<section class="okbucket"><h3>' + E(title) + ' <small class="muted">' + items.filter((x) => x.done).length + ' / ' + items.length + ' 済み</small></h3>' + (desc ? '<p class="muted">' + E(desc) + '</p>' : '') + items.map((x) => (x.na ? '<div class="okna">' : '') + card(x) + (x.na ? '</div>' : '')).join('') + '</section>';
    }
    h += '<div class="card noprint" id="ok-add"><h3>一覧に無い用事を自分で足す</h3><label><span class="l">用事（例: 菩提寺に連絡する）</span><input id="okx-title" maxlength="60"></label><label><span class="l">いつごろ</span><select id="okx-b">' + OK.BUCKETS.map(([b, tt]) => '<option value="' + b + '"' + (b === 'm1' ? ' selected' : '') + '>' + E(tt) + '</option>').join('') + '</select></label><button class="btn" data-oa="addx">足す</button></div>';
    return h;
  };
  // ---- 窓口と持ち物
  A.parts.okmado = function () {
    const f = F(); const offs2 = OK.byOffice(f, today());
    let h = '<h2>窓口と持ち物</h2><p class="muted">同じ窓口の用事は、まとめて1回で済ませると楽です。印刷して持って行けます。</p><p class="row noprint"><button class="btn sec" data-oa="print">印刷</button></p>';
    for (const o of offs2) h += '<div class="card okoff"><h3>' + E(o.name) + ' <small class="muted">残り ' + o.left + ' 件</small></h3>' + (o.help ? '<p class="muted">' + E(o.help) + '</p>' : '') + '<p><b>する用事</b></p><ul>' + o.items.map((x) => '<li class="' + (x.done ? 'done' : '') + '">' + (x.done ? '✓ ' : '□ ') + E(x.p.t) + (x.date ? ' <small>（' + E(md(x.date)) + 'まで）</small>' : '') + '</li>').join('') + '</ul>' + (o.docs.length ? '<p><b>持ち物</b></p><ul>' + o.docs.map((k) => '<li>□ ' + E((OK.DOCS[k] || {}).t || k) + '</li>').join('') + '<li>□ 行く人の本人確認書類（運転免許証など）</li></ul>' : '') + '</div>';
    if (!offs2.length) h += '<div class="card"><p>窓口に行く用事はありません。</p></div>';
    return h;
  };
  // ---- 書類のそろえ方
  A.parts.okshorui = function () {
    const f = F(); const l = OK.docUse(f, today());
    let h = '<h2>書類のそろえ方</h2><p class="muted">使う手続きの数が、要る数の目安です。取った数を記録できます。</p>';
    for (const x of l) {
      const need = x.use.filter((u) => !u.done).length;
      h += '<div class="card okdoc"><h3>' + E(x.d.t) + '</h3>' + (x.d.where ? '<p><b>取る所:</b> ' + E(x.d.where) + '</p>' : '') + (x.d.how ? '<p>' + E(x.d.how) + '</p>' : '') +
        '<p><b>使う手続き（' + x.use.length + '）:</b> ' + x.use.map((u) => E(u.p.t)).join('、') + '</p>' +
        '<div class="row okcount"><span>取った数: <b>' + x.got + '</b> 通</span><button class="btn small sec" data-oa="doc" data-k="' + x.k + '" data-d="-1" aria-label="' + E(x.d.t) + 'を1つ減らす"' + (x.got ? '' : ' disabled') + '>−</button><button class="btn small" data-oa="doc" data-k="' + x.k + '" data-d="1" aria-label="' + E(x.d.t) + 'を1つ増やす">＋</button>' + (need && x.got < need && x.k !== 'kyougi' ? ' <small class="muted">まだ済んでいない手続き ' + need + ' 件</small>' : '') + '</div>' + srcs(x.d.src) + '</div>';
    }
    return h;
  };
  // ---- 近い締め切り
  A.parts.ok2027 = function () {
    const l = OK.deadlines(today());
    let h = '<h2>近い締め切り（2027年〜2028年）</h2><p class="muted">' + E(RS().asOfLabel || '') + 'に決まっている、制度の締め切りと変わることです。</p>';
    for (const d of l) h += '<div class="card okdl' + (d.left < 0 ? ' past' : '') + '"><h3><span class="okdate">' + E(md(d.date)) + wd(d.date) + '</span> ' + E(d.t) + ' ' + (d.left == null ? '' : d.left < 0 ? '<span class="badge b-mut">過ぎました</span>' : '<span class="badge b-warn">あと ' + d.left + ' 日</span>') + '</h3><p>' + E(d.s) + '</p>' + (d.tool === 'souzoku' ? '<p class="okmsg">相続税・売るときの税金の目安は相続ノートで（準備中）。</p>' : '') + srcs(d.src) + '</div>';
    h += '<p><a href="#" data-oa="henko">前年からの変更点（手引き）</a></p>';
    return h;
  };
  // ---- 設定: 家族（医療費）・提出済みの鍵の札を外し、亡くなった方の札を足す
  const s0 = A.parts.settings;
  A.parts.settings = function () {
    const h = s0(); const i = h.indexOf('<div class="card'); const head = i < 0 ? h : h.slice(0, i); const rest = i < 0 ? '' : h.slice(i);
    const cards = rest.split(/(?=<div class="card)/).filter((c) => !/<h3>(家族|提出済みにして鍵をかける|使う人)/.test(c));
    const o = O();
    const me = '<div class="card" id="ok-person"><h3>亡くなった方</h3><label><span class="l">呼び名</span><input data-okp="label" maxlength="20" value="' + E(A.short(S().P)) + '"></label>' +
      '<label><span class="l">亡くなった日</span><input type="date" data-okd="death" value="' + E(o.death || '') + '" max="' + today() + '"></label>' +
      '<label><span class="l">亡くなったことを知った日（同じ日なら空ける）</span><input type="date" data-okd="known" value="' + E(o.known || '') + '" max="' + today() + '"></label>' +
      '<p class="row"><button class="btn sec" data-oa="qopen">質問に答え直す</button><button class="btn sec" data-oa="addperson">別の方の手続きも始める</button></p></div>';
    return head + me + cards.join('');
  };
  // ---- 右クリック・長押しのメニュー
  A.rowMenu = {
    okItem: (id) => { const x = OK.list(F(), today()).find((y) => y.id === id) || {}; return ['<button role="menuitem" data-m-row="done">' + (x.done ? '済みを外す' : '済みにする') + '</button>', '<button role="menuitem" data-m-row="owner">担当を決める…</button>', '<button role="menuitem" data-m-row="na">' + (x.userNa ? '関係あるに戻す' : 'うちには関係ない') + '</button>']; },
    okExtra: () => ['<button role="menuitem" data-m-row="done">済みにする・外す</button>', '<button role="menuitem" data-m-row="owner">担当を決める…</button>', '<button role="menuitem" data-m-row="delete">削除する（ゴミ箱へ・戻せます）</button>']
  };
  const rowAct = (list) => async (kind, id, it) => {
    const nm = list === 'okExtra' ? it.title : (OK.proc(id) || {}).t;
    if (kind === 'done') return toggleDone(id);
    if (kind === 'na') return toggleNa(id);
    if (kind === 'delete') { const { V, Y, P } = S(); A.mutate('「' + nm + '」の削除', () => M.softDelete(V, Y, P, 'okExtra', id)); A.render(); A.toast('消しました（「戻る」か設定のゴミ箱で戻せます）', 4500); return; }
    if (kind === 'owner') { const r = await A.ask('担当を決める', '<p>' + E(nm) + '</p><label><span class="l">する人</span><input name="owner" maxlength="20" value="' + E(it.owner || '') + '"></label>', [{ label: 'これにする', value: 'ok' }, { label: 'やめる', value: '', sec: true }]); if (!r) return; setField(list, id, 'owner', r.form.owner || ''); A.render(); }
  };
  A.rowActs = { okItem: rowAct('okItem'), okExtra: rowAct('okExtra') };
  function findIn(f, id) { return (f.okItem || []).find((x) => x.id === id) || (f.okExtra || []).find((x) => x.id === id); }
  function nameOfItem(id) { const f = F(); const x = (f.okExtra || []).find((y) => y.id === id); return x ? x.title : (OK.proc(id) || {}).t || ''; }
  function toggleDone(id) { let on; A.mutate('「' + nameOfItem(id) + '」の済み', () => { const f = OK.ensure(F()); const x = findIn(f, id); x.done = x.done ? null : today(); on = !!x.done; }); A.render(); A.toast(on ? '済みにしました（「戻る」で取り消せます）' : '済みを外しました'); }
  function toggleNa(id) { let on; A.mutate('「' + nameOfItem(id) + '」の関係ない', () => { const f = OK.ensure(F()); const x = findIn(f, id); x.na = !x.na; on = x.na; }); A.render(); A.toast(on ? '関係ないにしました。「関係ない物も出す」で見られます' : '一覧に戻しました'); }
  function setField(list, id, k, v) { A.mutate('「' + nameOfItem(id) + '」の' + (k === 'owner' ? '担当' : 'メモ'), () => { const f = OK.ensure(F()); const x = findIn(f, id); x[k] = M.checkStr(v).slice(0, k === 'memo' ? 400 : 20); }); }
  // ---- 押したとき
  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-oa]'); if (!b) return; ev.preventDefault(); const a = b.dataset.oa; const id = b.dataset.id;
    if (a === 'start') return start();
    if (a === 'menseki') { const d = $('#menseki'); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); const s = d.querySelector('summary'); if (s) s.focus(); } return; }
    if (a === 'henko') return SN.app5.go('henko');
    if (a === 'print') return G.print();
    if (a === 'qopen') { const n = answered(O().answers || {}); qi = n < Q.length ? Q.findIndex((q) => (O().answers || {})[q.k] == null) : 0; qOpen = true; A.setTab('home'); return; }
    if (a === 'qclose') { qOpen = false; A.render(); return; }
    if (a === 'qprev') { qi = Math.max(0, qi - 1); A.render(); return; }
    if (a === 'qskip') return nextQ();
    if (a === 'ans') return answer(b.dataset.v);
    if (a === 'ansmulti') return answer('multi');
    if (a === 'earlydone') { const t = today(); const ids = OK.visible(OK.list(F(), t)).filter((x) => !x.done && (x.b === 'soon' || x.b === 'd7')).map((x) => x.id); A.mutate('すぐ・7日以内の物の済み', () => { const f = OK.ensure(F()); for (const i of ids) findIn(f, i).done = t; }); A.render(); A.toast(ids.length + '件を済みにしました（「戻る」で取り消せます）'); return; }
    if (a === 'done') return toggleDone(id);
    if (a === 'na') return toggleNa(id);
    if (a === 'more') { open.add(id); A.setTab('okyaru'); const el = document.querySelector('[data-row$=":' + id + '"]'); if (el) el.scrollIntoView({ block: 'start' }); return; }
    if (a === 'toggle') { if (open.has(id)) open.delete(id); else open.add(id); A.render(); const el = document.querySelector('[data-row$=":' + id + '"]'); if (el) el.scrollIntoView({ block: 'nearest' }); return; }
    if (a === 'shownna') { showNa = !showNa; A.render(); return; }
    if (a === 'delx') return A.rowActs.okExtra('delete', id, findIn(F(), id));
    if (a === 'addx') { const t = ($('#okx-title').value || '').trim(); if (!t) { A.toast('用事を書いてください'); $('#okx-title').focus(); return; } const bk = $('#okx-b').value; A.mutate('用事「' + t.slice(0, 12) + '」を足す', () => { const f = OK.ensure(F()); f.okExtra.push({ id: U.uid('x'), title: M.checkStr(t).slice(0, 60), b: bk, done: null, owner: '', memo: '' }); }); A.render(); A.toast('足しました'); return; }
    if (a === 'doc') { const k = b.dataset.k, d = +b.dataset.d; A.mutate((OK.DOCS[k] || {}).t + 'の数', () => { const f = OK.ensure(F()); f.okDocs[k] = Math.max(0, (f.okDocs[k] || 0) + d); }); A.render(); const nb = document.querySelector('[data-oa="doc"][data-k="' + k + '"][data-d="' + d + '"]'); if (nb) nb.focus(); return; }
    if (a === 'addperson') { const r = await A.ask('別の方の手続きを始める', '<label><span class="l">呼び名</span><input name="label" maxlength="20"></label><label><span class="l">亡くなった日</span><input name="death" type="date" max="' + today() + '"></label>', [{ label: 'はじめる', value: 'ok' }, { label: 'やめる', value: '', sec: true }]); if (!r) return; if (!r.form.death) { A.toast('亡くなった日を入れてください'); return; }
      const y = +r.form.death.slice(0, 4); let p; A.mutate('亡くなった方を足す', () => { const { V } = S(); p = M.addPerson(V, { label: r.form.label || '亡くなった方', relation: 'other' }); const f = M.filing(V, y, p.id, true); OK.ensure(f); Object.assign(f.okuyami, { death: r.form.death, started: true }); V.settings.filer = p.id; V.settings.year = y; }); A.set({ Y: y, P: p.id }); qOpen = true; qi = 0; A.setTab('home'); return; }
  });
  document.addEventListener('change', (ev) => {
    const el = ev.target;
    if (el.id === 'ok-who') { const { V } = S(); const id = el.value; const y = +Object.keys(V.filings).find((yy) => V.filings[yy][id]) || S().Y; A.mutate('だれの手続きかの切り替え', () => { V.settings.filer = id; V.settings.year = y; }); A.set({ P: id, Y: y }); qOpen = false; A.render(); return; }
    if (el.dataset.okf) { const id = el.dataset.id; const f = F(); const lst = (f.okExtra || []).some((x) => x.id === id) ? 'okExtra' : 'okItem'; setField(lst, id, el.dataset.okf, el.value); const v = findIn(F(), id)[el.dataset.okf]; if (v !== el.value) { el.value = v; A.toast('番号らしき文字を伏せました（設定で変えられます）'); } A.updateTop(); return; }
    if (el.dataset.okd) { const k = el.dataset.okd; const v = el.value || null; if (k === 'death' && !v) { A.toast('亡くなった日は空にできません'); A.render(); return; } A.mutate(k === 'death' ? '亡くなった日' : '知った日', () => { const f = OK.ensure(F()); f.okuyami[k] = v; }); A.render(); A.toast('日付を変えました。期限も変わります'); return; }
    if (el.dataset.okp) { const { V, P } = S(); A.mutate('呼び名', () => { const p = M.person(V, P); p.label = M.checkStr(el.value || '亡くなった方').slice(0, 20); }); A.render(); return; }
  });
  // ---- 免責: 画面の下の1か所だけ（おくやみノートの文に入れ替える。いつの制度かは rules から）
  function menseki() { badge(); const d = $('#menseki'); if (!d) return; const ul = d.querySelector('ul'); if (ul) ul.innerHTML = SN.okuyamiGuide.mensekiLines().map((s) => '<li>' + E(s) + '</li>').join(''); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', menseki); else menseki();
  // ---- 描いたあと: 上の札（年分）を「何月時点の制度」に
  function badge() { const yb = document.querySelector('.yearbadge'); if (yb) { yb.textContent = (RS().asOfLabel || '').replace(/（.*?）/, '').replace(/\d+日時点$/, '時点') + 'の制度'; yb.title = 'この版が案内している手続きの時点。制度が変わると期限や窓口が変わることがあります'; } }
  const prev = A.after; A.after = function () { if (prev) prev(); badge(); };
})(typeof globalThis !== 'undefined' ? globalThis : this);
