'use strict';
// 旧申告ノート（v0.4.1。年金・事業・年末調整の案内・書類・作成コーナーをまとめて持っていた版）の設定。
// v0.5 の申告ノートは「どのノートを使えばいいか」を選ぶ小さな画面になったため、共通の中身（手引き・予定表・立場ごとの画面）の確かめは、この設定で行う。
module.exports = function legacy(SN) {
  const use = SN.useTool;
  const apply = () => {
    SN.tool = Object.assign({}, SN.TOOLS.shinkoku, {
      version: '0.4.1', what: '年金・個人事業の確定申告の準備',
      roles: ['pension', 'business', 'helper'], roleLabel: { helper: '親の申告を手伝う' }, roleHelp: {},
      tabs: ['home', 'pension', 'business', 'flow', 'docs', 'schedule', 'kc', 'forms', 'guides', 'tebiki', 'result', 'settings'], tabLabel: {},
      chapters: ['kc-pension', 'kc-business', 'jigyou', 'henko', 'yougo', 'karenda'], forms: ['shushi'],
      yougoOut: ['給与所得控除', '特定扶養親族', '特定親族特別控除', '配偶者特別控除', '所得金額調整控除', '補填される金額', 'セルフメディケーション税制'],
      yougoIn: undefined, datesIn: undefined, datesOut: ['nencho-certs', 'nencho-submit', 'nencho-dec']
    });
  };
  SN.useTool = (id) => { use(id); if (id === 'shinkoku') apply(); return SN.tool; };
  apply(); return SN;
};
