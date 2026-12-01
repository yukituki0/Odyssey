import { useState } from 'react'
import { Routes, Route, Link, useLocation } from 'react-router-dom'
import { useGame } from './useGame.js'
import TeamPage from './TeamPage.jsx'
import ScreenPage from './ScreenPage.jsx'
import AdminPage from './AdminPage.jsx'
import ArenaPage from './ArenaPage.jsx'
import StationPage from './StationPage.jsx'

// 화면 5종. 지금은 뼈대만: 로그인 → 서버 상태 받기까지 확인용.
const ROLES = {
  team: '팀 화면', admin: '운영진 화면', arena: '전장 화면', station: '원정 스테이션', screen: '공개 화면',
}

function Login({ role, onLogin }) {
  const [pin, setPin] = useState('')
  const [teamId, setTeamId] = useState('t1')
  return (
    <form className="card login" onSubmit={e => { e.preventDefault(); onLogin({ role, pin, teamId }) }}>
      <h1>{ROLES[role]}</h1>
      {role === 'team' && (
        <select value={teamId} onChange={e => setTeamId(e.target.value)}>
          {[1, 2, 3, 4, 5, 6, 7].map(i => <option key={i} value={`t${i}`}>{i}팀</option>)}
        </select>
      )}
      <input type="password" placeholder={role === 'team' ? '팀 비밀번호' : '비밀번호'} value={pin} onChange={e => setPin(e.target.value)} autoComplete="off" />
      <button>입장</button>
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
  if (!state) return <p className="card">연결 중…</p>
  if (role === 'team') return <TeamPage state={state} send={send} />
  if (role === 'screen') return <ScreenPage state={state} />
  if (role === 'admin') return <AdminPage state={state} send={send} />
  if (role === 'arena') return <ArenaPage state={state} send={send} />
  if (role === 'station') return <StationPage state={state} send={send} />
  return (
    <div className="card">
      <h1>{ROLES[role]}</h1>
      <p>라운드 {state.round} / {state.rounds} · 단계 {state.phase}</p>
      <pre>{JSON.stringify(state.me ?? state.teams, null, 2)}</pre>
    </div>
  )
}

function Home() {
  return (
    <div className="card">
      <h1>오디세이아</h1>
      <ul>{Object.entries(ROLES).map(([k, v]) => <li key={k}><Link to={`/${k}`}>{v}</Link></li>)}</ul>
    </div>
  )
}

export default function App() {
  const loc = useLocation()
  return (
    <Routes location={loc}>
      <Route path="/" element={<Home />} />
      {Object.keys(ROLES).map(r => <Route key={r} path={`/${r}`} element={<Screen key={r} role={r} />} />)}
    </Routes>
  )
}
