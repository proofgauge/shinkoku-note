// 配布 zip を展開して、file:// で 申告ノート.html をヘッドレス Chrome で実際に操作する確認（CDP直接・依存なし）。
// 使い方: npm run release && node scripts/e2e.mjs
//  - 日本語・空白を含む場所に展開して file:// で開く／外部への通信が1件も起きないこと（Network のログ ＋ CSP）
//  - 最初の質問・次にやること・番号を伏せる・1件ずつ確かめる取り込み・右クリック（長押し・Shift+F10）・戻る/進む・ゴミ箱・前の状態・
//    ファイルへの自動保存・合わせる/入れ替える・鍵・閉じる前の確認・国の様式・入力順ガイド・売上と経費
//  - 書き出し（xlsx・.ics・JSON）を本当にダウンロードして中身を検査し、画面写真を docs/screenshots/ に保存する
import fs from 'node:fs'; import path from 'node:path';
import { setup, launch, connect, stopChrome, reporter, sleep, SN, root } from './e2e-lib.mjs';
const env = await setup('e2e'); const { ok, done } = reporter();
const outDir = path.join(root, 'tests', 'e2e-out'); fs.rmSync(outDir, { recursive: true, force: true }); fs.mkdirSync(outDir, { recursive: true });
for (const f of fs.readdirSync(path.join(root, 'docs', 'screenshots'))) if (f.endsWith('.png')) fs.unlinkSync(path.join(root, 'docs', 'screenshots', f));
let inst = null;
try {
  inst = await launch(env.work); const b = await connect(inst, env); const { ev, click, setVal, check, text, tab, shot, J } = b;
  const V = (expr) => ev('(()=>{const v=SNApp.V; const f=SN.model.filing(v,SNApp.Y,SNApp.P,false); return ' + expr + '})()');
  const stored = () => ev('localStorage.getItem("shinkoku-note.v1")||""');
  // ===== 1. 開く・外へ出ない =====
  await b.open();
  ok('file:// で開ける（日本語・空白入りの場所）', (await ev('location.protocol')) === 'file:' && /あなたに近いものを1つ選んでください/.test(await text()));
  ok('最初の画面: 質問は1つ（4つの大きなボタン）', (await ev('document.querySelectorAll("[data-role]").length')) === 4);
  ok('最初の画面でも「戻る」「進む」が上にあり、灰色（押せない）', await ev('document.querySelector("#b-undo").disabled && document.querySelector("#b-redo").disabled && /戻る/.test(document.querySelector("#b-undo").textContent) && /進む/.test(document.querySelector("#b-redo").textContent)'));
  await shot('01-最初の質問');
  const attempts = await ev('(async()=>{const r={};' +
    'r.fetch = await fetch("https://example.com/?n=x").then(()=>"sent").catch(()=>"blocked");' +
    'r.post = await fetch("https://example.com/",{method:"POST",body:"x"}).then(()=>"sent").catch(()=>"blocked");' +
    'r.img = await new Promise(res=>{const i=new Image(); i.onload=()=>res("sent"); i.onerror=()=>res("blocked"); i.src="https://example.com/p.png"; setTimeout(()=>res("blocked"),1500)});' +
    'r.xhr = await new Promise(res=>{try{const x=new XMLHttpRequest(); x.open("GET","https://example.com/"); x.onload=()=>res("sent"); x.onerror=()=>res("blocked"); x.send()}catch(e){res("blocked")}});' +
    'r.ws = await new Promise(res=>{try{const w=new WebSocket("wss://example.com/"); w.onopen=()=>res("sent"); w.onerror=()=>res("blocked"); setTimeout(()=>res("blocked"),1500)}catch(e){res("blocked")}});' +
    'return r})()');
  await sleep(300);
  ok('外部への送信（fetch / POST / 画像 / XHR / WebSocket）は、すべて失敗する', Object.values(attempts).every((x) => x === 'blocked'), J(attempts));
  ok('Chrome が外部への要求を CSP で止めた（応答を受け取ったものは0件）', b.external().length > 0 && b.external().every((r) => b.st.failed.get(r.id) === 'csp' && !b.st.responded.has(r.id)));
  const extBefore = b.external().length;
  // ===== 2. 最初の質問 → はじめに（次にやること） =====
  await click('[data-role=pension]'); await sleep(150);
  ok('「年金をもらっている」を選ぶと、名前と生まれた年だけを聞く', await b.exists('#w-label') && await b.exists('#w-birth'));
  await setVal('#w-label', '母'); await setVal('#w-name', '検証 花子'); await setVal('#w-birth', '1952'); await click('[data-act=start]'); await sleep(250);
  ok('はじめに: 大きな「次にやること」ボタンと「○つのうち○つ済み」', /次にやること：/.test(await text('#next')) && /5つのうち 0つ 済み/.test(await text()));
  ok('立場に合わない画面は出さない（年金の人に「売上・経費」「年末調整で済む？」は出ない）', !/売上・経費|年末調整で済む/.test(await text('#tabs')) && /年金/.test(await text('#tabs')));
  await shot('02-はじめに（次にやること）');
  await click('#next'); await sleep(150);
  ok('「次にやること」を押すと、その画面へ（書類の置き場所）', /書類の置き場所/.test(await text('main h2')));
  // ===== 3. 戻る・進む =====
  await tab('settings'); await setVal('#np-label', '父'); await setVal('#np-name', '検証 太郎'); await click('[data-act=addperson]'); await sleep(150);
  ok('変更すると「戻る」が押せるようになる', await ev('!document.querySelector("#b-undo").disabled'));
  await click('#b-undo'); await sleep(200);
  ok('「戻る」: 家族の追加が消え、何を戻したか知らせる', !/検証 太郎/.test(await ev('document.querySelector("#ptable").innerHTML')) && /父さんの追加を戻しました/.test(await b.toast()), await b.toast());
  ok('戻したあと「進む」が押せる', await ev('!document.querySelector("#b-redo").disabled'));
  await click('#b-redo'); await sleep(200);
  ok('「進む」: もう一度追加される', /検証 太郎/.test(await ev('document.querySelector("#ptable").innerHTML')) && /やり直しました/.test(await b.toast()));
  await ev('document.activeElement && document.activeElement.blur(); document.body.focus(); true');
  await b.key('z', { ctrl: true, code: 'KeyZ', vk: 90 });
  ok('Ctrl+Z でも戻る', !/検証 太郎/.test(await ev('document.querySelector("#ptable").innerHTML')));
  await b.key('y', { ctrl: true, code: 'KeyY', vk: 89 });
  ok('Ctrl+Y で進む', /検証 太郎/.test(await ev('document.querySelector("#ptable").innerHTML')));
  ok('「戻る」「進む」は画面を変えても同じ場所（上の帯）にある', await ev('(()=>{const a=document.querySelector("#b-undo").getBoundingClientRect(); document.querySelector("#tabs [data-tab=medical]").click(); const c=document.querySelector("#b-undo").getBoundingClientRect(); return Math.abs(a.top-c.top)<2 && Math.abs(a.left-c.left)<2 && getComputedStyle(document.querySelector("#top")).position==="sticky"})()'));
  // ===== 4. 医療費と番号を伏せる =====
  await tab('medical');
  await setVal('#m-payee', 'ひかり薬局', 'input');
  ok('名前から区分を自動で選ぶ（薬局→医薬品購入）', await ev('document.querySelector("input[name=m-cat][value=drug]").checked'));
  await setVal('#m-paid', '1,230'); await setVal('#m-date', '3/5'); await click('[data-act=addmed]'); await sleep(200);
  ok('1件ずつ追加できる（3/5 → 2026-03-05）', /2026-03-05/.test(await text('#medlist')) && /1,230円/.test(await text('#medlist')));
  await setVal('#m-payee', 'みどり内科'); await setVal('#m-paid', '2000'); await setVal('#m-note', '受付でマイナンバー 123456789018 を確認'); await sleep(100);
  ok('マイナンバーらしき番号は、書いたその場で伏せる（止めない）', (await ev('document.querySelector("#m-note").value')) === '受付でマイナンバー ＊＊＊＊＊＊＊＊＊＊＊＊ を確認' && /伏せました/.test(await text('.gmsg')));
  await click('[data-act=addmed]'); await sleep(200);
  ok('伏せたまま保存される（元の番号はどこにも残らない）', !(await stored()).includes('123456789018') && (await stored()).includes('＊＊＊＊＊＊＊＊＊＊＊＊'));
  await tab('settings');
  ok('設定: 番号を伏せる（3種類 × 4つの選び方、1行の説明つき）', (await ev('document.querySelectorAll("[data-mask-type]").length')) === 3 && (await ev('document.querySelector("[data-mask-type=card]").options.length')) === 4 && /クレジットカード/.test(await text('#masking')));
  ok('はじめの設定: マイナンバー=全部、暗証番号=全部、カード番号=下4桁', (await ev('[...document.querySelectorAll("[data-mask-type]")].map(s=>s.value).join()')) === 'all,all,keep4');
  await setVal('[data-mask-type=mynumber]', 'keep4'); await sleep(150);
  await shot('03-設定（番号を伏せる）');
  await tab('medical'); await setVal('#m-payee', 'あおば歯科'); await setVal('#m-paid', '3000'); await setVal('#m-note', '個人番号 123456789018'); await click('[data-act=addmed]'); await sleep(200);
  ok('設定を「下4桁を残す」にすると、そのとおりに伏せる（設定はノートのファイルに入る）', (await stored()).includes('個人番号 ＊＊＊＊＊＊＊＊9018') && JSON.parse(await stored()).settings.mask.mynumber === 'keep4');
  await setVal('#m-payee', 'さくら薬局'); await setVal('#m-paid', '500'); await setVal('#m-note', 'カード 4111 1111 1111 1111 で支払い'); await click('[data-act=addmed]'); await sleep(200);
  ok('カード番号は、はじめの設定で下4桁を残す', (await stored()).includes('カード ＊＊＊＊ ＊＊＊＊ ＊＊＊＊ 1111'));
  await setVal('#m-payee', 'こもれび整骨院'); await setVal('#m-paid', '1500'); await setVal('#m-note', '取引番号 123456789018 T1234567890123'); await click('[data-act=addmed]'); await sleep(200);
  ok('取引番号・インボイスの登録番号は伏せない', (await stored()).includes('取引番号 123456789018 T1234567890123'));
  // 貼り付け
  const paste = fs.readFileSync(path.join(env.dir, 'examples', '貼り付けの例.txt'), 'utf8').replace(/^\uFEFF/, '');
  await ev('document.querySelector("#paste").closest("details").open=true; true');
  await setVal('#paste', paste, 'input'); await click('[data-act=readpaste]'); await sleep(200);
  ok('貼り付けたメモを読み取る（4件）', /4件 入れられます/.test(await text('#preview')), await text('#preview'));
  await click('[data-act=commit]'); await sleep(200);
  const nMed = await V('f.medical.length');
  ok('貼り付けを入れると医療費が増える', nMed === 9, String(nMed));
  // ===== 5. 写真の読み取り結果（1件ずつ確かめる） =====
  await b.setFile('#f-any', path.join(env.dir, 'examples', '写真の読み取り結果の例.json')); await sleep(300);
  ok('写真の読み取り結果: 1件ずつ確かめる画面（写真つき）', /3件のうち 1件目/.test(await text('#intake')) && await ev('!!document.querySelector("#intake img")'));
  ok('読み取った候補が入っている（日付・名前・金額）', (await ev('document.querySelector("#i-date").value')) === '2026-05-12' && (await ev('document.querySelector("#i-paid").value')) === '1520' && /みどり内科/.test(await ev('document.querySelector("#i-payee").value')));
  await shot('04-1件ずつ確かめる（写真）');
  await setVal('#i-paid', '1530'); await click('[data-act=intake-ok]'); await sleep(200);
  ok('直してから入れられる（1,520 → 1,530）', (await V('f.medical.some(m=>m.paid===1530)')) && /3件のうち 2件目/.test(await text('#intake')));
  await click('[data-act=intake-ok]'); await sleep(200);
  ok('読めなかった写真は、その旨を出して次へ', /読めませんでした/.test(await text('#intake')));
  await click('[data-act=intake-skip]'); await sleep(150);
  ok('確かめ終わると件数を出す', /2件を入れました/.test(await text('#intake')));
  await click('[data-act=intake-close]'); await sleep(150);
  // Grok の取り込み用JSON → 医療費は1件ずつ、残り（交通費・書類）はまとめて
  await b.setFile('#f-any', path.join(env.dir, 'examples', '取り込み用JSONの例.json')); await sleep(300);
  ok('取り込み用JSON（Grok）も1件ずつ確かめる', /3件のうち 1件目/.test(await text('#intake')));
  for (let i = 0; i < 3; i++) { await click('[data-act=intake-ok]'); await sleep(180); }
  ok('残りの交通費・書類は一覧で入れる', /交通費 1件/.test(await text('#preview')));
  await click('[data-act=commit]'); await sleep(200);
  ok('取り込み用JSONの全部が入る', (await V('f.transport.length')) === 1);
  // ===== 6. 右クリック・長押し・Shift+F10・「操作」ボタン =====
  const firstRow = '#medlist tr[data-row]';
  await b.rightClick(firstRow);
  ok('行の上で右クリックすると、自分のメニュー（分類を直す・だれの分か・複製・削除）', await ev('!document.querySelector("#ctx").hidden') && /分類（区分）を直す/.test(await text('#ctx')) && /だれの分かを変える/.test(await text('#ctx')) && /複製/.test(await text('#ctx')) && /削除/.test(await text('#ctx')));
  await shot('05-右クリックのメニュー');
  const rowId = await ev('document.querySelector(' + J(firstRow) + ').dataset.row.split(":")[1]');
  await click('#ctx [data-m-row=cat]'); await sleep(250);
  ok('「分類を直す」で選ぶ画面が出る', await ev('document.querySelector("#dlg").open') && /区分を直す/.test(await text('#dlg')));
  await ev('document.querySelectorAll("#dlg input[name=c]").forEach(c=>c.checked=c.value==="other"); true'); await b.dlg('ok');
  ok('区分が直る', await V('f.medical.find(m=>m.id===' + J(rowId) + ').cats.other===true'));
  await b.focus(firstRow); await b.key('F10', { shift: true, code: 'F10', vk: 121 });
  ok('Shift+F10 でも同じメニュー（キーボードだけで使える）', await ev('!document.querySelector("#ctx").hidden && document.activeElement.closest("#ctx")!==null'));
  await b.key('Escape', { code: 'Escape', vk: 27 });
  ok('Esc でメニューを閉じ、元の行に戻る', await ev('document.querySelector("#ctx").hidden && document.activeElement.matches("tr[data-row]")'));
  await b.focus(firstRow); await b.key('ContextMenu', { code: 'ContextMenu', vk: 93 });
  ok('メニューキーでも開く', await ev('!document.querySelector("#ctx").hidden'));
  await click('#ctx [data-m-row=dup]'); await sleep(200);
  const n1 = await V('f.medical.length');
  ok('「複製する」', n1 === nMed + 2 + 3 + 1, String(n1));
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await b.longPress('#medlist tr[data-row]:nth-of-type(3)');
  ok('長押し（タッチ）でも同じメニュー', await ev('!document.querySelector("#ctx").hidden'));
  const delDesc = await ev('(()=>{const id=document.querySelector("#ctx")._ctx.row.split(":")[1]; const m=SN.model.filing(SNApp.V,SNApp.Y,SNApp.P).medical.find(x=>x.id===id); return SN.model.describe("medical",m)})()');
  await click('#ctx [data-m-row=delete]'); await sleep(200);
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  ok('「削除」は確かめずにすぐ消え（ゴミ箱へ）、戻し方を知らせる', (await V('f.medical.length')) === n1 - 1 && (await V('v.trash.length')) === 1 && /ゴミ箱で戻せます/.test(await b.toast()));
  await click('#b-undo'); await sleep(200);
  ok('「戻る」で削除を戻し、「○○の削除を戻しました」と出す', (await V('f.medical.length')) === n1 && (await b.toast()) === delDesc + 'の削除を戻しました', await b.toast());
  await click('#medlist [data-ops]'); await sleep(150);
  ok('見えるボタン「操作」からも同じメニュー', await ev('!document.querySelector("#ctx").hidden') && /削除/.test(await text('#ctx')));
  await click('#ctx [data-m-row=who]'); await sleep(250);
  await ev('(()=>{const s=document.querySelector("#dlg select[name=who]"); s.value=[...s.options].find(o=>/父/.test(o.textContent)).value; return true})()'); await b.dlg('ok');
  ok('「だれの分かを変える」', /父/.test(await text('#medlist tr[data-row]')) || (await V('f.medical.some(m=>SN.model.person(v,m.patient).label==="父")')));
  // 選んだ文字を伏せる（入力欄の中）
  await setVal('#m-note', '診察券 0012345'); await ev('(()=>{const e=document.querySelector("#m-note"); e.focus(); e.setSelectionRange(4,11); return true})()');
  await b.rightClick('#m-note');
  ok('入力欄で文字を選んで右クリック →「この番号を伏せる」（全部・下2桁・下4桁・伏せない）', /この番号を全部伏せる/.test(await text('#ctx')) && /下2桁/.test(await text('#ctx')) && /下4桁/.test(await text('#ctx')) && /伏せない/.test(await text('#ctx')));
  await click('#ctx [data-m-mask=keep2]'); await sleep(150);
  ok('選んだ所を下2桁を残して伏せる', (await ev('document.querySelector("#m-note").value')) === '診察券 ＊＊＊＊＊45');
  // 一覧の行の中の文字を選んで、見えるボタン「選んだ文字を伏せる」
  await ev('(()=>{const td=[...document.querySelectorAll("#medlist [data-f=payee]")].find(t=>/こもれび/.test(t.textContent)); const r=document.createRange(); const tn=td.firstChild; r.setStart(tn,0); r.setEnd(tn,4); const s=getSelection(); s.removeAllRanges(); s.addRange(r); document.dispatchEvent(new Event("selectionchange")); return true})()'); await sleep(150);
  await click('[data-act=maskmenu]'); await sleep(150);
  ok('見えるボタン「選んだ文字を伏せる」でも同じメニュー', /伏せる/.test(await text('#ctx')));
  await click('#ctx [data-m-mask=all]'); await sleep(200);
  ok('一覧の行の中で選んだ文字を伏せる', await V('f.medical.some(m=>m.payee==="＊＊＊＊整骨院")'));
  // ===== 7. ゴミ箱・前の状態 =====
  await click('#medlist [data-ops]'); await sleep(100); await click('#ctx [data-m-row=delete]'); await sleep(150);
  await tab('settings');
  ok('設定 → ゴミ箱に、消した物と日時が出る', /ゴミ箱（1件）/.test(await text('#trash')));
  await click('#trash [data-restore]'); await sleep(200);
  ok('ゴミ箱から「戻す」', /ゴミ箱（0件）/.test(await text('#trash')) && /元の場所に戻しました/.test(await b.toast()));
  ok('前の状態の一覧（時刻つき）がある', (await ev('document.querySelectorAll("#snaps [data-snap]").length')) >= 1 && /:/.test(await text('#snaps')));
  const before = await V('f.medical.length');
  const last = await ev('document.querySelectorAll("#snaps [data-snap]").length - 1');
  await click('#snaps [data-snap="' + last + '"]'); await sleep(250);
  ok('「この状態に戻す」で前の状態に戻る（始めたときは医療費0件）', (await V('(f?f.medical.length:0)')) === 0 && /状態に戻しました/.test(await b.toast()));
  await click('#b-undo'); await sleep(200);
  ok('前の状態に戻したのも「戻る」で取り消せる', (await V('f.medical.length')) === before);
  await shot('06-設定（ゴミ箱・前の状態）', true);
  // ===== 8. ファイルへの自動保存 =====
  ok('file:// の Chrome でファイルへの自動保存（File System Access API）が使える', await ev('window.isSecureContext && typeof window.showSaveFilePicker==="function"'));
  await ev('window.__writes=[]; window.showSaveFilePicker=async()=>({name:"申告ノート.json", queryPermission:async()=>"granted", createWritable:async()=>({write:async(d)=>{window.__writes.push(d)}, close:async()=>{}})}); true');
  await click('[data-act=choosefile]'); await sleep(400);
  ok('保存するファイルを選ぶと、すぐ書き込む', (await ev('window.__writes.length')) >= 1 && /申告ノート\.json」に自動保存/.test(await text('#savestate')));
  const w0 = await ev('window.__writes.length');
  await tab('medical'); await setVal('#m-payee', 'ふたば眼科'); await setVal('#m-paid', '2400'); await click('[data-act=addmed]'); await sleep(500);
  ok('変えるたびに、そのファイルへ自動で保存する', (await ev('window.__writes.length')) > w0 && /ふたば眼科/.test(await ev('window.__writes[window.__writes.length-1]')));
  await tab('settings'); await click('[data-act=stopfile]'); await sleep(150);
  await ev('delete window.showSaveFilePicker; window.showSaveFilePicker=undefined; true'); await b.tab('settings');
  ok('使えないブラウザでは、やさしい案内と「控えを保存」ボタン', /自動保存が使えません/.test(await text('#filesave')) && await b.exists('#filesave [data-act=backup]'));
  await tab('medical'); await setVal('#m-payee', 'ふたば眼科'); await setVal('#m-paid', '800'); await click('[data-act=addmed]'); await sleep(250);
  ok('上の帯に、最後に保存した時刻と「控えを保存」', /ファイルの控え/.test(await text('#savestate')) && /変更あり/.test(await text('#savestate')) && await b.exists('#savestate [data-act=backup]'));
  ok('保存していない変更があると、閉じる前に確かめる（beforeunload）', await ev('(()=>{const e=new Event("beforeunload",{cancelable:true}); window.dispatchEvent(e); return e.defaultPrevented})()'));
  await click('#savestate [data-act=backup]');
  const jf = await b.waitFile((f) => f.endsWith('.json'));
  ok('「控えを保存」で1クリックでダウンロード', !!jf);
  ok('控えを保存したあとは、閉じても確かめない', await ev('(()=>{const e=new Event("beforeunload",{cancelable:true}); window.dispatchEvent(e); return !e.defaultPrevented})()'));
  const jt = jf ? fs.readFileSync(jf, 'utf8') : ''; if (jf) fs.copyFileSync(jf, path.join(outDir, 'e2e-保存.json'));
  ok('保存したファイルに元の番号が入っていない', jt && !/123456789018(?!\d)/.test(jt.replace('取引番号 123456789018', '')) && !/4111 1111 1111 1111/.test(jt));
  // ===== 9. 別のノートを開く（合わせる・入れ替える） =====
  const other = SN.model.newVault(); const op = SN.model.addPerson(other, { label: '母', name: '検証 花子' }); SN.model.addMedical(other, 2026, op.id, { patient: op.id, payee: 'べつの病院', paid: 7000, date: '2026-09-09' }); other.settings.filer = op.id; other.settings.year = 2026;
  const otherPath = path.join(env.work, 'べつのノート.json'); fs.writeFileSync(otherPath, JSON.stringify(other));
  const m0 = await V('f.medical.length');
  await b.setFile('#f-json', otherPath); await sleep(300);
  ok('別のノートを開く前に聞く（合わせる・入れ替える・やめる）', await ev('document.querySelector("#dlg").open') && /合わせる/.test(await text('#dlg-btns')) && /入れ替える/.test(await text('#dlg-btns')));
  await shot('07-別のノートを開く');
  await b.dlg('merge');
  ok('「合わせる」: いまのノートに足す', (await V('f.medical.length')) === m0 + 1);
  await b.setFile('#f-json', otherPath); await sleep(300); await b.dlg('replace');
  ok('「入れ替える」: ファイルの中身になる', (await V('f.medical.length')) === 1);
  await click('#b-undo'); await sleep(200);
  ok('入れ替えも「戻る」で元に戻せる', (await V('f.medical.length')) === m0 + 1);
  ok('開く前の状態も「前の状態」に取ってある', /開く前/.test(await ev('localStorage.getItem("shinkoku-note.snapshots")')));
  // ===== 10. 医療費控除・国の様式・入力順ガイド =====
  await tab('pension');
  await setVal('[data-pen] [data-pk=paid]', '1990000'); await setVal('[data-pen] [data-pk=withheld]', '12500'); await setVal('[data-pen] [data-pk=socIns]', '188000'); await sleep(150); await tab('pension');
  ok('年金の所得を計算（65歳以上・1,990,000円 → 890,000円）', /890,000円/.test(await text()) && /公的年金等控除/.test(await text()));
  await shot('08-年金');
  await tab('medical');
  ok('医療費の画面に、1年の所得の合計（目安）と差し引ける額', /1年の所得の合計/.test(await text()) && /890,000円/.test(await text()) && /医療費で差し引ける額/.test(await text()));
  await click('[data-act=xlsx]'); const xf = await b.waitFile((f) => f.endsWith('.xlsx'));
  ok('医療費集計フォーム（xlsx）がダウンロードされる', !!xf);
  if (xf) { const p = await SN.medical.parseForm(new Uint8Array(fs.readFileSync(xf))); const exp = await ev('SN.medical.totals(SNApp.V,SNApp.Y,SNApp.P).paid'); ok('xlsx を読み戻すと画面の合計と同じ', p.version === 'Ver.3.1' && p.rows.reduce((a, r) => a + r.paid, 0) === exp); fs.copyFileSync(xf, path.join(outDir, 'e2e-医療費集計フォーム.xlsx')); }
  await ev('document.querySelector("#q-payee").closest("details").open=true; true');
  await setVal('#q-payee', 'ひかり薬局'); await setVal('#q-drug', 'かぜ薬'); await setVal('#q-paid', '15800'); await click('[data-act=addsm]'); await sleep(200);
  await check('[data-eff=tokutei]', true); await setVal('#q-issuer', 'みどり市'); await sleep(150);
  ok('市販薬の特例: 差し引ける額（15,800 − 12,000 ＝ 3,800円）と、どちらか一方だけの説明', /3,800円/.test(await text()) && /どちらか一方だけ/.test(await text()));
  await click('[data-act=smform]'); await sleep(200);
  ok('セルフメディケーション税制の明細書（国税庁の様式）を印刷用に開く', (await ev('window.__opened.length')) === 1 && /^blob:/.test(await ev('window.__opened[0]')));
  const smHTML = await ev('SN.forms.selfmedHTML(SNApp.V,SNApp.Y,SNApp.P,"x")');
  ok('明細書には出典（国税庁ホームページを加工して作成）と入れた数字', /出典：国税庁ホームページ/.test(smHTML) && /15,800/.test(smHTML) && /検証 花子/.test(smHTML));
  await tab('forms');
  ok('国の様式: 同梱2つ（医療費集計フォーム・セルフメディケーション税制の明細書）と、国税庁のページへ2つ', (await ev('[...document.querySelectorAll("main .card h3")].filter(h=>/数字を入れて出せます/.test(h.textContent)).length')) === 2 && (await ev('[...document.querySelectorAll("main .card h3")].filter(h=>/国税庁のページから/.test(h.textContent)).length')) === 2 && /変更不可/.test(await text()));
  await shot('09-国の様式');
  await tab('kc');
  ok('作成コーナーの入力順ガイド: 画面の順番と、あなたの数字（年金の支払金額）', /公的年金等の入力/.test(await text('#guide')) && /1,990,000円/.test(await text('#guide')) && /令和7年分/.test(await text('#guide')));
  await click('[data-act=printkc]'); await sleep(150);
  ok('印刷すると「済み」になり、はじめにの進み具合が増える', (await ev('window.__printed')) >= 1 && (await V('f.guidePrinted')) === true);
  await shot('10-作成コーナーの入力順ガイド', true);
  // ===== 11. 鍵 =====
  await tab('result'); await click('[data-act=lock]'); await sleep(200);
  ok('「提出済みにして鍵をかける」: 上に帯が出る', /鍵がかかっています/.test(await text('#lockbar')));
  await tab('medical');
  ok('鍵がかかると入力欄とボタンが押せない', await ev('document.querySelector("#m-payee").disabled && document.querySelector("[data-act=addmed]").disabled && document.querySelector("#medlist [data-ops]").disabled'));
  const lockedN = await V('f.medical.length');
  await ev('SN.app.mutate("テスト",()=>{SN.model.filing(SNApp.V,SNApp.Y,SNApp.P).medical.length=0}); true');
  ok('鍵がかかった年は、変更そのものを受け付けない', (await V('f.medical.length')) === lockedN && /鍵がかかっています/.test(await b.toast()));
  await shot('11-鍵（提出済み）');
  await click('#lockbar [data-act=unlock]'); await sleep(150);
  ok('鍵を外すと、また直せる', await ev('!document.querySelector("#m-payee").disabled') && !(await text('#lockbar')));
  // ===== 12. 売上・経費（設定ですべての画面を出す） =====
  await tab('settings'); await check('#showall', true); await sleep(150);
  ok('「すべての画面を出す」で、隠していた画面も出る', /売上・経費/.test(await text('#tabs')));
  await tab('business'); await b.setFile('#f-biz', path.join(env.dir, 'examples', '事業の取り込みの例.json')); await sleep(300);
  ok('事業の売上・経費を読み込める（business ブロック）', /事業の売上・経費/.test(await text('#preview')));
  await click('[data-act=commit]'); await sleep(200);
  ok('収支内訳書の欄に振り分け、所得を出す（3,612,000 − 1,114,000 ＝ 2,498,000円）', /2,498,000円/.test(await text()) && /通信費/.test(await text()), (await text()).slice(0, 600));
  await click('[data-act=shushimemo]'); await sleep(150);
  ok('収支内訳書の転記メモ（国税庁の様式ではない）を開く', (await ev('window.__opened.length')) === 2);
  await shot('12-売上と経費', true);
  // ===== 13. 見やすさ・キーボード =====
  await click('#b-big'); await sleep(150);
  ok('「文字を大きく」で全体の文字が大きくなる', await ev('document.documentElement.classList.contains("big") && parseFloat(getComputedStyle(document.documentElement).fontSize)>=24'));
  await tab('home'); await shot('13-文字を大きく'); await click('#b-big'); await sleep(100);
  ok('ボタンは大きい（高さ44px以上）', await ev('[...document.querySelectorAll("main .btn:not(.small)")].every(b=>b.getBoundingClientRect().height>=44)'));
  ok('すべての操作はボタン（キーボードで届く）', await ev('[...document.querySelectorAll("[data-act],[data-ops],[data-tab]")].every(e=>e.tagName==="BUTTON"||e.tagName==="A")'));
  await send0(b);
  // ===== 14. 練習用の家族と写真 =====
  await tab('settings'); await click('[data-act=demo]'); await sleep(300);
  ok('練習用の家族: 去年の結果（11,800円）', /11,800円/.test(await text()) && /試験 梅子さんの 令和8年分/.test(await text()));
  await shot('14-はじめに（練習用の家族）');
  await tab('medical'); await shot('15-医療費（練習用の家族）', true);
  ok('練習用の家族: 医療費合計 169,010円', /169,010円/.test(await text('#med-total')));
  await tab('docs'); await shot('16-書類の置き場所');
  await tab('schedule'); await shot('17-届く時期');
  await tab('guides'); await shot('18-手順書');
  await b.send('Emulation.setDeviceMetricsOverride', { width: 420, height: 900, deviceScaleFactor: 1, mobile: true }); await tab('home'); await shot('19-スマホ幅'); await b.send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 900, deviceScaleFactor: 1, mobile: false });
  // ===== 15. 手引き（簡潔版・詳しい版）・この画面の読み方・年末調整 =====
  const mode = () => ev('SNApp.V.settings.guideDetail');
  await tab('medical');
  ok('各画面に「この画面の読み方」ボタン（見出しのすぐ下）', await ev('(()=>{const b=document.querySelector("#howto"); return !!b && b.previousElementSibling===null || (b && b.closest("p").previousElementSibling.tagName==="H2")})()'));
  let allTabs = true; for (const t of await ev('[...document.querySelectorAll("#tabs [data-tab]")].map(b=>b.dataset.tab)')) { await tab(t); if (!(await b.exists('#howto'))) { allTabs = false; break; } }
  ok('どの画面にも「この画面の読み方」がある', allTabs);
  await tab('medical'); await click('#howto'); await sleep(200);
  ok('「この画面の読み方」で、その画面の説明が開く（画面はそのまま）', (await ev('document.querySelector("#dlg").open')) && /「医療費」の画面/.test(await text('#dlg')) && (await ev('SNApp.V && document.querySelector("#med-total")!==null')));
  ok('最初は「簡潔版」（よくある間違いは出ない）', (await mode()) === 'short' && !(await b.exists('#dlg .tb-miss')));
  await click('#dlg [data-mode=long]'); await sleep(150);
  ok('ワンタップで「詳しい版」に切り替わる（よくある間違い・こんなときは）', /よくある間違い/.test(await text('#dlg')) && /こんなときは/.test(await text('#dlg')) && (await mode()) === 'long');
  await shot('22-この画面の読み方（詳しい版）');
  await sleep(300); ok('選んだ版を覚えている（保存される）', /"guideDetail":"long"/.test(await stored()));
  await click('#dlg [data-act=tbgo]'); await sleep(250);
  ok('「手引きで続きを読む」で手引きのその説明へ（目立たせる）', (await ev('document.querySelector("#tabs [aria-current=page]").dataset.tab')) === 'tebiki' && await b.exists('#tb-y-medical.tb-hi') && !(await ev('document.querySelector("#dlg").open')));
  await click('[data-act=tbch][data-ch=iryou]'); await sleep(200);
  const longT = await text('#tb-body');
  ok('医療費控除の早分かり（詳しい版）: 入れた数字で計算・出典つき', /169,010円/.test(longT) && /出典: No\.1120/.test(longT) && /よくある間違い/.test(longT));
  ok('セルフメディケーションとの見比べは計算だけ（すすめる言葉なし）', /数字の上では/.test(longT) && !/おすすめ|お得|選ぶべき/.test(longT));
  await ev('scrollTo(0,0)'); await shot('20-手引き（詳しい版）');
  await click('[data-mode=short]'); await sleep(200);
  const shortT = await text('#tb-body');
  ok('簡潔版は短く、同じ出典を出す', shortT.length < longT.length * 0.8 && /出典: No\.1120/.test(shortT) && !(await b.exists('#tb-body .tb-miss')));
  await ev('window.__printed=0'); await click('[data-act=tbprint]'); await sleep(100);
  ok('手引きの章を印刷できる（今の版のまま）', (await ev('window.__printed')) === 1 && /簡潔版/.test(await text('#tb-body h2')));
  await ev('(()=>{const i=document.querySelector("#tb-q"); i.value="扶養"; i.dispatchEvent(new Event("input",{bubbles:true}))})()'); await sleep(150);
  ok('手引きを言葉でさがせる', /件<\/b> 見つかりました/.test(await ev('document.querySelector("#tb-results").innerHTML')) && /扶養控除等（異動）申告書の書き方/.test(await text('#tb-results')));
  await click('#tb-results [data-sec=nc-fuyou]'); await sleep(200);
  ok('さがした結果を押すと、その説明へ移る', await b.exists('#tb-nc-fuyou.tb-hi') && /年末調整の手引き/.test(await text('#tb-body h2')));
  await click('[data-act=tbch][data-ch=yougo]'); await sleep(150);
  ok('さがす言葉で用語集もしぼれる（全部出すボタンつき）', /「扶養」でしぼっています/.test(await text('#tb-body')) && (await ev('document.querySelectorAll(".tb-yougo dt").length')) < 10);
  await click('[data-act=tbclear]'); await sleep(150);
  ok('用語集（1行の説明）', /基礎控除/.test(await text('#tb-body')) && (await ev('document.querySelectorAll(".tb-yougo dt").length')) >= 30);
  await click('[data-act=tbch][data-ch=karenda]'); await sleep(150);
  ok('期限カレンダー（その人に関係する物だけ・印刷できる）', /確定申告の期間/.test(await text('#tb-body')) && !/年末調整の申告書を勤務先へ出す/.test(await text('#tb-body')));
  await tab('kc'); ok('作成コーナーの入力: 年金の画面ごとの手順と、あなたの数字', /公的年金等の入力/.test(await text('#guide')) && /あなたの数字/.test(await text('#guide')));
  await click('[data-act=tbkc][data-ch=kc-medical]'); await sleep(150);
  ok('作成コーナーの入力: 医療費控除の手順（入力方法の選択・要確認つき）', /医療費集計フォームを読み込む/.test(await text('#guide')) && /要確認/.test(await text('#guide')));
  await tab('guides'); const gS = await text('#guide'); await click('[data-mode=long]'); await sleep(150); const gL = await text('#guide');
  ok('手順書も簡潔版・詳しい版（どちらも出典つき）', gS.length < gL.length && /出典/.test(gS) && /出典/.test(gL));
  // 年末調整（会社員）
  await tab('settings'); await ev('(()=>{const r=document.querySelector("input[name=role][value=employee]"); r.checked=true; r.dispatchEvent(new Event("change",{bubbles:true}))})()'); await sleep(200);
  await tab('home');
  ok('会社員: 次にやることに「年末調整の書類」', /年末調整の書類を確かめて出す/.test(await text()) && /年末調整/.test(await text('#tabs')));
  await tab('nencho');
  ok('年末調整: 何もしなくても、扶養控除等申告書と基礎控除…の申告書が出る', /扶養控除等（異動）申告書/.test(await text('#nencho-plan')) && /特定親族特別控除申告書/.test(await text('#nencho-plan')) && !/保険料控除申告書/.test(await text('#nencho-plan')));
  await click('[data-nq=life]'); await sleep(150); await click('[data-nq=spouse]'); await sleep(150);
  ok('年末調整: 答えると、出す申告書と証明書が変わる', /保険料控除申告書/.test(await text('#nencho-plan')) && /生命保険料控除証明書/.test(await text('#nencho-plan')) && /配偶者の欄も書きます/.test(await text('#nencho-plan')));
  await ev('scrollTo(0,0)'); await shot('21-年末調整', true);
  await click('#nencho-plan [data-sec=nc-hoken]'); await sleep(150);
  ok('年末調整: 「書き方を見る」で書き方が開く（詳しい版）', (await ev('document.querySelector("#dlg").open')) && /保険料控除申告書の書き方/.test(await text('#dlg')) && /給与から天引き/.test(await text('#dlg')));
  await b.dlg('close');
  await click('[data-act=tbnenchodone]'); await sleep(150);
  await tab('home'); ok('年末調整: 「勤務先に出した」で済みになる', !/年末調整の書類/.test(await text('#next')));
  await click('#b-undo'); await sleep(150);
  ok('年末調整: 「戻る」で取り消せる（何を戻したか出る）', /年末調整の申告書を出した.*を戻しました/.test(await b.toast()) && /年末調整の書類/.test(await text('#next')));
  await click('#b-big'); await tab('tebiki'); await click('[data-act=tbch][data-ch=nencho]'); await sleep(150);
  ok('文字を大きくしても手引きは横にはみ出さない', await ev('document.documentElement.scrollWidth <= innerWidth + 2'));
  await click('#b-big');
  await tab('settings'); await click('[data-act=wipe]'); await sleep(250); await b.dlg('ok');
  ok('このパソコンから消す（確かめてから）と、何も残らない', (await ev('localStorage.getItem("shinkoku-note.v1")')) === null && (await ev('localStorage.getItem("shinkoku-note.snapshots")')) === null && /あなたに近いもの/.test(await text()));
  ok('操作中のJS例外なし', b.st.errors.length === 0, b.st.errors.join(' | '));
  ok('操作中に外部への要求は増えていない', b.external().length === extBefore, J(b.external().slice(extBefore).map((r) => r.url)));
} catch (e) {
  if (e.startup) { console.error(e.message); process.exitCode = 3; } else { console.error(e); ok('例外なく最後まで実行', false, e.message); }
} finally { stopChrome(inst); }
async function send0() { /* 区切り */ }
done();
process.exit(process.exitCode || 0);
