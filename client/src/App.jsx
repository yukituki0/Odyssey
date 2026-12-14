import { useEffect, useState } from 'react'
import { Routes, Route, Link, useLocation } from 'react-router-dom'
import { useGame } from './useGame.js'
import TeamPage from './TeamPage.jsx'
import ScreenPage from './ScreenPage.jsx'
import AdminPage from './AdminPage.jsx'
import GuideArt from './GuideArt.jsx'
import ArenaPage from './ArenaPage.jsx'
import StaffPage from './StaffPage.jsx'
import { Flag } from './icons.jsx'
import { teamColor } from './theme.js'

// 화면 5종. 지금은 뼈대만: 로그인 → 서버 상태 받기까지 확인용.
const ROLES = {
  team: '나라 지휘소', admin: '올림포스 운영 본부', arena: '전장', staff: '수도 전담 운영진', screen: '공개 화면',
}

function Login({ role, onLogin }) {
  const [pin, setPin] = useState('')
  const [teamId, setTeamId] = useState('t1')
  const [teams, setTeams] = useState(null)
  useEffect(() => { if (role === 'team' || role === 'staff') fetch('/api/teams').then(r => r.json()).then(setTeams).catch(() => {}) }, [role])
  return (
    <form className="card login" onSubmit={e => { e.preventDefault(); onLogin({ role, pin, teamId }) }}>
      <div className="login-title">오디세이아</div>
      <h1>{ROLES[role]}</h1>
      {(role === 'team' || role === 'staff') && (
        <select value={teamId} onChange={e => setTeamId(e.target.value)}>
          {(teams ?? [1, 2, 3, 4, 5, 6, 7].map(i => ({ id: `t${i}`, name: `${i}팀` }))).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      )}
      <input type="password" placeholder={role === 'team' ? '나라 비밀번호' : role === 'staff' ? '운영진 비밀번호' : '비밀번호'} value={pin} onChange={e => setPin(e.target.value)} autoComplete="off" />
      <button>입장하시오</button>
    </form>
  )
}

function Screen({ role }) {
  // 새로고침해도 다시 로그인하지 않게 탭 단위로 기억 (탭을 닫으면 지워짐)
  const KEY = `odyssey-auth-${role}`
  const [auth, setAuthRaw] = useState(() => { try { return JSON.parse(sessionStorage.getItem(KEY)) } catch { return null } })
  const setAuth = a => { try { a ? sessionStorage.setItem(KEY, JSON.stringify(a)) : sessionStorage.removeItem(KEY) } catch {} ; setAuthRaw(a) }
  const { state, error, send } = useGame(auth)
  if (!auth || error) return (<>{error && <p className="error">{error}</p>}<Login role={role} onLogin={setAuth} /></>)
  if (!state) return <p className="card">전령이 오는 중이오…</p>
  if (role === 'team') return <TeamPage state={state} send={send} />
  if (role === 'screen') return <ScreenPage state={state} />
  if (role === 'admin') return <AdminPage state={state} send={send} />
  if (role === 'arena') return <ArenaPage state={state} send={send} />
  if (role === 'staff') return <StaffPage state={state} send={send} />
  return (
    <div className="card">
      <h1>{ROLES[role]}</h1>
      <p>라운드 {state.round} / {state.rounds} · 단계 {state.phase}</p>
      <pre>{JSON.stringify(state.me ?? state.teams, null, 2)}</pre>
    </div>
  )
}

// 첫 화면: 역할별 입구
const ROLE_INFO = {
  team: ['팀 노트북', '부대 모집 · 진군 명령 · 비밀 외교'],
  screen: ['빔프로젝터', '지도 · 대진 · 타이머 · 공지'],
  admin: ['총괄 노트북', '라운드 진행 · 미니게임 · 전체 관리'],
  arena: ['전장 운영진 폰 · 패드', '다팀전 미니게임 순위 입력'],
  staff: ['수도 담당 폰 · 패드', '문제 채점 · 단독 진입 · 수도 약탈전'],
}
const CAPS = ['phthia', 'troy', 'knossos', 'mycenae', 'sparta', 'pylos', 'ithaca']

function Home() {
  return (
    <div className="home">
      <header className="home-head">
        <div className="home-title">오디세이아</div>
        <div className="home-sub">에게해 일곱 왕국의 전쟁</div>
        <div className="home-flags">{CAPS.map((c, i) => <Flag key={c} capital={c} color={teamColor(`t${i + 1}`)} size={54} />)}</div>
      </header>
      <nav className="home-roles">
        {Object.keys(ROLE_INFO).map(k => (
          <Link key={k} to={`/${k}`} className="home-role">
            <b>{ROLES[k]}</b>
            <small>{ROLE_INFO[k][0]}</small>
            <span>{ROLE_INFO[k][1]}</span>
          </Link>
        ))}
      </nav>
    </div>
  )
}

export default function App() {
  const loc = useLocation()
  return (
    <Routes location={loc}>
      <Route path="/" element={<Home />} />
      <Route path="/guide-art" element={<GuideArt />} />
      {Object.keys(ROLES).map(r => <Route key={r} path={`/${r}`} element={<Screen key={r} role={r} />} />)}
    </Routes>
  )
}
