// 게임 규칙 수치. 노션 규칙서와 맞춰서 관리한다.
// 리허설 후 숫자만 여기서 바꾸면 서버·화면에 함께 반영되도록 한다.

export const RULES = {
  startDrachma: 8,
  seatBonus: { 5: 1, 6: 1, 7: 2 }, // 자리 배정 순위별 추가 지급

  units: {
    infantry: { name: '보병', cost: 2, route: 'land', range: 1 },
    cavalry: { name: '기병', cost: 3, route: 'land', range: 2 },
    ship: { name: '함선', cost: 2, route: 'sea', range: 1 },
    defense: { name: '방어 부대', cost: 2, route: 'any', range: Infinity }, // 자기 영토 어디든
  },
  maxPerUnit: 2, // 부대당 최대 인원

  income: {
    capital: 2, // 수도 기본 수입 / 라운드
    territory: 1, // 영토 1곳 / 라운드
    island: 2, // 섬 1곳 / 라운드 (영토 +1 대신)
  },
  battleReward: { 1: 3, 2: 1 }, // 다팀전 순위 보상

  expedition: { // 원정: 정답 n개당 드라크마 1
    easy: 3, normal: 2, hard: 1,
    capPerRound: 4,
  },

  capitalRaid: {
    minDrachma: 4, // 침공하려면 이만큼 보유
    successSteal: 3, successFame: 2,
    failPenalty: 4, // 실패 시 방어 팀에게 지급
  },

  diplomacy: {
    cost: 2, // 요청 팀·수락 팀 각각
    refundOnReject: 1,
  },

  sphinx: { cost: 1, perRound: 1 },

  fame: {
    territory: 1, capital: 2, raid: 2, oracle: 1, centerBonus: 2,
  },

  truceRound: 1, // 이 라운드까지 중앙(델포이) 진입 불가

  // 라운드 단계. 시간(초)은 운영진 화면에서 당일 조정 가능.
  phases: [
    { id: 'plan', name: '작전·외교', seconds: 8 * 60 },
    { id: 'orders', name: '명령 제출', seconds: 2 * 60 },
    { id: 'reveal', name: '공개', seconds: 2 * 60 },
    { id: 'battle', name: '전투·원정', seconds: 13 * 60 },
    { id: 'settle', name: '정산', seconds: 5 * 60 },
  ],
  rounds: 5,
};

export const ORACLE_CARDS = [
  { id: 'sea', text: '종료 시 섬 2곳 이상 보유' },
  { id: 'plain', text: '종료 시 평야 3곳 이상 보유' },
  { id: 'center', text: '종료 시 델포이 보유' },
  { id: 'raider', text: '수도 약탈 2회 이상 성공' },
  { id: 'fortress', text: '한 번도 수도 약탈을 당하지 않음' },
  { id: 'expand', text: '이웃 수도 양쪽의 접경 지역을 모두 보유' },
  { id: 'diplomat', text: '외교 채널 3회 이상 개설' },
  { id: 'rich', text: '종료 시 드라크마 15개 이상 보유' },
];
