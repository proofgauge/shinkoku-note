# 同梱している第三者の著作物

## 国税庁「医療費集計フォーム」Ver.3.1（加工して同梱）

- 出典: 国税庁ホームページ「医療費集計フォームのダウンロード」
  https://www.nta.go.jp/taxes/shiraberu/shinkoku/tokushu/keisubetsu/iryou-shuukei.htm
  （ファイル: https://www.nta.go.jp/taxes/shiraberu/shinkoku/tokushu/keisubetsu/iryouhi_form_v3.1.xlsx 、2026年12月9日取得、SHA-256 7276785dcdcab5f2b642044980e778775c056663dffaa387b7104fbe3e721683）
- 利用条件: 国税庁ホームページの利用規約により、公共データ利用規約（第1.0版）に従って利用できます。
  https://www.nta.go.jp/chuijiko/copy.htm ／ https://www.digital.go.jp/resources/open_data/public_data_license_v1.0
- **加工しています**（国税庁が作成したものではありません）。加工の内容:
  1. シート「ご利用に当たって」に貼られていた画面の画像4点と、その描画（xl/drawings・xl/media）を取り除きました（画像の権利関係を確かめられなかったため、念のため）。文字の説明はそのまま残しています。
  2. 中身のない作業用フォルダ（[trash]）を取り除きました。
  3. 書き出しのとき、シート「医療費集計フォーム」の入力欄（B〜J列の9〜1003行）に入力した値を入れ、合計欄（C3・C4）に表示用の値を入れ、開いたときに再計算する設定（fullCalcOnLoad）を付けます。支払年月日（J列）は国税庁の入力例と同じく日付のシリアル値で入れ、表示用に日付書式を1つ追加します。
  4. 共有文字列（sharedStrings）に、入力した文字を追加します。
- 加工者: proofgauge（申告ノート）

このひな形を使って書き出したファイルを、国税庁の「確定申告書等作成コーナー」で読み込めるかは、**令和8年分の作成コーナーではまだ確かめていません**（README の「確かめていないこと」参照）。
