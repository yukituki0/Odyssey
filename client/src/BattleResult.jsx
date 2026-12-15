// 전투 결과 입력 카드 (운영진 화면·전장 화면 공용)
//  다팀전·수도 침공: 팀을 1등부터 차례로 눌러 순위 입력
//  운영진전: 승/패
import { useState } from 'react'
import { NODE } from './GameMap.jsx'
import { teamColor } from './theme.js'

const KIND = { multi: '다팀전', quiz: '단독 진입 · 문제', raid: '수도 침공', auto: '무혈 점령', cancel: '침공 취소' }
const ARENA = { plain: '평야', mountain: '산', island: '섬', capital: '수도' }

// games: 운영진 화면에서만 넘김 → 미니게임을 바꿀 수 있는 목록
export default function BattleResult({ battle: b, teams, send, flash, event = 'battle:result', games, onGame, room }) {
  const [rank, setRank] = useState([])
  const name = id => teams.find(t => t.id === id)?.name ?? id
  const all = b.kind === 'raid' ? [b.defender, ...b.teams] : b.teams
  const submit = async result => {
    const r = await send(event, { battleId: b.id, result })
    flash?.(r, `${NODE[b.target].name} 결과 입력`)
    if (r.ok) setRank([])
  }

  return (
    <div className={`br ${b.status}`}>
      <div className="br-head">
        <b>{NODE[b.target].name}</b>
        <span className="br-kind">{ARENA[b.arena]} · {KIND[b.kind]}</span>
        {b.status === 'done' && <span className="br-done">완료</span>}
      </div>
      {room && <div className="br-room">📍 {room}</div>}

      {(b.game || games) && (
        <div className="br-game">
          <span>미니게임</span>
          {games ? (
            <select value={b.game ?? ''} onChange={e => onGame(b.id, e.target.value)}>
              <option value="">(정하지 않음)</option>
              {[...new Set([...(b.game ? [b.game] : []), ...games])].map(g => <option key={g}>{g}</option>)}
            </select>
          ) : <b>{b.game}</b>}
        </div>
      )}
      {b.status === 'done' ? (
        <div className="br-result">
          {b.ranking ? b.ranking.map((id, i) => <span key={id} className="br-chip" style={{ '--c': teamColor(id) }}><i>{i + 1}</i>{name(id)}</span>)
            : b.kind === 'cancel' ? `${name(b.teams[0])} 침공 취소 (드라크마 부족)`
            : b.kind === 'quiz' ? (b.winner ? `${name(b.winner)} 점령` : `${name(b.teams[0])} 점령 실패`)
            : `${name(b.winner)} 점령`}
          {b.indemnity && Object.entries(b.indemnity).map(([id, n]) => <small key={id} className="br-ind">{name(id)} → {name(b.winner)} 배상금 {n}</small>)}
        </div>
      ) : b.kind === 'quiz' ? (
        <div className="br-staff">
          <span className="br-chip" style={{ '--c': teamColor(b.teams[0]) }}>{name(b.teams[0])}</span> 문제 1개
          <button className="mini ok" onClick={() => submit({ win: true })}>정답 · 점령</button>
          <button className="mini" onClick={() => submit({ win: false })}>오답</button>
        </div>
      ) : (
        <>
          <div className="br-hint">{b.kind === 'raid' ? '수비 팀 포함, ' : ''}1등부터 차례로 누르시오</div>
          <div className="br-teams">
            {all.map(id => {
              const i = rank.indexOf(id)
              return (
                <button key={id} className={`br-chip pick ${i >= 0 ? 'on' : ''}`} style={{ '--c': teamColor(id) }}
                  onClick={() => setRank(r => (r.includes(id) ? r.filter(x => x !== id) : [...r, id]))}>
                  {i >= 0 && <i>{i + 1}</i>}{name(id)}{id === b.defender && ' (수비)'}
                </button>
              )
            })}
          </div>
          <div className="br-actions">
            <button className="mini" onClick={() => setRank([])}>다시</button>
            <button className="mini ok" disabled={rank.length !== all.length} onClick={() => submit({ ranking: rank })}>결과 확정</button>
          </div>
        </>
      )}
    </div>
  )
}
