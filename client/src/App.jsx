import { useEffect, useState } from 'react'
import { Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom'
import { useGame } from './useGame.js'
import TeamPage from './TeamPage.jsx'
import ScreenPage from './ScreenPage.jsx'
import AdminPage from './AdminPage.jsx'
import GuideArt from './GuideArt.jsx'
import ArenaPage from './ArenaPage.jsx'
import StaffPage from './StaffPage.jsx'
import { Flag } from './icons.jsx'
import { teamColor } from './theme.js'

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
  const logout = () => setAuth(null)
  if (!auth || error) return (<>{error && <p className="error">{error}</p>}<Login role={role} onLogin={setAuth} /></>)
  if (!state) return <p className="card">전령이 오는 중이오…</p>
  if (role === 'team') return <TeamPage state={state} send={send} onLogout={logout} />
  if (role === 'screen') return <ScreenPage state={state} onLogout={logout} />
  if (role === 'admin') return <AdminPage state={state} send={send} onLogout={logout} />
  if (role === 'arena') return <ArenaPage state={state} send={send} onLogout={logout} />
  if (role === 'staff') return <StaffPage state={state} send={send} onLogout={logout} />
  return (
    <div className="card">
      <h1>{ROLES[role]}</h1>
      <p>라운드 {state.round} / {state.rounds} · 단계 {state.phase}</p>
      <pre>{JSON.stringify(state.me ?? state.teams, null, 2)}</pre>
    </div>
  )
}

// 첫 화면: 역할별 입구
const ROLE_INFO = { team: ['팀 노트북'], screen: ['빔프로젝터'], admin: ['총괄 노트북'], arena: ['전장 운영진 폰 · 패드'], staff: ['수도 담당 폰 · 패드'] }
const CAPS = ['phthia', 'troy', 'knossos', 'mycenae', 'sparta', 'pylos', 'ithaca']

function Home() {
  const nav = useNavigate()
  const [go, setGo] = useState(null)
  // 카드를 누르면 고른 카드는 앞으로 나오고 나머지는 물러난 뒤 입장 화면으로
  const pick = (e, k) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || go) return
    e.preventDefault()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return nav(`/${k}`)
    setGo(k); setTimeout(() => nav(`/${k}`), 650)
  }
  return (
    <div className={`home ${go ? 'leaving' : ''}`}>
      <header className="home-head">
        <div className="home-title">오디세이아</div>
        <div className="home-sub">에게해 일곱 왕국의 전쟁</div>
        <div className="home-flags">{CAPS.map((c, i) => <span key={c} style={{ '--i': i }}><Flag capital={c} color={teamColor(`t${i + 1}`)} size={54} /></span>)}</div>
      </header>
      <nav className="home-roles">
        {Object.keys(ROLE_INFO).map(k => (
          <Link key={k} to={`/${k}`} onClick={e => pick(e, k)} className={`home-role ${go === k ? 'picked' : ''}`} style={{ '--i': Object.keys(ROLE_INFO).indexOf(k) }}>
            <b>{ROLES[k]}</b>
            <small>{ROLE_INFO[k][0]}</small>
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
