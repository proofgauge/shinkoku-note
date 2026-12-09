# 出典（SOURCES）

申告ノートの決まり・日付・振り分けは、すべて rules/<年>.json に出典つきで書いてあります。この一覧はそこから自動で作っています（'npm run sources'）。
「要確認」の物は、出典に書かれていない・はっきりしない点があるため、ノートでは判定せず確かめる先を示します。

## 令和8年分（2026年分） — 確認日 2026-12-09

令和8年分の確定申告書等作成コーナー・医療費集計フォームの新版は2027年1月以降に国税庁が公開します。公開後に見直します。

### 決まり

| ID | 内容 | 状態 | 出典 |
|---|---|---|---|
| M-001 | 医療費控除の額（floor=100000, lowIncomeLimit=2000000, lowIncomeRate=0.05, max=2000000） | 確認済み | NTA-1120 |
| M-002 | 補填される金額は、その給付の目的となった医療費が限度 | 確認済み | NTA-1120 |
| M-003 | セルフメディケーション税制は選択制で、医療費集計フォームは使えない | 確認済み | NTA-1120, NTA-SHUKEI |
| M-004 | 通院の交通費は公共交通機関が原則 | 確認済み | NTA-1122 |
| M-005 | おむつ代は医師の『おむつ使用証明書』が必要 | 確認済み | NTA-1122 |
| M-006 | 介護保険の居宅サービスは医療系などの部分が対象 | 確認済み | NTA-1127 |
| M-007 | 領収書の保管 | 要確認: 期限後に提出した場合の起点はこのツールでは判定しません。保管期限は『目安』として長めに表示します。 | NTA-1120, NTA-IRYOU-INPUT |
| M-008 | マイナポータルの医療費通知情報は、ファイルとして取り出せない | 確認済み | MYNA-4998, MYNA-4997, NTA-MNP |
| F-001 | 医療費集計フォーム Ver.3.1 の入力ルール（version=3.1, maxRows=995, nameMax=10, payeeMax=20, amountMax=999999999） | 確認済み | NTA-SHUKEI |
| P-001 | 公的年金等に係る確定申告不要制度（pensionMax=4000000, otherIncomeMax=200000） | 確認済み | NTA-FUYOU, NTA-R8-PENSION |
| P-002 | 還付申告は翌年1月1日から5年間 | 確認済み | NTA-2030 |
| P-003 | 公的年金には年末調整がない | 確認済み | NTA-KOUREI |

### 日付

| ID | こと | 日付 | 種類 | 出典 |
|---|---|---|---|---|
| refund-start | 還付申告（税金が戻るだけの申告）を出せるようになる | 2027-01-01 | 公式 | NTA-2030 |
| nenkin-etax-reg | ねんきんネットで源泉徴収票の『電子送付』を登録しておく（マイナポータル連携で自動入力したい人） | 2027-01-08 | 目安 | NTA-MNP |
| pension-slip | 公的年金等の源泉徴収票が届く | 2027-01-31 | 目安 | SHOTOKU-226 |
| salary-slip | 給与の源泉徴収票が届く | 2027-01-31 | 目安 | SHOTOKU-226 |
| socins-notice | 介護保険料・後期高齢者医療保険料・国民健康保険料の『納付済額』の通知 | — | 要確認 | NTA-1130 |
| iryou-notice | 健康保険の『医療費のお知らせ』（医療費通知） | — | 要確認 | NTA-IRYOU-INPUT |
| mnp-iryou | マイナポータルで1年分の医療費通知情報が取れるようになる | 2027-02-09 | 公式 | NTA-MNP |
| filing-period | 令和8年分の確定申告の期間（相談と受付） | 2027-02-16〜2027-03-15 | 公式 | NTA-KAIJO |
| life-ins | 生命保険料控除証明書が届く（年末調整・確定申告用） | 2026-10-20 | 目安 | INS-DATES |
| quake-ins | 地震保険料控除証明書が届く | 2026-10-15 | 目安 | INS-DATES |
| kokunen | 国民年金保険料の控除証明書が届く | 2026-11-05 | 目安 | NENKIN-KOJO |
| housing-2nd | 住宅ローン控除（2年目以降）の申告書が税務署から届く | 2026-11-20 | 目安 | NTA-NENCHO-FORMS |
| receipts-keep | 令和8年分の医療費の領収書を保管しておく期間のめやす | 2032-03-15 | 目安 | NTA-1120 |

### 年末調整か確定申告か

| ID | 行き先 | 出典 |
|---|---|---|
| iryou（医療費控除） | kakutei | NTA-NENCHO-KAKUTEI, NTA-1120 |
| furusato（ふるさと納税（寄附金控除）） | depends | NTA-1155 |
| housing1（住宅ローン控除（1年目）） | kakutei | NTA-1210, NTA-NENCHO-FORMS |
| housing2（住宅ローン控除（2年目以降）） | nencho | NTA-NENCHO-FORMS |
| hoken（生命保険料・地震保険料・社会保険料・小規模企業共済等掛金（iDeCoなど）） | nencho | NTA-1140, NTA-1145, NTA-1130 |
| fuyou（配偶者・扶養・障害者などの控除） | nencho | NTA-NENCHO-FORMS |
| other20（給与の収入が2,000万円を超える／給与以外の所得が20万円を超える など） | kakutei | NTA-1900 |
| pension（公的年金（年末調整はありません）） | pension | NTA-KOUREI, NTA-FUYOU |

### 出典の一覧

| キー | 題名 | URL |
|---|---|---|
| NTA-1120 | No.1120 医療費を支払ったとき（医療費控除）（令和8年4月1日現在法令等） | https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1120.htm |
| NTA-1122 | No.1122 医療費控除の対象となる医療費（令和8年4月1日現在法令等） | https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1122.htm |
| NTA-1127 | No.1127 医療費控除の対象となる介護保険制度下での居宅サービス等の対価 | https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1127.htm |
| NTA-1130 | No.1130 社会保険料控除（令和8年4月1日現在法令等） | https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1130.htm |
| NTA-2030 | No.2030 還付申告（令和8年4月1日現在法令等） | https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/2030.htm |
| NTA-1155 | No.1155 ふるさと納税（寄附金控除） | https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1155.htm |
| NTA-1210 | No.1210 マイホームの取得等と所得税の税額控除 | https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1210.htm |
| NTA-1900 | No.1900 給与所得者で確定申告が必要な人 | https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1900.htm |
| NTA-1140 | No.1140 生命保険料控除 | https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1140.htm |
| NTA-1145 | No.1145 地震保険料控除 | https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1145.htm |
| NTA-NENCHO-KAKUTEI | 年末調整のしかた 第13 給与所得者の確定申告（令和8年版） | https://www.nta.go.jp/publication/pamph/gensen/aramashi2026/pdf/15.pdf |
| NTA-NENCHO-FORMS | 各種申告書・記載例（扶養控除等申告書など） | https://www.nta.go.jp/users/gensen/nencho/shinkokusyo/ |
| NTA-KOUREI | 高齢者と税（年金と税） | https://www.nta.go.jp/publication/pamph/koho/kurashi/html/03_1.htm |
| NTA-FUYOU | 公的年金等に係る申告不要制度について（確定申告書等作成コーナー） | https://www.keisan.nta.go.jp/r1yokuaru/cat2/cat21/cat214/cid049.html |
| NTA-R8-PENSION | 公的年金等を受給されている方へ（令和8年分） | https://www.nta.go.jp/publication/pamph/koho/campaign/r8/Dec/02.htm |
| NTA-IRYOU-INPUT | 入力方法の選択（医療費控除）（確定申告書等作成コーナー） | https://www.keisan.nta.go.jp/r7yokuaru/ocat2/ocat22/cid102.html |
| NTA-SHUKEI | 医療費集計フォームのダウンロード（令和8年分 確定申告特集） | https://www.nta.go.jp/taxes/shiraberu/shinkoku/tokushu/keisubetsu/iryou-shuukei.htm |
| NTA-IRYOU-TOKUSHU | 医療費控除を受ける方へ（令和8年分 確定申告特集） | https://www.nta.go.jp/taxes/shiraberu/shinkoku/tokushu/keisubetsu/iryou-koujo.htm |
| NTA-MNP | マイナポータルと連携した所得税確定申告手続 | https://www.nta.go.jp/taxes/tetsuzuki/mynumberinfo/mnp_junbi/kakutei.htm |
| NTA-KAIJO | 令和8年分確定申告期の確定申告会場のお知らせ | https://www.nta.go.jp/information/other/data/r08/kakushin_kaijo/index.htm |
| NTA-PC-GUIDE | パソコンご利用ガイド 確定申告書等作成コーナー（令和7年分） | https://www.nta.go.jp/taxes/shiraberu/shinkoku/kakutei/pdf/r07/sakukonatebiki/pc.pdf |
| NTA-PREV-DATA | 昨年作成コーナーを利用した際に保存したデータを利用する方法 | https://www.keisan.nta.go.jp/r6yokuaru/cat1/cat15/cid119.html |
| ETAX-PIN | マイナンバーカードのパスワードはコンビニ等で初期化できます（e-Tax） | https://www.e-tax.nta.go.jp/topics/2025/topics_20250226.htm |
| NTA-GENSEN-FAQ | 源泉所得税関係に関するFAQ（マイナンバー） | https://www.nta.go.jp/taxes/tetsuzuki/mynumberinfo/FAQ/gensen_qa.htm |
| NENKIN-MNP | 確定申告・年末調整に必要な通知書をマイナポータルで受け取る（日本年金機構） | https://www.nenkin.go.jp/denshibenri_kojin/denshisofu_kojin/mynaportal.html |
| NENKIN-KOJO | 控除証明書の送付時期はいつですか（日本年金機構） | https://www.nenkin.go.jp/section/faq/kokunen/seido/kojoshomei/20141031-02.html |
| MYNA-4998 | 医療費通知情報データ（XMLファイル）はどのように取得できますか（マイナポータル） | https://faq.myna.go.jp/faq/show/4998?category_id=200&site_domain=default |
| MYNA-4997 | 画面やPDFの医療費通知情報を医療費控除の添付書類として使えるか（マイナポータル） | https://faq.myna.go.jp/faq/show/4997?category_id=18&site_domain=default |
| MYNA-7116 | マイナポータル連携で家族の医療費通知情報を取得する方法（マイナポータル） | https://faq.myna.go.jp/faq/show/7116?category_id=8&site_domain=default |
| SHOTOKU-226 | 所得税法 第226条（源泉徴収票）e-Gov法令検索 | https://laws.e-gov.go.jp/law/340AC0000000033 |
| GUIDE-OYA | 親の確定申告を子どもが代わりに頼むとき（小松公認会計士・税理士事務所、令和8年10月28日） | https://komatsu-taxoffice.com/blog/article-oya-kakutei-shinkoku-dairi.html |
| INS-DATES | 保険料控除証明書はいつ届く？（民間の解説・目安） | https://nen-cho.com/guide/koujo-shoumeisho/ |

## 同梱している様式

- 国税庁「医療費集計フォーム」Ver.3.1 を加工して同梱（公共データ利用規約 第1.0版）。加工の内容は NOTICE.md。
  - https://www.nta.go.jp/taxes/shiraberu/shinkoku/tokushu/keisubetsu/iryou-shuukei.htm
  - https://www.nta.go.jp/taxes/shiraberu/shinkoku/tokushu/keisubetsu/iryouhi_form_v3.1.xlsx（取得 2026-12-09、SHA-256 7276785dcdcab5f2b642044980e778775c056663dffaa387b7104fbe3e721683）
- 国税庁ホームページ 利用規約: https://www.nta.go.jp/chuijiko/copy.htm
- 公共データ利用規約（第1.0版）: https://www.digital.go.jp/resources/open_data/public_data_license_v1.0
