// 팀 색 7개: 양피지 배경 위에서 서로 구분되고, 지도 톤과 어울리게 고른 색
export const TEAM_COLORS = {
  t1: { main: '#b23a2f', name: '진홍' },
  t2: { main: '#1f4e8c', name: '감청' },
  t3: { main: '#2e7d4f', name: '청록' },
  t4: { main: '#c98a12', name: '황금' },
  t5: { main: '#6a3d8f', name: '자주' },
  t6: { main: '#1f8a8a', name: '비취' },
  t7: { main: '#4a4a4a', name: '흑철' },
}
export const teamColor = id => TEAM_COLORS[id]?.main ?? '#8a7a5a'

export const TERRAIN = {
  plain: { name: '평야', color: '#3f5f22' },
  mountain: { name: '산', color: '#6e3f1c' },
  island: { name: '섬', color: '#1f5566' },
}

export const PHASE_HINT = {
  lobby: '게임 시작 전이에요',
  plan: '부대를 사고, 외교하고, 작전을 세우세요',
  orders: '이동 명령을 제출하세요',
  reveal: '모든 팀의 배치가 공개됩니다',
  battle: '전장에서 미니게임이 진행됩니다',
  settle: '영토와 수입을 정산합니다',
  ended: '게임이 끝났어요',
}
