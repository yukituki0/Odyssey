// 원정 스테이션 화면 (운영진 폰): 팀·난이도 고르고 정답/오답
import { useState } from 'react'
import { useCountdown } from './TeamPage.jsx'
import { teamColor } from './theme.js'
import { RULES } from '../../shared/rules.js'
import { Drachma } from './icons.jsx'

const LEVELS = [['easy', '하', '로토스의 해안'], ['normal', '중', '스킬라의 해협'], ['hard', '상', '세이렌의 바다']]

export default function StationPage({ state, send }) {
  const [team, setTeam] = useState(null)
  const [level, setLevel] = useState('easy')
  const [card, setCard] = useState('')
  const [toast, setToast] = useState(null)
  const time = useCountdown(state)
  const open = state.phase === 'battle'
  const E = RULES.expedition
  const ex = team ? state.expedition?.[team] : null
  const name = id => state.teams.find(t => t.id === id)?.name

  const answer = async correct => {
    const r = await send('station:answer', { teamId: team, level, correct, card: card || undefined })
    const paid = r.expedition?.paid
    setToast(r.ok ? { ok: true, text: correct ? (paid ? `정답이오! ${name(team)}에 드라크마 +1` : '정답이오') : '오답이오' } : { ok: false, text: r.error })
    setTimeout(() => setToast(null), 2200)
    if (r.ok) setCard('')
  }

  return (
    <div className="mobile">
      <header className="m-top" style={{ '--c': 'var(--island)' }}>
        <div><b>원정 스테이션</b><small>{state.round}R · {open ? '열림' : '닫힘'}</small></div>
        <div className="m-timer">{time ?? '—'}</div>
      </header>
      <main className="m-body">
        {!open && <p className="m-note">원정은 <b>전투·원정</b> 때만 열리오.</p>}
        <h4 className="m-h">팀</h4>
        <div className="st-teams">
          {state.teams.map(t => {
            const e = state.expedition?.[t.id]
            return (
              <button key={t.id} className={team === t.id ? 'on' : ''} style={{ '--c': teamColor(t.id) }} onClick={() => setTeam(t.id)}>
                {t.name}<small>{e?.earned ?? 0}/{E.capPerRound}</small>
              </button>
            )
          })}
        </div>

        <h4 className="m-h">난이도</h4>
        <div className="st-levels">
          {LEVELS.map(([k, v, place]) => (
            <button key={k} className={level === k ? 'on' : ''} onClick={() => setLevel(k)}>
              <b>{v}</b><small>{place}<br />{E[k]}문제 = <Drachma size={16} /> 1</small>
            </button>
          ))}
        </div>

        {ex && (
          <div className="st-progress">
            <b style={{ color: teamColor(team) }}>{name(team)}</b> 이번 라운드 <Drachma size={18} /> {ex.earned}/{E.capPerRound}
            <div className="st-dots">{Array.from({ length: E[level] }, (_, i) => <span key={i} className={i < (ex.count?.[level] ?? 0) ? 'on' : ''} />)}</div>
            <small>{LEVELS.find(l => l[0] === level)[1]} 문제 {ex.count?.[level] ?? 0}/{E[level]} 맞힘</small>
          </div>
        )}

        <input className="st-card" inputMode="numeric" placeholder="카드 번호 (선택, 중복 확인용)" value={card} onChange={e => setCard(e.target.value)} />
        <div className="st-answer">
          <button className="ok" disabled={!team || !open} onClick={() => answer(true)}>정답</button>
          <button className="no" disabled={!team || !open} onClick={() => answer(false)}>오답</button>
        </div>
      </main>
      {toast && <div className={`toast ${toast.ok ? 'ok' : 'err'}`}>{toast.text}</div>}
    </div>
  )
}
