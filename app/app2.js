/* 画面（続き）: 年金・書類・届く時期・振り分け・手順書・結果・人と設定、操作の受け付け、起動 */
(function (G) {
  'use strict';
  const SN = G.SN; const U = SN.util, M = SN.model, A = SN.app; const E = U.esc;
  const S = () => A.state(); const $ = A.$, $$ = A.$$;
  const FORMS = { paper: '紙', pdf: 'PDF', photo: '写真', none: 'まだ無い' };
  const METHODS = ['e-Tax（作成コーナー）', '作成コーナーで印刷して郵送', '作成コーナーで印刷して税務署へ持参', '申告会場で相談して提出', '出さなかった（申告不要）'];
  const yenIn = (id, v, cls) => '<input id="' + id + '" class="' + (cls || 'short') + '" inputmode="numeric" value="' + (v == null ? '' : v) + '">';
  function pension() {
    const { V, Y, P } = S(); const f = A.F(true);
    let h = '<h2>年金・保険料（' + U.wareki(Y) + '分）</h2><div class="card"><h3>公的年金等の源泉徴収票</h3><p class="muted">届いた源泉徴収票の「支払金額」「源泉徴収税額」「社会保険料の金額」を書き写します。番号の欄（基礎年金番号など）は写しません。</p>';
    h += f.pension.map((n, i) => '<div class="card" data-pen="' + E(n.id) + '"><div class="grid"><label><span class="l">支払者</span><input data-pk="issuer" data-guard value="' + E(n.issuer) + '"></label><label><span class="l">支払金額（円）</span><input data-pk="paid" inputmode="numeric" value="' + (n.paid == null ? '' : n.paid) + '"></label><label><span class="l">源泉徴収税額（円）</span><input data-pk="withheld" inputmode="numeric" value="' + (n.withheld == null ? '' : n.withheld) + '"></label><label><span class="l">社会保険料の金額（円）</span><input data-pk="socIns" inputmode="numeric" value="' + (n.socIns == null ? '' : n.socIns) + '"></label></div>' + (n.fromLastYear ? '<p class="muted">去年から引き継いだ支払者です。金額は今年の票から入れてください。</p>' : '') + '<button class="btn small ng" data-del-n="' + E(n.id) + '">消す</button></div>').join('');
    h += '<button class="btn sec" data-act="addpen">源泉徴収票を1枚追加</button>' + A.srcLinks([SN.rules.source(Y, 'NTA-GENSEN-FAQ'), SN.rules.source(Y, 'NTA-R8-PENSION')]) + '</div>';
    h += '<div class="card"><h3>自分で払った社会保険料（口座振替・納付書）</h3><p class="muted">年金から引かれた分は上の「社会保険料の金額」に入っているので、ここには入れません。</p>' +
      (f.socialIns.length ? '<table><tr><th>種類</th><th>払い方</th><th>金額</th><th></th></tr>' + f.socialIns.map((s) => '<tr><td>' + E(M.SOCINS[s.kind]) + '</td><td>' + (s.how === 'pension' ? '年金から' : '口座振替・納付書') + '</td><td class="n">' + (s.amount == null ? '<span class="badge b-warn">未入力</span>' : U.yen(s.amount)) + '</td><td><button class="btn small ng" data-del-s="' + E(s.id) + '">消す</button></td></tr>').join('') + '</table>' : '') +
      '<div class="grid"><label><span class="l">種類</span><select id="s-kind">' + Object.entries(M.SOCINS).map(([k, l]) => '<option value="' + k + '">' + l + '</option>').join('') + '</select></label><label><span class="l">金額（円）</span>' + yenIn('s-amount') + '</label></div><button class="btn sec" data-act="addsoc">追加</button>' + A.srcLinks([SN.rules.source(Y, 'NTA-1130')]) + '</div>';
    const paid = f.pension.reduce((a, n) => a + (n.paid || 0), 0);
    h += '<div class="card"><h3>年金の人の確定申告不要制度</h3><label><span class="l">年金以外の所得（円。なければ 0）</span>' + yenIn('other-income', f.otherIncome) + '</label>';
    if (f.profile.pension) { const d = SN.flow.decide(Y, { work: f.profile.salary ? 'both' : 'pension', pensionIncome: f.pension.some((n) => n.paid != null) ? paid : null, otherIncome: f.otherIncome, iryou: f.medical.length > 0 }); h += '<p>' + A.lvl(d.verdict === '要確認' ? '要確認' : '確定') + ' <b>' + E(d.verdict) + '</b></p>' + d.reasons.map((r) => '<p>' + E(r) + '</p>').join('') + A.srcLinks(d.sources); }
    else h += '<p class="muted">「人・設定」で「年金を受け取っている」に印があるときに判定します。</p>';
    h += A.ruleBox('P-001') + A.ruleBox('P-003') + A.ruleBox('P-002') + '</div>';
    return h;
  }
  function docs() {
    const { V, Y, P } = S(); const f = A.F(true); const rs = SN.rules.get(Y);
    const kinds = rs ? rs.docKinds : (SN.rules.get(SN.rules.years().slice(-1)[0]) || { docKinds: [] }).docKinds;
    let h = '<h2>書類の置き場所（' + U.wareki(Y) + '分）</h2><p>届く書類と、置く場所を決めておく表です。届いたら「受け取った」を押すだけ。来年は種類と置き場所がそのまま引き継がれます。紙は捨てずに、ここに書いた場所へ。</p>';
    h += '<div class="card"><div class="scroll"><table id="doctable"><tr><th>書類</th><th>だれの</th><th>発行元</th><th>形</th><th>置き場所</th><th>受け取った日</th><th></th></tr>' + f.documents.map((d) => '<tr data-doc="' + E(d.id) + '"><td>' + E(d.kind) + (d.fromLastYear ? ' <span class="badge b-mut">去年から</span>' : '') + '</td><td><select data-dk="owner">' + A.peopleOptions(d.owner || P) + '</select></td><td><input data-dk="issuer" data-guard value="' + E(d.issuer) + '"></td><td><select data-dk="form">' + Object.entries(FORMS).map(([k, l]) => '<option value="' + k + '"' + (d.form === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></td><td><input data-dk="location" data-guard value="' + E(d.location) + '" placeholder="例: 居間の棚・青いファイル"></td><td>' + (d.received ? '<span class="badge b-ok">' + E(d.received) + '</span> <button class="btn small sec" data-unrecv="' + E(d.id) + '">取り消す</button>' : '<button class="btn small" data-recv="' + E(d.id) + '">受け取った</button>') + '</td><td><button class="btn small ng" data-del-d="' + E(d.id) + '">消す</button></td></tr>').join('') + '</table></div>' +
      '<div class="row" style="margin-top:.6rem"><select id="d-kind">' + kinds.map((k) => '<option>' + E(k) + '</option>').join('') + '</select><button class="btn sec" data-act="adddoc">書類を追加</button><button class="btn sec" data-act="print">この表を印刷</button></div></div>';
    h += '<div class="card">' + A.ruleBox('M-007') + '<p class="muted">マイナンバーカード・通知カードの番号や暗証番号は、この表に書かないでください（書いても保存しません）。</p></div>';
    return h;
  }
  function schedule() {
    const { V, Y, P } = S(); const c = SN.checklist.items(V, Y, P);
    if (c.missing) return '<h2>届く時期</h2><p class="warn">' + E(c.missing.text) + '</p>' + A.srcLinks(c.missing.sources);
    const badge = { done: 'b-ok', unknown: 'b-warn', late: 'b-ng', ifany: 'b-mut', past: 'b-mut', now: 'b-warn', future: 'b-mut' };
    return '<h2>届く時期と期限（' + U.wareki(Y) + '分）</h2><p>「公式」は国や会社が公表している日付、「目安」は例年の時期です。「要確認」は時期が決まっていない物です。</p><div class="card"><div class="scroll"><table id="cktable"><tr><th>いつ</th><th>こと</th><th>状態</th></tr>' + c.items.map((i) => '<tr><td>' + (i.date ? E(i.date) + (i.dateEnd ? '〜' + E(i.dateEnd) : '') : '—') + ' ' + A.lvl(i.kind) + '</td><td>' + E(i.title) + (i.note ? '<div class="muted">' + E(i.note) + '</div>' : '') + (i.source ? A.srcLinks([i.source]) : '') + '</td><td><span class="badge ' + badge[i.status] + '">' + E(SN.checklist.STATUS[i.status]) + '</span></td></tr>').join('') + '</table></div>' +
      '<p class="row"><button class="btn" data-act="ics">カレンダー用ファイル（.ics）を保存</button></p><p class="muted">スマホやパソコンのカレンダーに読み込むと、前の日に知らせます。日付が決まっている物だけが入ります。</p></div>';
  }
  function flow() {
    const { V, Y, P } = S(); const f = A.F(true); const pr = f.profile;
    const a = Object.assign({ work: pr.pension && pr.salary ? 'both' : pr.salary ? 'salary' : pr.pension ? 'pension' : 'none', iryou: f.medical.length > 0 || f.transport.length > 0, furusato: 0, housing: '', hoken: false, fuyou: false, other20: false }, f.flowAnswers || {});
    if (a.pensionIncome == null && f.pension.some((n) => n.paid != null)) a.pensionIncome = f.pension.reduce((s, n) => s + (n.paid || 0), 0);
    if (a.otherIncome == null && f.otherIncome != null) a.otherIncome = f.otherIncome;
    const ra = (v, l) => '<label><input type="radio" name="fl-work" value="' + v + '"' + (a.work === v ? ' checked' : '') + '>' + l + '</label>';
    const cb = (k, l) => '<label><input type="checkbox" data-fl="' + k + '"' + (a[k] ? ' checked' : '') + '>' + l + '</label>';
    const d = SN.flow.decide(Y, a);
    let h = '<h2>年末調整で済む？ 確定申告が要る？（' + U.wareki(Y) + '分）</h2><div class="card"><h3>収入</h3><div class="row">' + ra('pension', '年金だけ') + ra('salary', '給与だけ（勤め先で年末調整）') + ra('both', '給与と年金の両方') + ra('none', 'どちらもない') + '</div>' +
      '<div class="grid"><label><span class="l">年金の収入（源泉徴収票の支払金額の合計）</span><input data-fln="pensionIncome" class="short" inputmode="numeric" value="' + (a.pensionIncome == null ? '' : a.pensionIncome) + '"></label><label><span class="l">年金以外の所得</span><input data-fln="otherIncome" class="short" inputmode="numeric" value="' + (a.otherIncome == null ? '' : a.otherIncome) + '"></label></div>' +
      '<h3>あてはまる物</h3><div>' + cb('iryou', '医療費控除を受けたい') + cb('hoken', '生命保険料・地震保険料の控除') + cb('fuyou', '扶養している家族・配偶者がいる') + cb('other20', '給与・年金のほかに20万円を超える所得がある') + '</div><div class="grid"><label><span class="l">ふるさと納税をした団体の数</span><input data-fln="furusato" class="short" inputmode="numeric" value="' + (a.furusato || 0) + '"></label><label><span class="l">住宅ローン控除</span><select data-fls="housing"><option value=""' + (!a.housing ? ' selected' : '') + '>なし</option><option value="first"' + (a.housing === 'first' ? ' selected' : '') + '>1年目</option><option value="later"' + (a.housing === 'later' ? ' selected' : '') + '>2年目以降</option></select></label></div></div>';
    h += '<div class="card hi big" id="flowres"><h3>結果: ' + E(d.verdict) + '</h3>' + (d.reasons || []).map((r) => '<p>' + E(r) + '</p>').join('') + (d.text ? '<p class="warn">' + E(d.text) + '</p>' : '') + '<table><tr><th>項目</th><th>どこで</th><th>説明</th></tr>' + (d.items || []).map((i) => '<tr><td>' + E(i.label) + '</td><td><b>' + E(i.routeLabel) + '</b></td><td>' + E(i.text) + A.srcLinks(i.sources) + '</td></tr>').join('') + '</table>' + A.srcLinks(d.sources) + '</div>';
    return h;
  }
  function guides() {
    const { V, Y, P } = S(); const k = A.getGuideKind();
    const g = k === 'helper' ? SN.guides.helper(V, Y, P) : k === 'memo' ? null : SN.guides.pensioner(V, Y, P);
    const body = k === 'memo' ? SN.guides.memoHTML(SN.guides.prepMemo(V, Y, P)) : SN.guides.toHTML(g);
    return '<div class="noprint"><h2>手順書（印刷して手元に）</h2><div class="row"><label><input type="radio" name="gk" value="pensioner"' + (k === 'pensioner' ? ' checked' : '') + '>本人用（年金を受け取っている人）</label><label><input type="radio" name="gk" value="helper"' + (k === 'helper' ? ' checked' : '') + '>手伝う人用（子ども・家族）</label><label><input type="radio" name="gk" value="memo"' + (k === 'memo' ? ' checked' : '') + '>親に渡す準備メモ</label></div><p><button class="btn" data-act="print">印刷する</button></p></div><div class="card" id="guide">' + body + '</div>';
  }
  function result() {
    const { V, Y, P } = S(); const f = A.F(true); const r = f.result;
    return '<h2>出したあと（' + U.wareki(Y) + '分）</h2><p>ここに書いておくと、来年このノートを開いたときに最初に出ます。</p><div class="card"><div class="grid"><label><span class="l">出し方</span><select data-rk="method"><option value="">—</option>' + METHODS.map((m) => '<option' + (r.method === m ? ' selected' : '') + '>' + E(m) + '</option>').join('') + '</select></label><label><span class="l">出した日</span><input data-rk="filedOn" class="short" value="' + E(r.filedOn || '') + '" placeholder="例: 2027/2/20"></label><label><span class="l">戻る（戻った）金額（円）</span><input data-rk="refund" class="short" inputmode="numeric" value="' + (r.refund == null ? '' : r.refund) + '"></label></div><label><span class="l">メモ（次の年の自分へ）</span><textarea data-rk="memo" data-guard>' + E(r.memo || '') + '</textarea></label><label><span class="l">今年のメモ</span><input data-fk="memo" data-guard value="' + E(f.memo || '') + '"></label></div>' + A.ruleBox('P-002');
  }
  function people() {
    const { V, Y, P } = S(); const f = A.F(true); const pr = f.profile;
    const rel = { self: '本人', spouse: '配偶者', parent: '親', child: '子', other: 'その他' };
    const cb = (k, l) => '<label><input type="checkbox" data-prof="' + k + '"' + (pr[k] ? ' checked' : '') + '>' + l + '</label>';
    return '<h2>人・設定</h2><div class="card"><h3>家族（同じ家計の人の医療費は、まとめて1人が申告できます）</h3><table id="ptable"><tr><th>呼び名</th><th>氏名</th><th>続柄</th><th>生まれた年</th></tr>' + V.people.map((p) => '<tr data-person="' + E(p.id) + '"><td><input data-pp="label" data-guard value="' + E(p.label) + '"></td><td><input data-pp="name" data-guard value="' + E(p.name) + '"></td><td><select data-pp="relation">' + Object.entries(rel).map(([k, l]) => '<option value="' + k + '"' + (p.relation === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></td><td><input data-pp="birthYear" class="short" inputmode="numeric" value="' + (p.birthYear || '') + '"></td></tr>').join('') + '</table><p class="row"><input id="np-label" placeholder="呼び名（例: 父）" data-guard style="max-width:12rem"><input id="np-name" placeholder="氏名（任意）" data-guard style="max-width:14rem"><button class="btn sec" data-act="addperson">家族を追加</button></p></div>' +
      '<div class="card"><h3>' + E(A.nameOf(P)) + 'さんの ' + U.wareki(Y) + '分 にあてはまる物</h3><div class="row">' + cb('pension', '年金を受け取っている') + cb('salary', '給与を受け取っている') + cb('medical', '医療費控除を受けたい') + cb('housing', '住宅ローン控除') + cb('hasMyna', 'マイナンバーカードを持っている') + '</div><p class="muted">届く時期の一覧と手順書が、これに合わせて変わります。</p></div>' +
      '<div class="card"><h3>データ</h3><p>このノートの中身は、このパソコンのブラウザと、「ファイルに保存」したファイルにだけあります。パソコンを替えるとき・家族に渡すときは、ファイルに保存して渡してください。</p><div class="row"><button class="btn" data-act="savejson">ファイルに保存</button><button class="btn sec" data-act="open">ファイルを開く</button><button class="btn sec" data-act="demo">練習用の家族（架空）を開く</button><button class="btn ng" data-act="wipe">このパソコンから消す</button></div><p class="warn">共用のパソコンでは使わないでください。使ったあとは「このパソコンから消す」を押してください。</p></div>';
  }
  Object.assign(A.parts, { pension, docs, schedule, flow, guides, result, people });
  // ---- 入力欄の番号チェック（書いたその場で知らせる）
  function guardInput(el) {
    const r = SN.guard.checkText(el.value); let m = el.nextElementSibling && el.nextElementSibling.classList && el.nextElementSibling.classList.contains('gmsg') ? el.nextElementSibling : null;
    if (r.ok) { el.removeAttribute('aria-invalid'); if (m) m.remove(); return true; }
    el.setAttribute('aria-invalid', 'true'); if (!m) { m = document.createElement('div'); m.className = 'err gmsg'; el.insertAdjacentElement('afterend', m); } m.textContent = r.reason; return false;
  }
  A.after = function () {
    const p = $('#m-payee'); if (p) p.addEventListener('input', () => { const g = SN.importer.guessCategory(p.value); if (g) $$('input[name=m-cat]').forEach((c) => { c.checked = c.value === g; }); });
  };
  const num = (v) => { if (v === '' || v == null) return null; const n = U.parseYen(v); if (n == null) throw new Error('数字で入れてください: ' + v); return n; };
  function msg(sel, html) { const e = $(sel); if (e) e.innerHTML = html; }
  function act(name, el) {
    const st = S(); let { V, Y, P } = st;
    switch (name) {
      case 'start': {
        const label = $('#w-label').value.trim() || 'わたし', nm = $('#w-name').value.trim();
        for (const x of [label, nm]) { const g = SN.guard.checkText(x); if (!g.ok) { A.toast(g.reason); return; } }
        V = M.newVault(); const p = M.addPerson(V, { label, name: nm, relation: 'self' }); Y = A.defaultYear();
        const f = M.filing(V, Y, p.id, true); f.profile.pension = $('#w-pension').checked; f.profile.salary = $('#w-salary').checked; f.profile.medical = $('#w-medical').checked;
        const add = (kind, issuer) => f.documents.push(M.docRecord({ kind, issuer, owner: p.id, form: 'paper', location: '' }));
        if (f.profile.pension) { add('公的年金等の源泉徴収票', '日本年金機構'); f.pension.push(M.pensionRecord({ issuer: '日本年金機構' })); add('社会保険料の納付済額のお知らせ', '市区町村'); }
        if (f.profile.salary) add('給与所得の源泉徴収票', '勤め先');
        if (f.profile.medical) { add('医療費の領収書', '病院・薬局'); add('医療費のお知らせ', '健康保険'); }
        V.settings.year = Y; V.settings.filer = p.id; A.set({ V, Y, P: p.id }); A.save(); A.setTab('home'); return;
      }
      case 'demo': if (V && V.people.length && !confirm('いま開いているノートを閉じて、練習用の家族（架空）を開きます。いまの内容は「ファイルに保存」していなければ消えます。よろしいですか？')) return;
        V = SN.demo.build(); A.set({ V, Y: V.settings.year, P: V.settings.filer, preview: null }); A.save(); A.setTab('home'); A.toast('練習用の家族（架空）を開きました'); return;
      case 'newyear': M.filing(V, Y, P, true); A.save(); A.render(); A.toast(U.wareki(Y) + '分を始めました'); return;
      case 'savejson': { const txt = JSON.stringify(V, null, 1); A.dl('申告ノート_' + U.todayISO() + '.json', txt, 'application/json'); A.toast('ファイルに保存しました（ダウンロード）'); return; }
      case 'open': $('#f-json').click(); return;
      case 'file': $('#f-any').click(); return;
      case 'prevform': $('#f-prev').click(); return;
      case 'print': window.print(); return;
      case 'wipe': if (!confirm('このパソコンのブラウザから、このノートの中身を消します。ファイルに保存した物は消えません。消しますか？')) return; localStorage.removeItem(A.KEY); A.set({ V: null, Y: null, P: null, preview: null }); A.render(); A.toast('このパソコンから消しました'); return;
      case 'addmed': {
        const cats = $$('input[name=m-cat]:checked').map((c) => c.value);
        try { const m = M.addMedical(V, Y, P, { patient: $('#m-patient').value, payee: $('#m-payee').value.trim(), paid: $('#m-paid').value, reimbursed: $('#m-reimb').value, date: $('#m-date').value.trim(), cats, note: $('#m-note').value.trim() });
          if (!m.payee) { M.remove(A.F(false).medical, m.id); throw new Error('病院・薬局などの名前を入れてください'); }
          const keepDate = $('#m-date').value, keepP = $('#m-patient').value; A.save(); A.render(); $('#m-date').value = keepDate; $('#m-patient').value = keepP; $('#m-payee').focus(); A.toast('追加しました: ' + m.payee + ' ' + U.yen(m.paid));
        } catch (e) { msg('#m-msg', '<div class="err">' + E(e.message) + '</div>'); }
        return;
      }
      case 'addtr': try { M.addTransport(V, Y, P, { patient: $('#t-patient').value, facility: $('#t-fac').value.trim(), mode: $('#t-mode').value, carrier: $('#t-carrier').value.trim(), fare: $('#t-fare').value, times: $('#t-times').value, date: $('#t-date').value.trim(), roundTrip: $('#t-round').checked, taxiNecessary: $('#t-taxi').checked }); A.save(); A.render(); A.toast('交通費を追加しました'); } catch (e) { msg('#t-msg', '<div class="err">' + E(e.message) + '</div>'); } return;
      case 'readpaste': A.set({ preview: SN.importer.previewText(V, Y, P, $('#paste').value) }); msg('#preview', A.previewHTML()); return;
      case 'commit': { const r = SN.importer.commit(V, Y, P, A.getPreview()); A.set({ preview: null }); A.save(); A.render(); A.toast(r.added + '件を取り込みました' + (r.dup ? '（同じ物 ' + r.dup + '件は入れませんでした）' : '')); return; }
      case 'cancelpv': A.set({ preview: null }); msg('#preview', ''); return;
      case 'xlsx': {
        try { const fr = SN.medical.formRows(V, Y, P); if (!fr.rows.length) { msg('#xlsx-msg', '<div class="warn">書き出す医療費がまだありません</div>'); return; }
          const x = SN.medical.buildXLSX(SN.template, fr.rows); const nm = (A.nameOf(P) || '').replace(/[\\/:*?"<>|\s]/g, '');
          A.dl('医療費集計フォーム_' + U.wareki(Y) + '分_' + nm + '.xlsx', x, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
          msg('#xlsx-msg', '<div class="okmsg">' + fr.rows.length + '行を書き出しました。作成コーナーの医療費控除で「医療費集計フォームを読み込む」を選び、このファイルを指定します。<br><span class="yo">要確認</span> ' + E(U.wareki(Y)) + '分の作成コーナーで読み込めるかは、公開後に確かめてください（このノートは様式 Ver.' + SN.medical.FORM.version + ' を使っています）。</div>' + fr.warnings.map((w) => '<div class="warn">' + E(w) + '</div>').join(''));
        } catch (e) { msg('#xlsx-msg', '<div class="err">' + E(e.message) + '</div>'); }
        return;
      }
      case 'ics': { const c = SN.checklist.items(V, Y, P); const r = SN.checklist.ics(c.items, Y, A.nameOf(P)); A.dl('申告ノート_予定_' + U.wareki(Y) + '分.ics', r.text, 'text/calendar'); A.toast(r.count + '件をカレンダー用ファイルにしました'); return; }
      case 'addpen': A.F(true).pension.push(M.pensionRecord({ issuer: '' })); A.save(); A.render(); return;
      case 'addsoc': try { A.F(true).socialIns.push(M.socInsRecord({ kind: $('#s-kind').value, how: 'direct', amount: $('#s-amount').value })); A.save(); A.render(); } catch (e) { A.toast(e.message); } return;
      case 'adddoc': A.F(true).documents.push(M.docRecord({ kind: $('#d-kind').value, owner: P })); A.save(); A.render(); return;
      case 'addperson': try { const l = $('#np-label').value.trim(); if (!l) throw new Error('呼び名を入れてください'); M.addPerson(V, { label: l, name: $('#np-name').value.trim(), relation: 'other' }); A.save(); A.render(); A.toast('追加しました: ' + l); } catch (e) { A.toast(e.message); } return;
    }
  }
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest('button, [data-tab]'); if (!t) return;
    const st = S(); const f = st.V && st.P ? A.F(false) : null;
    if (t.dataset.tab) return A.setTab(t.dataset.tab);
    if (t.dataset.tabGo) return A.setTab(t.dataset.tabGo);
    if (t.dataset.act) return act(t.dataset.act, t);
    const del = (list, id, what) => { if (!confirm(what + 'を消しますか？')) return; M.remove(list, id); A.save(); A.render(); };
    if (t.dataset.delM) return del(f.medical, t.dataset.delM, 'この医療費');
    if (t.dataset.delT) return del(f.transport, t.dataset.delT, 'この交通費');
    if (t.dataset.delN) return del(f.pension, t.dataset.delN, 'この源泉徴収票');
    if (t.dataset.delS) return del(f.socialIns, t.dataset.delS, 'この保険料');
    if (t.dataset.delD) return del(f.documents, t.dataset.delD, 'この書類');
    if (t.dataset.recv) { f.documents.find((d) => d.id === t.dataset.recv).received = U.todayISO(); A.save(); A.render(); A.toast('受け取った日を記録しました'); return; }
    if (t.dataset.unrecv) { f.documents.find((d) => d.id === t.dataset.unrecv).received = null; A.save(); A.render(); return; }
  });
  document.addEventListener('input', (ev) => { const el = ev.target; if (el.matches('input:not([type=checkbox]):not([type=radio]), textarea')) guardInput(el); });
  document.addEventListener('change', (ev) => {
    const el = ev.target; const st = S(); const { V, Y, P } = st;
    if (el.id === 'sel-filer') { V.settings.filer = el.value; A.set({ P: el.value, preview: null }); A.save(); A.render(); return; }
    if (el.id === 'sel-year') { V.settings.year = +el.value; A.set({ Y: +el.value, preview: null }); A.save(); A.render(); return; }
    if (el.name === 'gk') { A.set({ guideKind: el.value }); A.render(); return; }
    if (el.matches('input:not([type=checkbox]):not([type=radio]), textarea') && !guardInput(el)) return;
    const f = V && P ? A.F(true) : null; if (!f) return;
    try {
      if (el.id === 'sogo') { f.sogo = num(el.value); A.save(); A.render(); return; }
      if (el.id === 'other-income') { f.otherIncome = num(el.value); A.save(); A.render(); return; }
      const pen = el.closest('[data-pen]'); if (pen && el.dataset.pk) { const n = f.pension.find((x) => x.id === pen.dataset.pen); n[el.dataset.pk] = el.dataset.pk === 'issuer' ? el.value : num(el.value); A.save(); return; }
      const doc = el.closest('[data-doc]'); if (doc && el.dataset.dk) { const d = f.documents.find((x) => x.id === doc.dataset.doc); d[el.dataset.dk] = el.value; A.save(); A.toast('保存しました'); return; }
      const per = el.closest('[data-person]'); if (per && el.dataset.pp) { const p = M.person(V, per.dataset.person); p[el.dataset.pp] = el.dataset.pp === 'birthYear' ? (parseInt(U.toHalf(el.value), 10) || null) : el.value; A.save(); A.toast('保存しました'); return; }
      if (el.dataset.prof) { f.profile[el.dataset.prof] = el.checked; A.save(); A.toast('保存しました'); return; }
      if (el.dataset.rk) { const k = el.dataset.rk; f.result[k] = k === 'refund' ? num(el.value) : k === 'filedOn' ? (el.value ? U.parseDate(el.value, Y + 1) || el.value : null) : el.value; A.save(); A.toast('保存しました'); return; }
      if (el.dataset.fk) { f[el.dataset.fk] = el.value; A.save(); return; }
      if (el.name === 'fl-work' || el.dataset.fl || el.dataset.fln || el.dataset.fls) {
        const a = f.flowAnswers = f.flowAnswers || {};
        if (el.name === 'fl-work') a.work = el.value; if (el.dataset.fl) a[el.dataset.fl] = el.checked; if (el.dataset.fln) a[el.dataset.fln] = num(el.value); if (el.dataset.fls) a[el.dataset.fls] = el.value;
        A.save(); A.render(); return;
      }
    } catch (e) { A.toast(e.message); }
  });
  async function readFile(inp) { const file = inp.files[0]; inp.value = ''; if (!file) return null; return { name: file.name, u8: new Uint8Array(await file.arrayBuffer()) }; }
  function boot() {
    $('#f-json').addEventListener('change', async (ev) => { const r = await readFile(ev.target); if (!r) return; try { const v = M.load(SN.importer.decodeText(r.u8)); const st = S(); if (st.V && st.V.people.length && !confirm('いま開いているノートを、このファイルの内容に置き換えます。よろしいですか？')) return; A.set({ V: v, Y: v.settings.year || A.defaultYear(), P: v.settings.filer || (v.people[0] && v.people[0].id), preview: null }); A.save(); A.setTab('home'); A.toast('開きました: ' + r.name); } catch (e) { A.toast('開けません: ' + e.message.split('\n')[0]); } });
    $('#f-any').addEventListener('change', async (ev) => {
      const r = await readFile(ev.target); if (!r) return; const { V, Y, P } = S(); let pv;
      try {
        if (/\.json$/i.test(r.name)) pv = SN.importer.previewJSON(V, Y, P, SN.importer.decodeText(r.u8));
        else if (/\.xlsx$/i.test(r.name)) {
          const wb = await SN.xlsx.readWorkbook(r.u8);
          if (wb.sheets.some((s) => s.name === SN.medical.FORM.sheet)) pv = SN.importer.previewForm(V, Y, P, await SN.medical.parseForm(r.u8));
          else pv = SN.importer.previewText(V, Y, P, SN.xlsx.cellsToRows(wb.sheets[0].cells).map((row) => row.map((c) => typeof c === 'number' && c > 20000 && c < 80000 ? U.serialToISO(c) : String(c)).join('\t')).join('\n'));
        } else pv = SN.importer.previewText(V, Y, P, SN.importer.decodeText(r.u8));
      } catch (e) { pv = { items: [], error: e.message }; }
      A.set({ preview: pv }); const el = $('#preview'); if (el) el.innerHTML = A.previewHTML();
    });
    $('#f-prev').addEventListener('change', async (ev) => {
      const r = await readFile(ev.target); if (!r) return; const { V, Y, P } = S();
      try { const parsed = await SN.medical.parseForm(r.u8); const ys = parsed.rows.map((x) => x.date && +x.date.slice(0, 4)).filter(Boolean);
        const same = ys.filter((y) => y === Y).length;
        if (same && same >= ys.length / 2) { A.set({ preview: SN.importer.previewForm(V, Y, P, parsed) }); $('#preview').innerHTML = A.previewHTML(); return; }
        const n = SN.importer.learnPayees(V, parsed); A.save(); A.render(); A.toast('去年の病院・薬局など ' + n + '件を覚えました。入力するときに候補に出ます');
      } catch (e) { A.set({ preview: { items: [], error: e.message } }); $('#preview').innerHTML = A.previewHTML(); }
    });
    const v = A.loadLocal();
    if (v && v.people.length) A.set({ V: v, Y: v.settings.year || A.defaultYear(), P: v.settings.filer && M.person(v, v.settings.filer) ? v.settings.filer : v.people[0].id });
    A.setTab('home');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof globalThis !== 'undefined' ? globalThis : this);
