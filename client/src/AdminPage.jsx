// 운영진(총괄) 화면: 노트북 1대. 진행·팀 관리·전투 결과·공지·백업
import { downloadTimelapse } from './timelapse.js'
import { josa } from '../../shared/josa.js'
import { useState, useRef } from 'react'
import GameMap, { NODE } from './GameMap.jsx'
import BattleResult from './BattleResult.jsx'
import { useCountdown } from './TeamPage.jsx'
import { sfx, useUrgent, SoundToggle, LogoutButton } from './fx.jsx'
import JoinQR from './JoinQR.jsx'
import { Flag } from './icons.jsx'
import { teamColor } from './theme.js'
import { RULES, ORACLE_CARDS } from '../../shared/rules.js'
import map from '../../shared/map.json'

const CAPITALS = map.nodes.filter(n => n.type === 'capital')
const LABEL = { nextPhase: '단계 넘기기', adjust: '드라크마 조정', setTeam: '팀 설정', seatBonus: '자리 보너스', dealOracles: '신탁 배분', reset: '초기화', restore: '되돌리기', restoreJson: '파일 복구', result: '전투 결과', study: '문제 풀이' }
const fmt = t => new Date(t).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

// 받침에 따라 '로'/'으로' (ㄹ 받침은 '로')
const withRo = w => josa(w, '으로')

function Controls({ state, send, flash, onLogout }) {
  const time = useCountdown(state)
  const urgent = useUrgent(time, state.paused !== null, false)
  const [notice, setNotice] = useState('')
  const phaseIdx = state.phases.findIndex(p => p.id === state.phase)
  const nextLabel = state.phase === 'lobby' ? '게임 시작 (1라운드)'
    : state.phase === 'ended' ? '종료됨'
    : state.phase === 'settle' ? (state.round >= state.rounds ? '게임 종료' : `${state.round + 1}라운드 시작`)
    : withRo(state.phases[phaseIdx + 1]?.name ?? '')
  const [busy, setBusy] = useState(false)
  const next = async () => {
    if (busy) return
    if (state.phase === 'settle' && state.round >= state.rounds && !confirm('게임을 끝낼까요? (명성·순위는 운영 본부에만 보이고, 화면엔 「게임 종료」만 뜹니다)')) return
    setBusy(true)
    // 보고 있던 단계를 같이 보내서, 두 번 눌러도 한 단계만 넘어가게
    flash(await send('admin:nextPhase', { from: state.phase, round: state.round }), '다음 단계로 넘어갔소')
    setBusy(false)
  }
  return (
    <header className="a-top">
      <div className="a-title">오디세이아 <small>운영 본부</small>{state.publicUrl ? <a className="a-url" href={state.publicUrl} target="_blank" rel="noreferrer"><i />{state.publicUrl.replace(/^https?:\/\//, '')}</a> : <span className="a-url off"><i />접속 주소 없음 · 와이파이 확인</span>}</div>
      <div className="a-phase">
        <b>{state.round ? `${state.round} / ${state.rounds} 라운드` : '시작 전'}</b>
        <div className="hud-steps">{state.phases.map(p => <span key={p.id} className={p.id === state.phase ? 'on' : ''}>{p.name}</span>)}</div>
      </div>
      <div className={`a-timer ${state.paused !== null ? 'paused' : ''} ${urgent ? 'urgent' : ''}`}>{time ?? '—'}</div>
      <div className="a-btns">
        <SoundToggle className="a-sound" />
        <LogoutButton onLogout={onLogout} className="a-logout" />
        <button onClick={async () => flash(await send('admin:pause'), state.paused !== null ? '재개' : '일시정지')} disabled={!state.phaseEndsAt && state.paused === null}>{state.paused !== null ? '▶ 재개' : '⏸ 일시정지'}</button>
        {state.phase === 'ended'
          ? <><button onClick={async () => { const r = await downloadTimelapse(state, send); if (!r?.ok) flash(r, '') }}>🎬 타임랩스 받기</button><button className="primary" onClick={() => downloadFameCsv(state)}>📥 결과 CSV 받기</button></>
          : <button className="primary" onClick={next} disabled={busy}>{nextLabel} ▶</button>}
      </div>
      <form className="a-notice" onSubmit={async e => { e.preventDefault(); flash(await send('admin:notice', { text: notice }), notice ? '공지 게시' : '공지 내림'); setNotice('') }}>
        <input value={notice} onChange={e => setNotice(e.target.value)} placeholder={state.notice ? `현재 공지: ${state.notice.text}` : '공개 화면 공지'} maxLength={120} />
        <button>{notice ? '게시' : '내리기'}</button>
      </form>
    </header>
  )
}

// 명성 결과를 엑셀에서 열리는 CSV로 내려받기 (순위순)
function downloadFameCsv(state) {
  const fame = state.fameNow ?? {}
  const teams = Object.values(state.full.teams).sort((a, b) => (fame[a.id]?.rank ?? 99) - (fame[b.id]?.rank ?? 99))
  const head = ['순위', '나라', '수도', '명성 합계', '영토', '수도 보유', '수도 약탈', '델포이', '비밀 신탁', '신전 봉헌', '땅 개수', '약탈 횟수', '남은 드라크마']
  const rows = teams.map(t => { const f = fame[t.id] ?? {}; return [f.rank, t.name, t.capitalId ? NODE[t.capitalId].name : '', f.total, f.territory, f.capital, f.raid, f.center, f.oracle, f.offering, f.lands, t.stats.raids, t.drachma] })
  const q = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
  const csv = '\uFEFF' + [head, ...rows].map(r => r.map(q).join(',')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const d = new Date(), p = n => String(n).padStart(2, '0')
  a.download = `오디세이아-결과-${d.getMonth() + 1}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.csv`
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

function TeamsTab({ state, send, flash }) {
  const F = state.full
  const [adj, setAdj] = useState({})
  const adjBusy = useRef(false)
  const orders = F.orders ?? {}
  return (
    <table className="a-table a-teams">
      <colgroup><col className="c-name" /><col className="c-dev" /><col className="c-dr" /><col className="c-adj" /><col className="c-fame" /><col /><col /><col /><col /></colgroup>
      <thead><tr><th>팀</th><th>기기</th><th>드라크마</th><th>조정</th><th>명성</th><th>이번 라운드 부대 · 명령</th><th>영토</th><th>신탁</th><th>기록</th></tr></thead>
      <tbody>
        {Object.values(F.teams).map(t => {
          const owned = Object.entries(F.regions).filter(([, r]) => r.owner === t.id).map(([id]) => NODE[id].name)
          const ord = Object.fromEntries((orders[t.id] ?? []).map(o => [o.unitId, o]))
          const v = adj[t.id] ?? ''
          const fm = state.fameNow?.[t.id]
          return (
            <tr key={t.id}>
              <td><span className="a-flag"><Flag capital={t.capitalId} color={teamColor(t.id)} size={34} /></span><b>{t.name}</b><br /><small>{t.capitalId ? NODE[t.capitalId].name : '수도 없음'}</small></td>
              <td className={state.presence?.[t.id] ? 'on' : 'off'}>{state.presence?.[t.id] ?? 0}대</td>
              <td className="num">{t.drachma}</td>
              <td>
                <form className="adj" onSubmit={async e => { e.preventDefault(); const n = Number(v); if (!n || adjBusy.current) return; adjBusy.current = true; setAdj(a => ({ ...a, [t.id]: '' })); flash(await send('admin:adjust', { teamId: t.id, drachma: n, reason: '수동 조정' }), `${t.name} ${n > 0 ? '+' : ''}${n}`); adjBusy.current = false }}>
                  <input value={v} onChange={e => setAdj(a => ({ ...a, [t.id]: e.target.value }))} placeholder="±" inputMode="numeric" />
                  <button className="mini">적용</button>
                </form>
              </td>
              <td className="fame-cell">{fm ? <><b className="num">{fm.total}</b> <small>{fm.rank}위</small><br /><small>영토 {fm.territory} · 수도 {fm.capital} · 약탈 {fm.raid}<br />델포이 {fm.center} · 신탁 {fm.oracle} · 봉헌 {fm.offering}</small></> : '—'}</td>
              <td className="units-cell">
                {t.units.length === 0 ? <small>—</small> : t.units.map(u => {
                  const o = ord[u.id]
                  return <div key={u.id}>{RULES.units[u.type].name} {o ? <>· {o.from ? `${NODE[o.from].name} → ` : ''}<b>{NODE[o.to].name}</b></> : <small>· 명령 없음</small>}</div>
                })}
              </td>
              <td><small>{owned.join(', ') || '—'}</small></td>
              <td><small>{ORACLE_CARDS.find(c => c.id === t.oracleId)?.text ?? '—'}</small></td>
              <td><small>약탈 {t.stats.raids} · 피약탈 {t.stats.raided} · 외교 {t.stats.channelsOpened} · 봉헌 {t.stats.offerings ?? 0}{t.study?.round === F.round ? ` · 문제 ${t.study.earned}` : ''}</small></td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

// 땅·수도마다 미니게임 교실. 바꾸면 팀·전장·공개 화면에 바로 뜨고, 그 땅에서 싸우는 팀에게 알림
function RoomSetup({ state, send, flash }) {
  const rooms = state.rooms ?? {}
  const [text, setText] = useState({})
  const battleAt = new Set((state.full.battles ?? []).filter(b => b.kind === 'multi' || b.kind === 'raid').map(b => b.target))
  const save = async (id, name) => {
    const v = text[id]; if (v === undefined || v.trim() === (rooms[id] ?? '')) return
    flash(await send('admin:setRoom', { place: id, room: v }), v.trim() ? `${name} → ${v.trim()}` : `${name} 교실 지움`)
    setText(t => { const n = { ...t }; delete n[id]; return n })
  }
  return (
    <section className="rooms">
      <h3>교실 안내 <small>땅·수도마다 미니게임 하는 곳 · 바꾸면 모든 화면에 바로 뜨오 (Enter 또는 칸 밖을 누르면 저장)</small></h3>
      <div className="room-grid">
        {GAME_SLOTS.map(([id, name, t]) => (
          <label key={id} className={battleAt.has(id) ? 'live' : ''}>
            <span>{name} <small>{t}{battleAt.has(id) ? ' · 이번 전투' : ''}</small></span>
            <input value={text[id] ?? rooms[id] ?? ''} placeholder="교실" maxLength={30}
              onChange={e => setText(x => ({ ...x, [id]: e.target.value }))}
              onBlur={() => save(id, name)} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} />
          </label>
        ))}
      </div>
    </section>
  )
}

function BattlesTab({ state, send, flash }) {
  const battles = state.full.battles ?? []
  const left = battles.filter(b => b.status !== 'done').length
  return (
    <>
      <RoomSetup state={state} send={send} flash={flash} />
      {!battles.length ? <p className="note">전투는 ③ 공개 때 자동으로 정해지오.</p> : <>
      <p className="note">{left ? `결과가 안 들어간 전투 ${left}개 · 모두 들어가야 정산으로 넘어가오` : '모든 전투 결과가 들어갔소'}{state.phase !== 'battle' ? ' · 결과는 전투 때만 넣을 수 있소' : ''}</p>
      <div className="br-grid">{battles.map(b => <BattleResult key={b.id} battle={b} teams={state.teams} send={send} flash={flash} room={state.rooms?.[b.target]}
        games={b.kind === 'multi' || b.kind === 'raid' ? (state.full.config.minigames?.[b.kind === 'raid' && !state.full.config.minigames?.[b.target]?.length ? 'capital' : b.target] ?? []) : undefined}
        onGame={async (battleId, game) => flash(await send('admin:setGame', { battleId, game }), '미니게임을 바꿨소')} />)}</div>
      </>}
    </>
  )
}

// 미니게임 목록: 지형별로 한 줄에 하나. 공개 때 라운드마다 전장별로 하나씩, 아직 안 한 것부터 위에서 차례로 배정
// 땅·수도마다 게임 목록: 그곳에서 전투가 날 때마다 목록을 차례로 돌림 (2개면 번갈아)
const TERRAIN_NAME = { plain: '평야', mountain: '산', island: '섬' }
const GAME_SLOTS = [
  ...['plain', 'mountain', 'island'].flatMap(t => map.nodes.filter(n => n.type !== 'capital' && n.terrain === t).map(n => [n.id, n.name, TERRAIN_NAME[t]])),
  ...map.nodes.filter(n => n.type === 'capital').map(n => [n.id, n.name, '수도 약탈전']),
]

function MinigameSetup({ state, send, flash }) {
  const M = state.full.config.minigames ?? {}
  const next = state.full.gameNext ?? {}
  const [text, setText] = useState(() => Object.fromEntries(GAME_SLOTS.map(([k]) => [k, (M[k] ?? []).join('\n')])))
  const save = async k => flash(await send('admin:setMinigames', { arena: k, list: text[k].split('\n') }), '저장했소')
  return (
    <section>
      <h3>미니게임 목록 <small>땅·수도마다 따로 · 한 줄에 하나 · 그 땅에서 전투가 날 때마다 위에서부터 차례로 돌림 (2개면 번갈아)</small></h3>
      <div className="mg-grid">
        {GAME_SLOTS.map(([k, v, t]) => {
          const list = M[k] ?? []
          return (
            <div key={k} className="mg">
              <b>{v} <small>{t}</small></b>
              <textarea rows={3} value={text[k]} onChange={e => setText(x => ({ ...x, [k]: e.target.value }))} />
              <div className="row"><small>{list.length}개{list.length ? ` · 다음: ${list[(next[k] ?? 0) % list.length]}` : ''}</small><button className="mini" onClick={() => save(k)}>저장</button></div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

// 문제 풀이 문제: CSV 파일을 올리면 서버에만 저장 (공개 저장소에 정답이 올라가지 않게)
function QuizSetup({ state, send, flash }) {
  const B = state.quizBank ?? { total: 0, easy: 0, normal: 0, hard: 0 }
  const [msg, setMsg] = useState(null)
  const upload = async file => {
    if (!file) return
    // 엑셀 기본 'CSV(쉼표로 분리)'는 한글이 EUC-KR이라, UTF-8로 안 읽히면 EUC-KR로 다시 읽는다
    const buf = await file.arrayBuffer()
    let csv
    try { csv = new TextDecoder('utf-8', { fatal: true }).decode(buf) } catch { csv = new TextDecoder('euc-kr').decode(buf) }
    const r = await send('admin:setQuestions', { csv })
    flash(r, `문제 ${r.stats?.total ?? 0}개를 올렸소`)
    setMsg(r.ok ? (r.skipped ? `${r.skipped}줄은 건너뜀: ${r.errors.join(' / ')}` : null) : null)
  }
  return (
    <section>
      <h3>문제 풀이 문제 <small>CSV: 난이도, 종류, 문제, 보기1~보기5(비우면 주관식), 정답(여러 개면 | 로)</small></h3>
      <p className="note">지금 {B.total}개 · 쉬움 {B.easy} · 보통 {B.normal} · 어려움 {B.hard}. 다 떨어지면 암산 문제가 자동으로 나오오. 새로 올리면 기존 문제를 바꾸고 나라별 푼 기록도 처음부터요.</p>
      <label className="mini file">CSV 올리기<input type="file" accept=".csv,text/csv" hidden onChange={e => { upload(e.target.files[0]); e.target.value = '' }} /></label>
      {msg && <p className="note">{msg}</p>}
    </section>
  )
}

function SetupTab({ state, send, flash }) {
  const F = state.full
  const [names, setNames] = useState({})
  const [pins, setPins] = useState({})
  const [seat, setSeat] = useState([])
  const [cfg, setCfg] = useState({ rounds: F.config.rounds, ...Object.fromEntries(F.config.phases.map(p => [p.id, Math.round(p.seconds / 60 * 10) / 10])) })
  return (
    <div className="setup">
      <section>
        <h3>팀 설정</h3>
        <table className="a-table">
          <thead><tr><th>팀</th><th>이름</th><th>수도</th><th>비밀번호</th></tr></thead>
          <tbody>
            {Object.values(F.teams).map(t => (
              <tr key={t.id}>
                <td><span className="dot" style={{ background: teamColor(t.id) }} /> {t.id}</td>
                <td><form className="adj" onSubmit={async e => { e.preventDefault(); flash(await send('admin:setTeam', { teamId: t.id, name: names[t.id] }), '이름 변경') }}>
                  <input defaultValue={t.name} onChange={e => setNames(n => ({ ...n, [t.id]: e.target.value }))} /><button className="mini">저장</button></form></td>
                <td><select value={t.capitalId ?? ''} onChange={async e => flash(await send('admin:setTeam', { teamId: t.id, capitalId: e.target.value || null }), '수도 배정')}>
                  <option value="">—</option>
                  {CAPITALS.map(c => <option key={c.id} value={c.id} disabled={Object.values(F.teams).some(o => o.id !== t.id && o.capitalId === c.id)}>{c.name}</option>)}
                </select></td>
                <td><form className="adj" onSubmit={async e => { e.preventDefault(); flash(await send('admin:setTeamPin', { teamId: t.id, pin: pins[t.id] }), '비밀번호 변경 (기존 접속 끊김)'); setPins(p => ({ ...p, [t.id]: '' })) }}>
                  <input value={pins[t.id] ?? ''} placeholder={state.pins?.teams?.[t.id] ?? ''} onChange={e => setPins(p => ({ ...p, [t.id]: e.target.value }))} /><button className="mini">변경</button></form></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h3>접속 주소 {!state.publicUrl && <small>와이파이 주소를 찾지 못했소 · 노트북 와이파이 연결을 확인하시오</small>}</h3>
        {state.publicUrl && (
          <div className="qr-row">
            {[['/team', '팀 화면'], ['/screen', '공개 화면'], ['/arena', '전장 (패드)']].map(([p, l]) => <JoinQR key={p} url={state.publicUrl} path={p} size={120} label={l} />)}
          </div>
        )}
      </section>

      <section>
        <h3>자리 배정 보너스 {F.seatBonusApplied && <small>지급 완료</small>}</h3>
        <p className="note">자리를 고른 순서대로 팀을 누르시오. 5·6등 +1, 7등 +2</p>
        <div className="br-teams">
          {Object.values(F.teams).map(t => { const i = seat.indexOf(t.id); return (
            <button key={t.id} className={`br-chip pick ${i >= 0 ? 'on' : ''}`} style={{ '--c': teamColor(t.id) }} onClick={() => setSeat(s => s.includes(t.id) ? s.filter(x => x !== t.id) : [...s, t.id])}>{i >= 0 && <i>{i + 1}</i>}{t.name}</button>) })}
        </div>
        <button className="mini ok" disabled={seat.length !== 7 || F.seatBonusApplied} onClick={async () => flash(await send('admin:seatBonus', { order: seat }), '보너스 지급')}>보너스 지급</button>
      </section>

      <section>
        <h3>비밀 신탁</h3>
        <button className="mini" disabled={state.phase !== 'lobby' && Object.values(F.teams).some(t => t.oracleId)} onClick={async () => flash(await send('admin:dealOracles'), '신탁 카드 배분')}>무작위로 나눠주기</button>
        <small> 시작 전에는 다시 누르면 새로 섞이오 · 시작 뒤에는 아직 안 나눠줬을 때 한 번만</small>
      </section>

      <MinigameSetup {...{ state, send, flash }} />
      <QuizSetup {...{ state, send, flash }} />

      <section>
        <h3>라운드·시간 (분)</h3>
        <form className="cfg" onSubmit={async e => { e.preventDefault(); flash(await send('admin:config', { rounds: cfg.rounds, phases: Object.fromEntries(F.config.phases.map(p => [p.id, Math.round(cfg[p.id] * 60)])) }), '설정 저장 (다음 단계부터 적용)') }}>
          <label>라운드 수 <input value={cfg.rounds} onChange={e => setCfg(c => ({ ...c, rounds: e.target.value }))} /></label>
          {F.config.phases.map(p => <label key={p.id}>{p.name} <input value={cfg[p.id]} onChange={e => setCfg(c => ({ ...c, [p.id]: e.target.value }))} /></label>)}
          <button className="mini ok">저장</button>
        </form>
        <p className="note">한 라운드 = {F.config.phases.reduce((a, p) => a + p.seconds, 0) / 60}분</p>
      </section>
    </div>
  )
}

function TalkTab({ state }) {
  const F = state.full
  const name = id => F.teams[id]?.name ?? id
  const chs = (F.channels ?? []).filter(c => c.round === F.round)
  return (
    <div className="talk">
      <section>
        <h3>이번 라운드 외교 ({chs.length})</h3>
        {chs.map(c => (
          <div key={c.id} className="a-ch">
            <div className="a-ch-head">{c.members.map(name).join(' · ')}{c.invited.length ? ` (대기: ${c.invited.map(name).join(', ')})` : ''} <small>{c.status}</small></div>
            {c.messages.map((m, i) => <div key={i} className="msg" style={{ '--c': teamColor(m.from) }}><b>{name(m.from)} · {fmt(m.at)}</b>{m.text}</div>)}
          </div>
        ))}
      </section>
      <section>
        <h3>기록</h3>
        <ul className="a-log">{F.log.slice(-80).reverse().map((l, i) => <li key={i}><small>{fmt(l.at)}</small> <b>{F.teams[l.actor]?.name ?? l.actor}</b> {l.action} <code>{JSON.stringify(l.detail)}</code></li>)}</ul>
      </section>
    </div>
  )
}

function BackupTab({ state, send, flash }) {
  const [confirmText, setConfirmText] = useState('')
  const download = async () => {
    const r = await send('admin:backup')
    if (!r.ok) return flash(r)
    const blob = new Blob([JSON.stringify(r.backup, null, 2)], { type: 'application/json' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `odyssey-${state.round}R-${state.phase}-${Date.now()}.json`; a.click()
  }
  const upload = async e => {
    const f = e.target.files[0]; if (!f) return
    if (!confirm(`${f.name} 파일로 게임 상태를 덮어쓸까요?`)) return
    flash(await send('admin:restoreJson', { json: await f.text() }), '백업 파일로 복구')
  }
  return (
    <div className="backup">
      <section>
        <h3>자동 백업 <small>중요한 조작 직전마다 저장 · 최근 40개</small></h3>
        <table className="a-table">
          <thead><tr><th>시각</th><th>조작 직전</th><th>라운드·단계</th><th /></tr></thead>
          <tbody>
            {(state.snapshots ?? []).map(s => (
              <tr key={s.id}><td>{fmt(s.at)}</td><td>{LABEL[s.label] ?? s.label}</td><td>{s.phase === 'lobby' ? '시작 전' : s.phase === 'ended' ? '게임 종료' : `${s.round}R · ${state.phases.find(p => p.id === s.phase)?.name ?? s.phase}`}</td>
                <td><button className="mini" onClick={async () => { if (confirm(`${fmt(s.at)} 상태로 되돌리겠소? (지금 상태도 백업되오)`)) flash(await send('admin:restore', { id: s.id }), '되돌렸소') }}>이 시점으로 되돌리기</button></td></tr>
            ))}
          </tbody>
        </table>
      </section>
      <section>
        <h3>파일 백업</h3>
        <div className="row-btns"><button className="mini ok" onClick={download}>지금 상태 내려받기</button><label className="mini file">백업 파일로 복구<input type="file" accept=".json" onChange={upload} hidden /></label></div>
      </section>
      <section>
        <h3>게임 초기화</h3>
        <p className="note">팀 이름·수도만 남기고 모두 처음으로 돌아가오. 입력: <b>초기화</b></p>
        <div className="row-btns"><input value={confirmText} onChange={e => setConfirmText(e.target.value)} placeholder="초기화" /><button className="mini" onClick={async () => flash(await send('admin:reset', { confirm: confirmText }), '초기화 완료')}>초기화</button></div>
      </section>
    </div>
  )
}

export default function AdminPage({ state, send, onLogout }) {
  const [tab, setTab] = useState('teams')
  const [toast, setToast] = useState(null)
  const flash = (r, okText) => { sfx(r?.ok ? 'ok' : 'err'); setToast(r?.ok ? { ok: true, text: okText } : { ok: false, text: r?.error ?? '실패했소' }); setTimeout(() => setToast(null), 2600) }
  const pending = (state.full.battles ?? []).filter(b => b.status !== 'done').length
  const TABS = [['teams', '팀 현황'], ['battles', `전투${pending ? ` (${pending})` : ''}`], ['setup', '준비·설정'], ['talk', '외교·기록'], ['backup', '백업']]
  const P = { state, send, flash }
  return (
    <div className="admin">
      <Controls {...P} onLogout={onLogout} />
      <main className="a-main">
        <aside className="a-map">
          <GameMap regions={state.regions} teams={state.teams} highlight={new Set((state.full.battles ?? []).filter(b => b.status !== 'done').map(b => b.target))} />
          <div className="a-online">{['screen', 'arena', 'staff'].map(r => <span key={r} className={state.presence?.[r] ? 'on' : ''}>{{ screen: '공개 화면', arena: '전장', staff: '수도 전담' }[r]} {state.presence?.[r] ?? 0}</span>)}</div>
        </aside>
        <section className="a-panel">
          <nav className="a-tabs">{TABS.map(([k, v]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{v}</button>)}</nav>
          <div className="a-body">
            {tab === 'teams' && <TeamsTab {...P} />}
            {tab === 'battles' && <BattlesTab {...P} />}
            {tab === 'setup' && <SetupTab {...P} />}
            {tab === 'talk' && <TalkTab {...P} />}
            {tab === 'backup' && <BackupTab {...P} />}
          </div>
        </section>
      </main>
      {toast && <div className={`toast ${toast.ok ? 'ok' : 'err'}`}>{toast.text}</div>}
    </div>
  )
}
