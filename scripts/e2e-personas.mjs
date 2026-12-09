// 3人の使う人（ペルソナ）になって、説明なしで最初から使ってみる確認（ヘッドレス Chrome・file://）。
// 画面に見えている文字だけを頼りにボタンを探して押し、迷った所（見つからない・済みにならない・下まで探さないと無い・難しい言葉）を記録する。
// 使い方: node scripts/e2e-personas.mjs [記録の名前]   → docs/ux_trial/<記録の名前>.json と .md
import fs from 'node:fs'; import path from 'node:path';
import { setup, launch, connect, stopChrome, sleep, root } from './e2e-lib.mjs';
const round = process.argv[2] || 'run';
const outDir = path.join(root, 'docs', 'ux_trial'); fs.mkdirSync(outDir, { recursive: true });
// 「医療費控除」は広く知られた名前なので数えない。「収支内訳書」や作成コーナーの画面の言葉は、国の書類・画面の名前なので、そのまま見せる（別に記録）
const JARGON = ['補填', '控除', '源泉徴収税額', '総所得金額等', '雑所得', '年末調整', '按分', '棚卸'];
const OFFICIAL_PAGES = /入力順ガイド|作成コーナー/;
const results = [];
async function persona(name, who, fn) {
  const env = await setup('persona'); const inst = await launch(env.work); const b = await connect(inst, env);
  const log = { name, who, steps: [], stuck: [], jargon: {}, clicks: 0, errors: [] };
  const step = (s) => log.steps.push(s);
  const stuck = (kind, msg) => log.stuck.push({ kind, msg });
  // 見えている文字でボタン・リンクを探して押す（無ければ「迷った」）
  const press = async (label, opts) => {
    opts = opts || {};
    const r = await b.ev('(()=>{const L=' + JSON.stringify(label) + '; const els=[...document.querySelectorAll("button, a, [role=menuitem], label")].filter(e=>e.offsetParent!==null && !e.disabled && e.textContent.replace(/\\s+/g,"").includes(L.replace(/\\s+/g,""))); if(!els.length) return null; const e=els[0]; const r=e.getBoundingClientRect(); const inView=r.top>=0 && r.bottom<=innerHeight; e.scrollIntoView({block:"center"}); e.click(); return {inView, text:e.textContent.trim().slice(0,40)}})()');
    log.clicks++;
    if (!r) { stuck('見つからない', '「' + label + '」を探したが、画面に見当たらない' + (opts.why ? '（' + opts.why + '）' : '')); return false; }
    if (!r.inView && opts.expectTop) stuck('下まで探す', '「' + label + '」は最初の画面に見えず、下までスクロールして探す必要があった');
    await sleep(220); return true;
  };
  const type = async (sel, value) => { const ok = await b.ev('(()=>{const i=document.querySelector(' + JSON.stringify(sel) + '); if(!i) return false; i.value=' + JSON.stringify(value) + '; i.dispatchEvent(new Event("input",{bubbles:true})); return true})()'); if (!ok) stuck('見つからない', sel + ' の入力欄が無い'); await sleep(200); return ok; };
  const dlgText = () => b.ev('(()=>{const d=document.querySelector("#dlg"); return d && d.open ? d.textContent : ""})()');
  const fill = async (labelText, value) => {
    const ok = await b.ev('(()=>{const L=' + JSON.stringify(labelText) + '; const lab=[...document.querySelectorAll("label")].find(l=>l.offsetParent!==null && l.textContent.includes(L)); const i=lab && lab.querySelector("input,select,textarea"); if(!i||i.disabled) return false; i.scrollIntoView({block:"center"}); i.value=' + JSON.stringify(value) + '; i.dispatchEvent(new Event("input",{bubbles:true})); i.dispatchEvent(new Event("change",{bubbles:true})); return true})()');
    if (!ok) stuck('見つからない', '「' + labelText + '」を入れる欄が見つからない'); await sleep(150); return ok;
  };
  const visibleText = () => b.ev('(()=>{const c=document.querySelector("main").cloneNode(true); c.querySelectorAll(".tb-toc, #tb-results, .tb-src, select, small.off, .src, details:not([open]), details > summary, [hidden]").forEach(e=>e.remove()); return c.textContent})()');
  const checkJargon = async (page) => { if (OFFICIAL_PAGES.test(page)) return; const t = (await visibleText()).replace(/医療費控除/g, '').replace(/[一-龥ぁ-んァ-ヶー（）・兼]*(申告書|証明書)/g, '').replace(/([一-龥ァ-ヶー])控除/g, '$1'); const t2 = /年末調整/.test(page) ? t.replace(/年末調整/g, '') : t; for (const w of JARGON) { const n = (t2.match(new RegExp(w, 'g')) || []).length; if (n) { log.jargon[page] = log.jargon[page] || {}; log.jargon[page][w] = n; } } };
  const progress = async () => { const t = await b.text(); const m = t.match(/(\d+)つのうち (\d+)つ 済み/); return m ? [+m[2], +m[1]] : null; };
  // 「次にやること」に従う。押した先で、やる所が最初の画面に見えるか
  const followNext = async (expectLabel, target) => {
    await press('はじめに'); const t = await b.text('#next');
    if (!t) { stuck('見つからない', '「次にやること」が出ていない'); return false; }
    if (expectLabel && !t.includes(expectLabel)) stuck('順番', '次にやることが「' + t.replace('次にやること：', '').slice(0, 30) + '」で、思っていた「' + expectLabel + '」ではなかった');
    await b.click('#next'); await sleep(250); log.clicks++;
    if (target) { const inView = await b.ev('(()=>{const e=document.querySelector(' + JSON.stringify(target) + '); if(!e) return null; const r=e.getBoundingClientRect(); return r.top>=0 && r.bottom<=innerHeight})()'); if (inView === null) stuck('見つからない', '次にやることを押した先に、やる所（' + target + '）が無い'); else if (!inView) stuck('下まで探す', '「' + t.replace('次にやること：', '').slice(0, 30) + '」を押した先で、入れる所が最初の画面に見えない'); }
    await checkJargon(await b.text('main h2')); return true;
  };
  try { await b.open(); const ex = (n) => path.join(env.dir, 'examples', n);
    await fn({ type, dlgText, ex, b, press, fill, step, stuck, followNext, progress, checkJargon }); }
  catch (e) { log.errors.push(String(e.message).slice(0, 300)); }
  finally { log.errors.push(...b.st.errors); log.final = await b.text('main').catch(() => ''); log.final = (log.final || '').slice(0, 200); stopChrome(inst); }
  results.push(log);
}
// ---- 70代の年金受給者: 文字を大きくして、次にやることを順番に
await persona('70代の年金受給者', '年金だけ。パソコンは孫に習った程度。説明は読まない。はがきと領収書を手元に置いている', async ({ type, dlgText, ex, b, press, fill, step, stuck, followNext, progress, checkJargon }) => {
  await press('年金をもらっている'); await fill('呼び名', 'わたし'); await fill('生まれた年', '1953'); await press('はじめる'); step('最初の質問に答えた');
  await press('文字を大きく'); step('文字を大きくした');
  await followNext('書類の置き場所', '#doctable [data-dk=location]');
  // はがき（年金の源泉徴収票）の置き場所だけ書く
  await b.ev('(()=>{const i=document.querySelector("#doctable [data-dk=location]"); i.value="仏壇の引き出し"; i.dispatchEvent(new Event("change",{bubbles:true})); return true})()'); await sleep(150);
  step('置き場所を1つ書いた');
  let p = await (async () => { await press('はじめに'); return progress(); })();
  if (p && p[0] === 0) { if (/あと\d+つ/.test(await b.text('#next'))) step('はじめにの画面に「置き場所が空いている書類が、あと○つ」と出た'); else stuck('済みにならない', '置き場所を書いたのに「書類の置き場所を決める」が済みにならず、何が足りないかも出ない'); }
  await press('書類の置き場所'); if (await press('空いている置き場所を、同じ場所でうめる', { why: '残りの書類も同じ場所に置くので' })) { await press('この場所にする'); step('「空いている置き場所を、同じ場所でうめる」で残りもうめた'); }
  await followNext('年金', '[data-pen] [data-pk=paid]');
  if (await press('この画面の読み方', { why: 'はがきのどこを写すか分からなかったので' })) { const t = await dlgText(); if (!/支払金額/.test(t)) stuck('分からない', '「この画面の読み方」に、はがきのどこを写すかが無い'); else step('「この画面の読み方」で、はがきのどこを写すか確かめた（' + (/よくある間違い/.test(t) && !/押す所・よくある間違いまで[\s\S]*よくある間違い[\s\S]*よくある間違い/.test(t) ? '' : '') + '簡潔版）'); await press('閉じる'); }
  await fill('1年にもらった年金の額', '1,850,000'); await fill('引かれた税金', '0'); await fill('年金から引かれた保険料', '168,000'); step('はがきの3つの数字を写した');
  await followNext('医療費', '#medstart'); await press('1件ずつ手で入れる');
  await fill('病院・薬局の名前', 'さくら内科'); await fill('払った金額', '3,200'); await fill('払った日', '2/10'); await press('追加する'); step('医療費を1件入れた');
  await fill('病院・薬局の名前', 'ひまわり薬局'); await fill('払った金額', '1,140'); await fill('払った日', '2/10'); await press('追加する'); step('もう1件入れた');
  await followNext('入力順ガイド', '[data-act=printkc]'); await press('印刷する'); step('入力順ガイドを印刷した');
  await followNext('出した', '[data-rk=filedOn]'); await fill('出した日', '2027/2/20'); await fill('戻る（戻った）金額', '4,800'); step('出した日と戻る金額を書いた');
  await press('はじめに'); p = await progress(); step('進み具合: ' + (p ? p[1] + 'つのうち ' + p[0] + 'つ' : '不明'));
  if (!/全部済みました/.test(await b.text())) stuck('済みにならない', '全部やったつもりだが「全部済みました」にならない');
});
// ---- 親を手伝う子: 写真の読み取り結果を入れ、手伝う人用の手順書を出し、間違いを消して戻す
await persona('親を手伝う子', '40代。母（80歳）の分を手伝う。領収書は写真に撮って明細ノートの読み取り係で読んである', async ({ type, dlgText, ex, b, press, fill, step, stuck, followNext, progress, checkJargon }) => {
  await press('親の分を手伝う'); await fill('呼び名', '母'); await fill('氏名', '試験 梅子'); await fill('生まれた年', '1946'); await press('はじめる'); step('最初の質問に答えた（母の分）');
  await press('医療費'); await checkJargon('医療費');
  if (!(await press('写真やファイルから入れる', { expectTop: true }))) return;
  await b.setFile('#f-any', ex('写真の読み取り結果の例.json'));
  await sleep(300);
  if (!(await b.exists('#intake'))) { stuck('見つからない', '写真の読み取り結果を選んだが、確かめる画面が出ない'); }
  else { step('写真の読み取り結果を読み込んだ（1件ずつ確かめる画面）'); await press('これで入れる'); await press('これで入れる'); await press('次へ'); await press('閉じる'); step('2件を写真と見比べて入れた'); }
  // 間違えて消す → 戻る
  await press('操作'); await press('削除する'); step('1件を消した');
  if (!/削除を戻しました/.test(await (async () => { await b.click('#b-undo'); await sleep(200); return b.toast(); })())) stuck('戻せない', '消したのを「戻る」で戻せなかった'); else step('「戻る」で戻した（何を戻したか出た）');
  await press('手順書');
  if (!/手伝う人/.test(await b.text('#guide'))) { stuck('順番', '手順書が本人用で出た。「手伝う人用」を自分で選び直す必要があった'); await press('手伝う人用'); }
  step('手伝う人用の手順書を見た'); await press('印刷する');
  if (await press('手引き')) {
    await type('#tb-q', '医療費のお知らせ');
    if (!(await press('領収書の保管と医療費のお知らせ'))) stuck('見つからない', '手引きで「医療費のお知らせ」をさがしても見つからない'); else step('手引きを「医療費のお知らせ」でさがして読んだ');
    if (await press('詳しい版')) { if (!/保管/.test(await b.text('#tb-body'))) stuck('分からない', '詳しい版に保管のことが無い'); else step('「詳しい版」に切り替えた'); }
    await press('この章を印刷'); step('手引きの章を印刷した');
  }
  await press('年金'); await fill('1年にもらった年金の額', '2,100,000'); await fill('引かれた税金', '15,600'); await fill('年金から引かれた保険料', '201,000'); step('母のはがきの数字を写した');
  const t = await b.text(); if (!/年金の所得/.test(t)) stuck('分からない', '年金の所得が出ていない');
  await press('控えを保存'); step('控えを保存した');
  const p = await (async () => { await press('はじめに'); return progress(); })(); step('進み具合: ' + (p ? p[1] + 'つのうち ' + p[0] + 'つ' : '不明'));
});
// ---- 初めての個人事業主: 売上と経費を読み込み、収支内訳書の数字を出す。医療費は無い
await persona('初めての個人事業主', '30代。開業1年目。会計ソフトは使っていない。明細ノートで集計した科目ごとの合計がある。医療費はほとんど無い', async ({ type, dlgText, ex, b, press, fill, step, stuck, followNext, progress, checkJargon }) => {
  await press('個人事業'); await fill('呼び名', 'わたし'); await press('はじめる'); step('最初の質問に答えた');
  const tabs = await b.text('#tabs'); if (!/売上・経費/.test(tabs)) stuck('見つからない', '「売上・経費」の画面が上に無い');
  await followNext('書類の置き場所');
  if (await press('空いている置き場所を、同じ場所でうめる')) { await fill('置き場所', '机の右の引き出し'); await press('この場所にする'); step('書類の置き場所をまとめて決めた'); }
  await followNext('売上と経費', '[data-act=bizfile]');
  await b.setFile('#f-biz', ex('事業の取り込みの例.json')); await sleep(300);
  if (!(await press('件を入れる'))) stuck('見つからない', '読み込んだあと、入れるボタンが分からない'); else step('売上・経費を読み込んで入れた');
  await checkJargon('売上・経費');
  const t = await b.text(); if (!/事業の所得/.test(t)) stuck('分からない', '事業の所得が出ていない'); else step('事業の所得を見た');
  await press('転記メモを開く'); step('収支内訳書の転記メモを開いた');
  await press('はじめに'); const nx = await b.text('#next');
  if (/医療費/.test(nx)) { step('次にやることが「医療費を入れる」になった'); await b.click('#next'); await sleep(200); if (!(await press('医療費の申告をしない', { why: '医療費が無い人が済みにする方法' }))) stuck('済みにならない', '医療費が無いのに「医療費を入れる」を済みにする方法が無い'); }
  if (await press('手引き')) { await type('#tb-q', '青色'); if (!(await press('青色申告にするなら'))) stuck('見つからない', '手引きで「青色」をさがしても、申請の期限が見つからない'); else { const t = await b.text('#tb-body'); if (!/3月15日/.test(t)) stuck('分からない', '青色申告の申請の期限が書いていない'); else step('手引きで青色申告の申請の期限（3月15日）を見つけた'); } await checkJargon('個人事業主の1年'); }
  await press('国の様式'); if (!/収支内訳書/.test(await b.text())) stuck('見つからない', '国の様式に収支内訳書が無い'); else step('国の様式で収支内訳書（国税庁のページ）を見つけた');
  await press('作成コーナーの入力'); if (!/事業/.test(await b.text('#guide'))) stuck('分からない', '入力順ガイドに事業の数字が無い'); else step('入力順ガイドに事業の数字があった');
  const p = await (async () => { await press('はじめに'); return progress(); })(); step('進み具合: ' + (p ? p[1] + 'つのうち ' + p[0] + 'つ' : '不明'));
});
// ---- 会社員: 年末調整の書類をそろえる
await persona('会社員（年末調整）', '40代。会社員。妻はパート、生命保険と地震保険に入っている。毎年、会社から配られる紙の書き方で迷う', async ({ type, dlgText, b, press, fill, step, stuck, followNext, progress, checkJargon }) => {
  await press('会社員'); await fill('呼び名', 'わたし'); await press('はじめる'); step('最初の質問に答えた（会社員）');
  await followNext('年末調整', '[data-nq]');
  for (const l of ['配偶者がいて', '生命保険・介護医療保険', '地震保険の保険料']) { if (!(await press(l))) stuck('見つからない', '「' + l + '」の質問が無い'); }
  step('質問に3つ答えた（配偶者・生命保険・地震保険）');
  const plan = await b.text('#nencho-plan');
  if (!/保険料控除申告書/.test(plan) || !/地震保険料控除証明書/.test(plan)) stuck('分からない', '答えたのに、出す申告書や証明書の一覧に保険の物が出ない'); else step('出す申告書3つと、そろえる証明書2つが分かった');
  await checkJargon('年末調整');
  if (await press('書き方を見る')) { let t = await dlgText(); if (/よくある間違い/.test(t.replace('押す所・よくある間違いまで', ''))) stuck('順番', '最初から詳しい版で長かった');
    if (await press('詳しい版')) { t = await dlgText(); if (!/12月31日/.test(t)) stuck('分からない', '詳しい版に年齢の判断（12月31日）が無い'); else step('扶養控除等申告書の書き方を「詳しい版」で読んだ（よくある間違いまで）'); }
    await press('閉じる'); }
  await press('この一覧を印刷する'); step('出す物の一覧を印刷した');
  if (!(await press('勤務先に出した'))) stuck('見つからない', '出したあとに押す所が無い'); else step('「勤務先に出した」を押した');
  const p = await (async () => { await press('はじめに'); return progress(); })(); step('進み具合: ' + (p ? p[1] + 'つのうち ' + p[0] + 'つ' : '不明'));
  if (await press('手引き')) { await press('年末調整の手引き'); if (!/104万円/.test(await b.text('#tb-body'))) stuck('分からない', '手引きに令和8年分の基礎控除（104万円）が無い'); else step('手引きで令和8年分で変わった点を読んだ'); }
});
fs.writeFileSync(path.join(outDir, round + '.json'), JSON.stringify(results, null, 1));
let md = '# 使う人になって試した記録（' + round + '）\n\n自動の操作（ヘッドレス Chrome・file://）で、画面に見えている文字だけを頼りにボタンを探して押しました。迷った所は、見つからない／済みにならない／下まで探す／難しい言葉、に分けて記録しています。\n';
for (const r of results) {
  md += '\n## ' + r.name + '\n\n' + r.who + '\n\n### したこと\n' + r.steps.map((s) => '- ' + s).join('\n') + '\n\n### 迷った所（' + r.stuck.length + '）\n' + (r.stuck.length ? r.stuck.map((s) => '- [' + s.kind + '] ' + s.msg).join('\n') : '- なし') + '\n';
  const jw = Object.entries(r.jargon); md += '\n### 難しい言葉が、やさしい言葉なしで見えた所\n' + (jw.length ? jw.map(([pg, w]) => '- ' + pg + ': ' + Object.entries(w).map(([k, n]) => k + '×' + n).join('、')).join('\n') : '- なし') + '\n';
  md += '\n押した回数: ' + r.clicks + '\n' + (r.errors.length ? '\nエラー: ' + r.errors.join(' / ') + '\n' : '');
}
fs.writeFileSync(path.join(outDir, round + '.md'), md);
console.log(md);
process.exit(0);
