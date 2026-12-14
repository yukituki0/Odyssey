// 전장 화면 (운영진 폰): 맡은 전장의 대진만 보고 결과 입력
import { useState } from 'react'
import BattleResult from './BattleResult.jsx'
import { useCountdown } from './TeamPage.jsx'
import { sfx, useUrgent, SoundToggle, usePhaseSplash, PhaseBanner, NoticeBar, LogoutButton } from './fx.jsx'
import { TERRAIN } from './theme.js'
import { NODE } from './GameMap.jsx'
import { RULES } from '../../shared/rules.js'

const ARENAS = [['plain', '평야'], ['mountain', '산'], ['island', '섬'], ['all', '전체']]

export default function ArenaPage({ state, send, onLogout }) {
  const [arena, setArenaRaw] = useState(() => { try { return sessionStorage.getItem('odyssey-arena') ?? 'all' } catch { return 'all' } })
  const setArena = a => { try { sessionStorage.setItem('odyssey-arena', a) } catch {} ; setArenaRaw(a) }
  const [toast, setToast] = useState(null)
  const flash = (r, okText) => { sfx(r?.ok ? 'ok' : 'err'); setToast(r?.ok ? { ok: true, text: okText } : { ok: false, text: r?.error ?? '실패했소' }); setTimeout(() => setToast(null), 2400) }
  const time = useCountdown(state)
  const urgent = useUrgent(time, state.paused !== null, false)
  const splash = usePhaseSplash(state, 2000)
  const phase = state.phases.find(p => p.id === state.phase)?.name ?? (state.phase === 'lobby' ? '시작 전' : '종료')
  const list = (state.battles ?? []).filter(b => b.kind === 'multi' && (arena === 'all' || b.arena === arena)) // 전장은 다팀전만
    .sort((a, b) => (a.status === 'done') - (b.status === 'done'))
  const bonuses = (state.battles ?? []).filter(b => b.kind === 'auto' && b.bonus && (arena === 'all' || b.arena === arena))
  const name = id => state.teams.find(t => t.id === id)?.name ?? id
  const bonus = async (b, success) => {
    if (!confirm(success ? `${name(b.winner)} 성공으로 넣겠소? 드라크마 ${RULES.soloBonus}개를 주오.` : `${name(b.winner)} 실패로 넣겠소? 땅은 그대로요.`)) return
    flash(await send('battle:bonus', { battleId: b.id, success }), success ? `성공 · 드라크마 +${RULES.soloBonus}` : '실패 처리했소')
  }
  const color = TERRAIN[arena]?.color ?? 'var(--wine)'

  return (
    <div className="mobile">
      <header className="m-top" style={{ '--c': color }}>
        <div><b>{ARENAS.find(a => a[0] === arena)[1]} 전장</b><small>{state.round}R · {phase}</small></div>
        <div className="m-right"><LogoutButton onLogout={onLogout} className="m-logout" /><SoundToggle className="m-sound" /><div className={`m-timer ${urgent ? 'urgent' : ''}`}>{time ?? '—'}</div></div>
      </header>
      <nav className="m-seg">{ARENAS.map(([k, v]) => <button key={k} className={arena === k ? 'on' : ''} onClick={() => setArena(k)}>{v}</button>)}</nav>
      <main className="m-body">
        {state.phase !== 'battle' && <p className="m-note">결과는 <b>전투</b> 때만 넣을 수 있소.</p>}
        {list.length === 0 && bonuses.length === 0 ? <p className="m-empty">이 전장에 배정된 전투가 없소</p>
          : list.map(b => <BattleResult key={b.id} battle={b} teams={state.teams} send={send} flash={flash} />)}
        {bonuses.map(b => (
          <div key={b.id} className={`br ${b.bonus === 'pending' ? 'pending' : 'done'}`}>
            <div className="br-head"><b>{NODE[b.target].name}</b><span className="br-kind">보너스 미니게임 · {name(b.winner)} 혼자</span>{b.bonus !== 'pending' && <span className="br-done">완료</span>}</div>
            {b.game && <div className="br-game"><span>미니게임</span><b>{b.game}</b></div>}
            <p className="m-note">빈 땅을 그냥 점령했소. 같은 게임을 함께 하고, 기준을 넘기면 성공 (드라크마 +{RULES.soloBonus}). 실패해도 땅은 그대로요.</p>
            {b.bonus === 'pending' ? (
              <div className="row-btns"><button className="mini ok" disabled={state.phase !== 'battle'} onClick={() => bonus(b, true)}>성공</button><button className="mini" disabled={state.phase !== 'battle'} onClick={() => bonus(b, false)}>실패</button></div>
            ) : <p className="m-note"><b>{b.bonus === 'success' ? `성공 · 드라크마 +${RULES.soloBonus} 지급함` : '실패'}</b></p>}
          </div>
        ))}
      </main>
      {toast && <div className={`toast ${toast.ok ? 'ok' : 'err'}`}>{toast.text}</div>}
      <NoticeBar notice={state.notice} />
      <PhaseBanner splash={splash} compact />
    </div>
  )
}
