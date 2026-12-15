// 공개 화면: 빔프로젝터(1920×1080)에 띄우는 화면. 숨긴 정보는 받지도 않는다.
import { useState } from 'react'
import { usePhaseSplash, PhaseBanner, useUrgent, useNewlyDone, sfx, LogoutButton } from './fx.jsx'
import GameMap, { NODE } from './GameMap.jsx'
import { useCountdown } from './TeamPage.jsx'
import { teamColor, TERRAIN, PHASE_HINT } from './theme.js'
import JoinQR from './JoinQR.jsx'
import { Flag } from './icons.jsx'
import { RULES } from '../../shared/rules.js'

const ARENA = { plain: '평야 전장', mountain: '산 전장', island: '섬 전장', capital: '수도 공방 (수비 나라 자리)', quiz: '단독 진입 (각 나라 자리에서 문제)' }
const KIND = { multi: '다팀전', quiz: '단독 진입', raid: '수도 침공', auto: '무혈 점령', cancel: '침공 취소' }

function TeamChip({ team, rank }) {
  if (!team) return null
  return <span className="s-chip" style={{ '--c': teamColor(team.id) }}>{rank ? <i>{rank}</i> : null}{team.name}</span>
}

export default function ScreenPage({ state, onLogout }) {
  const time = useCountdown(state)
  const splash = usePhaseSplash(state, 3400)
  const urgent = useUrgent(time, state.paused !== null)
  const [fresh, setFresh] = useState(new Set())
  useNewlyDone(state.battles ?? [], ids => { sfx('reveal'); setFresh(new Set(ids)); setTimeout(() => setFresh(new Set()), 2500) })
  const team = id => state.teams.find(t => t.id === id)

  // 영토 수 (공개 정보)
  const counts = Object.fromEntries(state.teams.map(t => [t.id, 0]))
  for (const r of Object.values(state.regions)) if (r.owner) counts[r.owner] += 1
  const board = [...state.teams].sort((a, b) => counts[b.id] - counts[a.id])
  const max = Math.max(1, ...Object.values(counts))

  const battles = state.battles ?? []
  const pending = new Set(battles.filter(b => b.status !== 'done').map(b => b.target))
  const arenas = Object.keys(ARENA).map(a => [a, battles.filter(b => (a === 'quiz' ? b.kind === 'quiz' : b.arena === a && b.kind !== 'auto' && b.kind !== 'quiz' && b.kind !== 'cancel'))]).filter(([, l]) => l.length)
  const autos = battles.filter(b => b.kind === 'auto')
  const cancels = battles.filter(b => b.kind === 'cancel')

  return (
    <div className="screen">
      <LogoutButton onLogout={onLogout} className="s-logout" />
      <header className="s-top">
        <div className="s-title">오디세이아</div>
        <div className="s-phase">
          <div className="s-round">{state.phase === 'ended' ? '게임 종료' : state.round ? `제 ${state.round} 라운드` : '출항 준비'}<small> / {state.rounds}</small></div>
          <div className="s-steps">{state.phases.map(p => <span key={p.id} className={p.id === state.phase ? 'on' : ''}>{p.name}</span>)}</div>
        </div>
        <div className={`s-timer ${state.paused !== null ? 'paused' : ''} ${urgent ? 'urgent' : ''}`}>{time ?? '—'}{state.paused !== null && <small>일시정지</small>}</div>
      </header>

      <main className="s-main">
        <div className="s-map"><GameMap regions={state.regions} teams={state.teams} highlight={pending} /></div>
        <aside className="s-side">
          {arenas.length > 0 || autos.length > 0 || cancels.length > 0 ? (
            <section>
              <h2>이번 라운드 전투</h2>
              {arenas.map(([a, list]) => (
                <div key={a} className="s-arena">
                  <h3 style={{ color: TERRAIN[a]?.color ?? 'var(--wine)' }}>{ARENA[a]}</h3>
                  {list.map(b => (
                    <div key={b.id} className={`s-battle ${b.status} ${fresh.has(b.id) ? 'fresh' : ''}`}>
                      <div className="s-b-head"><b>{NODE[b.target].name}</b><span>{KIND[b.kind]}</span>{b.status === 'done' ? <em className="stamp">완료</em> : <em className="wait">대기</em>}</div>
                      {b.game && <div className="s-b-game">{b.game}</div>}
                      {state.rooms?.[b.target] && b.status !== 'done' && <div className="s-b-room">📍 {state.rooms[b.target]}</div>}
                      <div className="s-b-teams">
                        {b.kind === 'raid' && <><TeamChip team={team(b.defender)} /><span className="vs">수비</span></>}
                        {(b.ranking ?? b.teams).filter(id => id !== b.defender).map((id, i) => <TeamChip key={id} team={team(id)} rank={b.ranking ? b.ranking.indexOf(id) + 1 : null} />)}
                        {b.kind === 'quiz' && <span className="vs">문제 1개</span>}
                      </div>
                      {b.status === 'done' && b.kind === 'quiz' && <div className="s-b-res">{b.winner ? `${team(b.winner)?.name} 점령` : '점령 실패'}</div>}
                    </div>
                  ))}
                </div>
              ))}
              {autos.length > 0 && <div className="s-arena"><h3>무혈 점령</h3>{autos.map(b => <div key={b.id} className="s-battle done"><b>{NODE[b.target].name}</b> ← <TeamChip team={team(b.winner)} /></div>)}</div>}
              {cancels.length > 0 && <div className="s-arena"><h3>침공 취소 (드라크마 부족)</h3>{cancels.map(b => <div key={b.id} className="s-battle done"><b>{NODE[b.target].name}</b> ← <TeamChip team={team(b.teams[0])} /></div>)}</div>}
            </section>
          ) : (
            <section>
              <h2>영토 현황</h2>
              <ul className="s-board">
                {board.map(t => (
                  <li key={t.id} style={{ '--c': teamColor(t.id) }}>
                    <span className="s-flag"><Flag capital={t.capitalId} color={teamColor(t.id)} size={48} /></span>
                    <span className="s-name">{t.name}<small>{t.capitalId ? NODE[t.capitalId].name : ''}</small></span>
                    <span className="s-bar"><span style={{ width: `${counts[t.id] / max * 100}%` }} /></span>
                    <span className="s-num">{counts[t.id]}</span>
                  </li>
                ))}
              </ul>
              <p className="s-note">명성은 전쟁이 끝날 때 공개되오</p>
              {Object.keys(state.rooms ?? {}).length > 0 && (
                <div className="s-rooms"><h3>전장 교실</h3>
                  <ul>{Object.entries(state.rooms).filter(([id]) => NODE[id]).map(([id, r]) => <li key={id}><b>{NODE[id].name}</b><span>{r}</span></li>)}</ul>
                </div>
              )}
              {state.phase === 'lobby' ? <JoinQR url={state.publicUrl} size={260} label="각 나라 지휘소로 들어오시오" />
                : state.publicUrl && <p className="s-url">접속 주소 · {state.publicUrl.replace(/^https?:\/\//, '')}/team</p>}
            </section>
          )}
        </aside>
      </main>

      {state.notice && <div className="s-notice" key={state.notice.at}>{state.notice.text}</div>}

      <PhaseBanner splash={splash} hint={splash && PHASE_HINT[splash.phase]} />

      {state.phase === 'ended' && state.fame && !splash && (
        <div className="s-final">
          <h1>신들이 기억할 이름</h1>
          <ol>
            {[...state.teams].sort((a, b) => state.fame[a.id].rank - state.fame[b.id].rank).map((t, i) => {
              const f = state.fame[t.id]
              return (
                <li key={t.id} className={`r${f.rank}`} style={{ '--c': teamColor(t.id), '--d': `${(state.teams.length - 1 - i) * .7 + .6}s` }}>
                  <span className="f-rank">{f.rank}</span><span className="f-flag"><Flag capital={t.capitalId} color={teamColor(t.id)} size={56} /></span>
                  <span className="f-name">{t.name}</span>
                  <span className="f-parts">영토 {f.territory} · 수도 {f.capital} · 약탈 {f.raid} · 델포이 {f.center} · 신탁 {f.oracle} · 봉헌 {f.offering}<br />동점 비교: 땅 {f.lands}곳 · 남은 돈 {f.drachma}</span>
                  <span className="f-total">{f.total}</span>
                </li>
              )
            })}
          </ol>
        </div>
      )}
    </div>
  )
}
