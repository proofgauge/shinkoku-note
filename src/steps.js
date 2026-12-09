/* 立場（最初の質問）ごとに見せる画面と、「次にやること」の順番 */
(function (G) {
  'use strict';
  const SN = G.SN = G.SN || {};
  const ROLE_LABEL = { pension: '年金をもらっている', employee: '会社員', business: '個人事業', helper: '親の分を手伝う' };
  const ROLE_HELP = { pension: '年金の源泉徴収票と医療費をまとめます', employee: '会社の年末調整で済むか、確定申告が要るかを確かめます', business: '売上と経費をまとめ、収支内訳書の数字を出します', helper: '親の書類と医療費をまとめ、手伝う人用の手順書を出します' };
  const TABS = [
    ['home', 'はじめに'], ['nencho', '年末調整'], ['medical', '医療費'], ['pension', '年金'], ['business', '売上・経費'], ['flow', '年末調整で済む？'],
    ['docs', '書類の置き場所'], ['schedule', '届く時期'], ['kc', '作成コーナーの入力'], ['forms', '国の様式'], ['guides', '手順書'], ['tebiki', '手引き'], ['result', '出したあと'], ['settings', '設定']
  ];
  const BY_ROLE = {
    pension: ['home', 'medical', 'pension', 'docs', 'schedule', 'kc', 'forms', 'guides', 'tebiki', 'result', 'settings'],
    helper: ['home', 'medical', 'pension', 'docs', 'schedule', 'kc', 'forms', 'guides', 'tebiki', 'result', 'settings'],
    employee: ['home', 'nencho', 'medical', 'flow', 'docs', 'schedule', 'kc', 'forms', 'tebiki', 'result', 'settings'],
    business: ['home', 'business', 'medical', 'docs', 'schedule', 'kc', 'forms', 'tebiki', 'result', 'settings']
  };
  function visibleTabs(v, f) {
    const s = v.settings || {}; if (s.showAll || !s.role) return TABS.map((t) => t[0]);
    const set = new Set(BY_ROLE[s.role] || BY_ROLE.pension);
    if (f && f.profile.pension) set.add('pension');
    if (f && (f.profile.business || f.business)) set.add('business');
    if (f && f.profile.salary) set.add('flow');
    return TABS.map((t) => t[0]).filter((k) => set.has(k));
  }
  // 次にやること（順番どおり）。done は済んだかどうか
  function steps(v, year, filerId) {
    const f = SN.model.filing(v, year, filerId, false); const role = (v.settings && v.settings.role) || 'pension';
    if (!f) return [{ id: 'start', label: SN.util.wareki(year) + '分を始める', tab: 'home', act: 'newyear', done: false }];
    const st = [];
    // 会社員は、年末に勤務先へ出す年末調整の書類が先（期限が早い）
    if (role === 'employee') st.push({ id: 'nencho', label: '年末調整の書類を確かめて出す', hint: '質問に答えると、出す申告書と証明書が分かります', tab: 'nencho', done: !!(f.nencho && f.nencho.done) });
    const docsDone = f.documents.length > 0 && f.documents.every((d) => d.location);
    const docsLeft = f.documents.filter((d) => !d.location).length;
    st.push({ id: 'docs', label: '書類の置き場所を決める', hint: docsLeft && docsLeft < f.documents.length ? '置き場所が空いている書類が、あと' + docsLeft + 'つ' : '届く書類を入れておく場所を決めます', tab: 'docs', done: docsDone });
    if (role === 'pension' || role === 'helper' || f.profile.pension) st.push({ id: 'pension', label: '年金の源泉徴収票の数字を写す', hint: '1月ごろ届く「公的年金等の源泉徴収票」の3つの数字', tab: 'pension', done: f.pension.some((n) => n.paid != null) });
    if (role === 'business' || f.profile.business) st.push({ id: 'business', label: '売上と経費を入れる', hint: '明細ノートなどから合計を読み込むか、科目ごとに入れます', tab: 'business', done: !!(f.business && (f.business.income.length || f.business.expenses.length)) });
    if (role === 'employee') st.push({ id: 'flow', label: '年末調整で済むか確かめる', hint: '当てはまる物に印を付けるだけ', tab: 'flow', done: !!f.flowAnswers });
    st.push({ id: 'medical', label: '医療費を入れる', hint: '領収書の写真・メモの貼り付け・1件ずつ、どれでも', tab: 'medical', done: f.medical.length + f.transport.length + f.selfmed.length > 0 || !!f.noMedical });
    st.push({ id: 'kc', label: '作成コーナーの入力順ガイドを印刷する', hint: 'どの画面に、どの数字を入れるか', tab: 'kc', done: !!f.guidePrinted });
    st.push({ id: 'result', label: '出したら、出した日と戻る金額を書く', hint: '来年このノートを開くと最初に出ます', tab: 'result', done: !!f.result.filedOn });
    return st;
  }
  function next(list) { return list.find((s) => !s.done) || null; }
  // やさしい言葉（公式の言葉は小さく添える）
  const TERMS = {
    reimbursed: ['保険などから戻るお金', '補填される金額'],
    deduction: ['差し引ける額', '控除'],
    medicalDeduction: ['医療費で差し引ける額', '医療費控除'],
    withheld: ['引かれた税金', '源泉徴収税額'],
    paid: ['1年にもらった年金の額', '支払金額'],
    socIns: ['年金から引かれた保険料', '社会保険料の金額'],
    sogo: ['1年の所得の合計', '総所得金額等'],
    zatsu: ['年金の所得', '公的年金等に係る雑所得'],
    pensionDed: ['年金から差し引ける額', '公的年金等控除'],
    selfmed: ['市販薬の特例', 'セルフメディケーション税制'],
    payee: ['病院・薬局の名前', '病院・薬局などの名称'],
    patient: ['だれの分', '医療を受けた人'],
    kc: ['国の申告書作成ページ', '確定申告書等作成コーナー'],
    nencho: ['会社でする年末の手続き', '年末調整'],
    kiso: ['だれでも引ける額', '基礎控除'],
    shushi: ['売上と経費のまとめ', '収支内訳書']
  };
  function term(key) { const t = TERMS[key]; if (!t) return ''; return SN.util.esc(t[0]) + '<small class="off" title="国の書類での言い方">（' + SN.util.esc(t[1]) + '）</small>'; }
  SN.steps = { ROLE_LABEL, ROLE_HELP, TABS, BY_ROLE, visibleTabs, steps, next, TERMS, term };
})(typeof globalThis !== 'undefined' ? globalThis : this);
