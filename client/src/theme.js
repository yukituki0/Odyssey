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
  lobby: '출항을 기다리시오',
  plan: '부대를 모집하고 동맹을 맺으시오',
  orders: '진군할 곳을 정하시오',
  reveal: '모든 나라의 진군이 드러났소',
  battle: '전장으로 나가 싸우시오',
  settle: '전리품을 거두시오',
  ended: '전쟁이 끝났소. 신들의 판결을 들으시오',
}
