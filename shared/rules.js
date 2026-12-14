// 게임 규칙 수치. 노션 규칙서와 맞춰서 관리한다.
// 리허설 후 숫자만 여기서 바꾸면 서버·화면에 함께 반영되도록 한다.

export const RULES = {
  startDrachma: 8,
  seatBonus: { 5: 1, 6: 1, 7: 2 }, // 자리 배정 순위별 추가 지급

  units: {
    infantry: { name: '보병', cost: 2, route: 'land', range: 1 },
    cavalry: { name: '기병', cost: 3, route: 'land', range: 2 },
    ship: { name: '함선', cost: 3, route: 'sea', range: 2 }, // 기병과 대칭: 뱃길 2칸 (섬 수도 쏠림 보정)
  },
  // 방어 전용 부대는 없다. 우리 땅으로 부대를 보내면 그 땅을 지킨다.
  maxPerUnit: 2, // 부대당 최대 인원
  maxUnitsPerRound: 2, // 라운드당 모집할 수 있는 부대 수 (전장 미니게임 수를 줄이려고)

  income: {
    capital: 2, // 수도 기본 수입 / 라운드
    territory: 1, // 영토 1곳 / 라운드
    island: 1, // 섬 1곳 / 라운드 (일반 땅과 같음. 섬 수입 2배는 크노소스 쏠림이 커서 없앰)
  },
  battleReward: { 1: 1 }, // 다팀전 1등이 새로 받는 드라크마
  indemnity: { 2: 1, 3: 2, 4: 2 }, // 다팀전 배상금: 진 팀이 순위별로 1등에게 내는 드라크마 (있는 만큼만)

  study: { // 문제 풀이: 주둔 인원이 팀 자리에서 팀 전담 운영진의 문제를 풀어 드라크마 벌기. 정답 n개당 1
    easy: 10, normal: 6, hard: 4,
    capPerRound: 4,
    wrongWait: 10, // 틀리면 이 시간(초) 동안 새 문제를 못 받음 (찍기 방지)
  },

  capitalRaid: {
    minDrachma: 4, // 침공하려면 이만큼 보유
    successSteal: 3, successFame: 2,
    failPenalty: 3, // 실패 시 방어 팀에게 지급
    defendPerAttacker: 1, // 수비 팀이 1등으로 다 막으면: 쳐들어온 나라 수 × 1 추가 (벌금과 별도)
    cooldown: 1, // 약탈에 성공하면 다음 라운드는 수도 침공 못 함
  },

  diplomacy: {
    cost: 2, // 요청 팀·수락 팀 각각
    refundOnReject: 1,
  },

  sphinx: { cost: 1, perRound: 1 },
  soloQuizCap: 2, // 빈 땅에 혼자 들어가 그냥 점령하면: 출전 인원이 주둔과 다시 합류, 그 라운드 문제 풀이 상한 +2 (빈 땅 1곳마다)

  // 신전 봉헌: 남는 돈을 명성으로 바꾸는 곳 (작전·외교 단계, 라운드당 횟수 제한)
  offering: { cost: 5, fame: 1, perRound: 1 },

  fame: {
    territory: 1, capital: 2, raid: 2, oracle: 1, centerBonus: 2,
  },

  truceRound: 1, // 이 라운드까지 중앙(델포이) 진입 불가

  // 라운드 단계. 시간(초)은 운영진 화면에서 당일 조정 가능.
  phases: [ // 라운드 25분 × 6라운드 (확정 시간표)
    { id: 'plan', name: '작전·외교', seconds: 7 * 60 },
    { id: 'orders', name: '명령 제출', seconds: 2 * 60 },
    { id: 'reveal', name: '공개', seconds: 2 * 60 },
    { id: 'battle', name: '전투', seconds: 10 * 60 },
    { id: 'settle', name: '정산', seconds: 4 * 60 },
  ],
  rounds: 6,
};

export const ORACLE_CARDS = [
  { id: 'sea', text: '끝날 때 섬을 1곳 이상 가지고 있기' },
  { id: 'plain', text: '끝날 때 평야·산(섬 제외)을 2곳 이상 가지고 있기' },
  { id: 'center', text: '라운드가 끝날 때 델포이를 한 번이라도 가지고 있기' },
  { id: 'raider', text: '다른 팀 수도를 1번 이상 털기' },
  { id: 'fortress', text: '수도를 한 번도 털리지 않고, 끝날 때 땅 2곳 이상' },
  { id: 'expand', text: '끝날 때 우리 수도 옆 땅을 포함해 땅 2곳 이상' },
  { id: 'diplomat', text: '내가 요청한 비밀 회담을 서로 다른 라운드에 2번 이상 성사시키기' },
  { id: 'rich', text: '신전에 2번 이상 봉헌하기' },
];
