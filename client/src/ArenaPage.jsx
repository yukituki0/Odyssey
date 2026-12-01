// 전장 화면 (운영진 폰): 맡은 전장의 대진만 보고 결과 입력
import { useState } from 'react'
import BattleResult from './BattleResult.jsx'
import { useCountdown } from './TeamPage.jsx'
import { TERRAIN } from './theme.js'

const ARENAS = [['plain', '평야'], ['mountain', '산'], ['island', '섬'], ['capital', '수도'], ['all', '전체']]

export default function ArenaPage({ state, send }) {
  const [arena, setArenaRaw] = useState(() => { try { return sessionStorage.getItem('odyssey-arena') ?? 'all' } catch { return 'all' } })
  const setArena = a => { try { sessionStorage.setItem('odyssey-arena', a) } catch {} ; setArenaRaw(a) }
  const [toast, setToast] = useState(null)
  const flash = (r, okText) => { setToast(r?.ok ? { ok: true, text: okText } : { ok: false, text: r?.error ?? '실패했어요' }); setTimeout(() => setToast(null), 2400) }
  const time = useCountdown(state)
  const phase = state.phases.find(p => p.id === state.phase)?.name ?? (state.phase === 'lobby' ? '시작 전' : '종료')
  const list = (state.battles ?? []).filter(b => b.kind !== 'auto' && (arena === 'all' || b.arena === arena))
    .sort((a, b) => (a.status === 'done') - (b.status === 'done'))
  const color = TERRAIN[arena]?.color ?? 'var(--wine)'

  return (
    <div className="mobile">
      <header className="m-top" style={{ '--c': color }}>
        <div><b>{ARENAS.find(a => a[0] === arena)[1]} 전장</b><small>{state.round}R · {phase}</small></div>
        <div className="m-timer">{time ?? '—'}</div>
      </header>
      <nav className="m-seg">{ARENAS.map(([k, v]) => <button key={k} className={arena === k ? 'on' : ''} onClick={() => setArena(k)}>{v}</button>)}</nav>
      <main className="m-body">
        {state.phase !== 'battle' && <p className="m-note">결과는 <b>전투·원정</b> 단계에서 입력할 수 있어요.</p>}
        {list.length === 0 ? <p className="m-empty">이 전장에 배정된 전투가 없어요</p>
          : list.map(b => <BattleResult key={b.id} battle={b} teams={state.teams} send={send} flash={flash} />)}
      </main>
      {toast && <div className={`toast ${toast.ok ? 'ok' : 'err'}`}>{toast.text}</div>}
    </div>
  )
}
