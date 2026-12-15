// 팀 화면: 팀 노트북 1대에서 쓰는 메인 화면 (가로 1366px 이상 기준)
import { useEffect, useMemo, useRef, useState } from 'react'
import GameMap, { NODE } from './GameMap.jsx'
import { josa } from '../../shared/josa.js'
import { RULES } from '../../shared/rules.js'
import { buildGraph, reachable } from '../../shared/graph.js'
import map from '../../shared/map.json'
import { teamColor, TERRAIN, PHASE_HINT } from './theme.js'

const graph = buildGraph(map)
import { UnitIcon, Temple, Scroll, Eye, Drachma, Flag } from './icons.jsx'
import { sfx, usePhaseSplash, PhaseBanner, useUrgent, CountUp, useNewlyDone, SoundToggle, NoticeBar, LogoutButton } from './fx.jsx'

// 서버 시계 기준 남은 시간
export function useCountdown(state) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t) }, [])
  if (!state) return null
  // 서버 시계와의 차이는 상태를 받은 순간에 한 번만 잰다 (매번 재면 시간이 멈춰 보임)
  const skew = state.now && state._recvAt ? state._recvAt - state.now : 0
  const ms = state.paused ?? (state.phaseEndsAt ? state.phaseEndsAt - (now - skew) : null)
  if (ms === null) return null
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function Header({ state, onLogout }) {
  const me = state.me
  const time = useCountdown(state)
  const phase = state.phases.find(p => p.id === state.phase)
  const cap = me.capitalId && NODE[me.capitalId]
  const urgent = useUrgent(time, state.paused !== null)
  return (
    <header className="hud" style={{ '--team': teamColor(me.id) }}>
      <div className="hud-team">
        <span className="hud-flag"><Flag capital={me.capitalId} color={teamColor(me.id)} size={64} /></span>
        <div>
          <div className="hud-name">{me.name}</div>
          <div className="hud-sub">{cap ? `${cap.name} · ${cap.hero}의 나라` : '수도 미정'} · <span title="우리 나라 접속 기기">접속 {state.devices}</span></div>
        </div>
      </div>
      <div className="hud-phase">
        <div className="hud-round">{state.round ? `제 ${state.round} 라운드` : '출항 전'} <small>/ {state.rounds}</small></div>
        <div className="hud-steps">
          {state.phases.map(p => <span key={p.id} className={p.id === state.phase ? 'on' : ''}>{p.name}</span>)}
        </div>
        <div className="hud-hint">{PHASE_HINT[state.phase]}</div>
      </div>
      <div className={`hud-timer ${state.paused !== null ? 'paused' : ''} ${urgent ? 'urgent' : ''}`}>{time ?? '—'}<small>{state.paused !== null ? '일시정지' : phase?.name ?? ''}</small></div>
      <div className="hud-coin"><span className="coin-icon"><Drachma size={42} /></span><CountUp value={me.drachma} /><small>드라크마</small></div>
      <SoundToggle className="hud-sound" />
      <LogoutButton onLogout={onLogout} className="hud-logout" />
    </header>
  )
}

// ── 작전 탭: 부대 구매 + 명령 ──
function OrdersTab({ state, send, draft, picking, setPicking, flash }) {
  const me = state.me
  const [ask, setAsk] = useState(false) // 봉헌 확인 창
  const canBuy = state.phase === 'plan'
  const canOrder = state.phase === 'plan' || state.phase === 'orders'
  const buy = async type => flash(await send('team:buy', { type }), `${josa(RULES.units[type].name, '을를')} 모집했소`)
  const full = me.units.length >= RULES.maxUnitsPerRound

  return (
    <div className="tab-body">
      <h3>병영 <small>{me.units.length} / {RULES.maxUnitsPerRound}부대</small></h3>
      <div className="shop">
        {Object.entries(RULES.units).map(([k, u]) => (
          <button key={k} className="unit-card" disabled={!canBuy || full || me.drachma < u.cost} onClick={() => buy(k)}>
            <span className="u-icon"><UnitIcon type={k} size={38} /></span>
            <span className="u-name">{u.name}</span>
            <span className="u-desc">{`${u.route === 'land' ? '육로' : '뱃길'} ${u.range}칸${u.range > 1 ? '까지' : ''}`}</span>
            <span className="u-cost"><Drachma size={18} /> {u.cost}</span>
          </button>
        ))}
      </div>
      {!canBuy && <p className="note">부대는 작전·외교 때만 모집할 수 있소.</p>}
      {(me.raidRestUntil ?? 0) >= state.round && state.phase !== 'ended' && <p className="note">지난 라운드에 수도를 털었으니 이번 라운드는 수도 침공을 쉬오.</p>}
      {canBuy && full && <p className="note">이번 라운드에 모을 수 있는 부대를 다 모았소.</p>}

      <h3>신전 봉헌 <small>라운드당 한 번</small></h3>
      <div className="offering">
        <span className="of-icon"><Temple size={40} /></span>
        <div><b><Drachma size={18} /> {RULES.offering.cost} → 명성 +{RULES.offering.fame}</b><small>지금까지 {me.stats.offerings ?? 0}번 바쳤소</small></div>
        <button className="mini ok" disabled={!canBuy || me.drachma < RULES.offering.cost || (me.offeringRound === state.round && me.offeringUsed >= RULES.offering.perRound)}
          onClick={() => setAsk(true)}>
          {me.offeringRound === state.round && me.offeringUsed >= RULES.offering.perRound ? '이번 라운드 봉헌 끝' : '봉헌하기'}
        </button>
      </div>

      {ask && (
        <Confirm title="신전 봉헌" icon={<Temple size={56} />} yes="바치기" onNo={() => setAsk(false)}
          onYes={async () => { setAsk(false); flash(await send('team:offering'), '신전에 봉헌했소. 신들이 기뻐하오') }}>
          <div className="cf-trade"><span><Drachma size={26} /> {RULES.offering.cost}</span><i>→</i><span>명성 +{RULES.offering.fame}</span></div>
          <p>바친 드라크마는 돌려받을 수 없소. 이번 라운드에는 한 번만 바칠 수 있소.</p>
        </Confirm>
      )}

      <h3>출정 부대 <small>{me.units.length}개</small></h3>
      {me.units.length === 0 && <p className="note">아직 부대가 없소</p>}
      <ul className="units">
        {me.units.map(u => {
          const o = draft[u.id]
          const active = picking?.unitId === u.id
          return (
            <li key={u.id} className={active ? 'active' : ''}>
              <span className="u-icon"><UnitIcon type={u.type} size={26} /></span>
              <span className="u-name">{RULES.units[u.type].name}</span>
              <span className="u-route">
                {o ? <>{o.from ? NODE[o.from].name : ''}{o.from ? ' → ' : ''}<b>{NODE[o.to].name}</b></> : active ? (picking.from ? '지도에서 목적지를 고르시오' : '지도에서 출발지를 고르시오') : '명령 대기'}
              </span>
              {canBuy && !active && <button className="mini sell" title={`되팔면 드라크마 ${RULES.units[u.type].cost}개를 돌려받소`} onClick={async () => { if (active) setPicking(null); flash(await send('team:sell', { unitId: u.id }), `${josa(RULES.units[u.type].name, '을를')} 되팔았소`) }}>되팔기 <Drachma size={13} />{RULES.units[u.type].cost}</button>}
              {canOrder && (o
                ? <button className="mini" onClick={async () => flash(await send('team:clearOrder', { unitId: u.id }), '명령을 거두었소')}>취소</button>
                : <button className="mini" onClick={() => setPicking(active ? null : { unitId: u.id, type: u.type, from: null })}>{active ? '취소' : '명령'}</button>)}
            </li>
          )
        })}
      </ul>
      {me.units.length > 0 && (
        <p className={`note ${Object.keys(draft).length === me.units.length ? 'ok' : ''}`}>
          명령 {Object.keys(draft).length} / {me.units.length}{canOrder ? ' · 명령 제출이 끝날 때까지 바꿀 수 있소' : ''}
        </p>
      )}
    </div>
  )
}

// 확인 창 (브라우저 기본 confirm 대신)
function Confirm({ title, icon, children, yes = '확인', no = '그만두기', onYes, onNo }) {
  useEffect(() => {
    const k = e => { if (e.key === 'Escape') onNo(); if (e.key === 'Enter') onYes() }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [onYes, onNo])
  return (
    <div className="cf-back" onClick={onNo}>
      <div className="cf-box" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
        {icon && <div className="cf-icon">{icon}</div>}
        <div className="cf-title">{title}</div>
        <div className="cf-body">{children}</div>
        <div className="cf-btns"><button className="mini" onClick={onNo}>{no}</button><button className="primary" onClick={onYes}>{yes}</button></div>
      </div>
    </div>
  )
}

// ── 외교 탭 ──
function DiplomacyTab({ state, send, flash }) {
  const me = state.me
  const others = state.teams.filter(t => t.id !== me.id)
  const [invite, setInvite] = useState([])
  const [open, setOpen] = useState(null)
  const [text, setText] = useState('')
  const name = id => state.teams.find(t => t.id === id)?.name ?? id
  const chs = state.channels ?? []
  const cur = chs.find(c => c.id === open)

  return (
    <div className="tab-body">
      <h3><span className="h-icon"><Scroll size={24} /></span>밀사 보내기 <small><Drachma size={15} /> {RULES.diplomacy.cost} · 받아들인 나라도 <Drachma size={15} /> {RULES.diplomacy.cost}</small></h3>
      <div className="chips">
        {others.map(t => (
          <button key={t.id} className={`chip ${invite.includes(t.id) ? 'on' : ''}`} style={{ '--c': teamColor(t.id) }}
            onClick={() => setInvite(v => v.includes(t.id) ? v.filter(x => x !== t.id) : [...v, t.id])}>{t.name}</button>
        ))}
      </div>
      <button className="primary" disabled={!invite.length} onClick={async () => { const r = await send('team:channelRequest', { invite }); flash(r, '밀사를 보냈소'); if (r.ok) setInvite([]) }}>
        {invite.length >= 2 ? '동맹 회의 소집' : '밀사 보내기'}
      </button>

      <h3>회담</h3>
      {chs.length === 0 && <p className="note">이번 라운드에 열린 회담이 없소.</p>}
      <ul className="channels">
        {chs.map(c => {
          const invitedMe = c.invited.includes(me.id)
          return (
            <li key={c.id} className={open === c.id ? 'active' : ''} onClick={() => c.status === 'open' && c.members.includes(me.id) && setOpen(c.id)}>
              <div className="ch-members">{[...c.members, ...c.invited].map(id => <span key={id} className="dot" style={{ background: teamColor(id) }} title={name(id)} />)} {[...c.members, ...c.invited].filter(id => id !== me.id).map(name).join(', ')}</div>
              <div className="ch-status">
                {invitedMe ? (
                  <>
                    <button className="mini ok" onClick={async e => { e.stopPropagation(); flash(await send('team:channelRespond', { channelId: c.id, accept: true }), '회담을 받아들였소') }}>수락 <Drachma size={14} /> {RULES.diplomacy.cost}</button>
                    <button className="mini" onClick={async e => { e.stopPropagation(); flash(await send('team:channelRespond', { channelId: c.id, accept: false }), '회담을 거절했소') }}>거절</button>
                  </>
                ) : c.status === 'pending' ? '답을 기다리는 중' : c.status === 'rejected' ? '거절당했소 (드라크마 1 돌려받음)' : `${c.messages.length}개의 전언`}
              </div>
            </li>
          )
        })}
      </ul>
      {cur && (
        <div className="chat">
          <div className="chat-log">
            {cur.messages.map((m, i) => (
              <div key={i} className={`msg ${m.from === me.id ? 'mine' : ''}`} style={{ '--c': teamColor(m.from) }}>
                <b>{name(m.from)}</b>{m.text}
              </div>
            ))}
          </div>
          <form onSubmit={async e => { e.preventDefault(); if (!text.trim()) return; const r = await send('team:message', { channelId: cur.id, text }); if (r.ok) setText(''); else flash(r) }}>
            <input value={text} onChange={e => setText(e.target.value)} placeholder="전할 말을 적으시오" maxLength={300} />
            <button>전하기</button>
          </form>
        </div>
      )}
    </div>
  )
}

// ── 신탁 탭: 비밀 신탁 + 스핑크스 ──
function OracleTab({ state, send, flash }) {
  const me = state.me
  const others = state.teams.filter(t => t.id !== me.id)
  const name = id => state.teams.find(t => t.id === id)?.name ?? id
  const usedThisRound = me.sphinx?.round === state.round
  const pick = me.sphinxPick?.round === state.round ? me.sphinxPick : null
  const choose = async (target, info) => { const r = await send('team:sphinxPick', { target, info }); if (!r.ok) flash(r) }
  return (
    <div className="tab-body">
      <h3>비밀 신탁</h3>
      <div className="oracle-card">
        <div className="oc-title">델포이의 신탁</div>
        <div className="oc-text">{me.oracle ? me.oracle.text : '아직 신탁이 내려오지 않았소'}</div>
        <div className="oc-foot">전쟁이 끝날 때 이루면 명성 +1 · 다른 나라는 모르오</div>
      </div>

      <h3><span className="h-icon"><Eye size={24} /></span>스핑크스의 수수께끼 <small><Drachma size={15} /> {RULES.sphinx.cost} · 라운드당 한 번</small></h3>
      {usedThisRound ? <p className="note">이번 라운드에는 이미 도전했소.</p> : state.phase !== 'plan' ? <p className="note">작전·외교 때만 도전할 수 있소.</p> : (
        <div className="sphinx">
          <p className="note">엿볼 나라와 알아낼 것을 고른 뒤 수도 담당에게 수수께끼를 받으시오. 정답 여부는 수도 담당이 자기 폰에서 넣소.</p>
          <label>엿볼 나라 <select value={pick?.target ?? ''} onChange={e => choose(e.target.value, pick?.info ?? 'drachma')}>
            <option value="" disabled>고르시오</option>{others.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          <label>알아낼 것 <select value={pick?.info ?? 'drachma'} disabled={!pick} onChange={e => choose(pick.target, e.target.value)}>
            <option value="drachma">보유 드라크마</option><option value="units">이번 라운드에 산 부대</option></select></label>
          <p className={`note ${pick ? 'ok' : ''}`}>{pick ? `${name(pick.target)}의 ${pick.info === 'drachma' ? '드라크마' : '부대'}를 엿볼 준비가 되었소` : '아직 고르지 않았소'}</p>
        </div>
      )}

      <h3>첩보 기록</h3>
      {!(me.intel ?? []).length && <p className="note">아직 알아낸 것이 없소.</p>}
      <ul className="intel">
        {(me.intel ?? []).slice().reverse().map((x, i) => (
          <li key={i}><b style={{ color: teamColor(x.target) }}>{name(x.target)}</b> · {x.round}R · {x.info === 'drachma' ? `드라크마 ${x.value}개` : x.value.length ? x.value.map(v => RULES.units[v].name).join(', ') : '모집한 부대 없음'}</li>
        ))}
      </ul>
    </div>
  )
}

// ── 문제 탭: 자리에 남은 사람들이 같이 풀어 드라크마 벌기 (서버가 채점) ──
const LEVEL_NAME = { easy: '쉬움', normal: '보통', hard: '어려움' }
function QuizTab({ state, send, flash }) {
  const me = state.me
  const q = me.quiz
  const [ans, setAns] = useState('')
  const [busy, setBusy] = useState(false)
  const st = me.study?.round === state.round ? me.study : { earned: 0, count: { easy: 0, normal: 0, hard: 0 } }
  const cap = me.studyCap ?? RULES.study.capPerRound
  const open = ['plan', 'battle'].includes(state.phase)
  const capped = st.earned >= cap
  useEffect(() => { setAns('') }, [q?.id])
  // 틀리면 잠깐 새 문제를 못 받음 (서버 시계 기준으로 남은 초 계산)
  const [nowT, setNowT] = useState(Date.now())
  useEffect(() => { const i = setInterval(() => setNowT(Date.now()), 250); return () => clearInterval(i) }, [])
  const skew = state.now && state._recvAt ? state._recvAt - state.now : 0
  const waitS = Math.max(0, Math.ceil(((me.quizWaitUntil ?? 0) - (nowT - skew)) / 1000))
  const draw = async level => {
    if (q && !confirm(`지금 문제를 버리면 ${RULES.study.wrongWait}초 동안 새 문제를 못 받소. 버리겠소?`)) return
    const r = await send('team:quizDraw', { level }); if (!r.ok) flash(r)
  }
  const submit = async a => {
    if (busy || !String(a).trim()) return
    setBusy(true); const r = await send('team:quizAnswer', { answer: a }); setBusy(false)
    if (!r.ok) return flash(r)
    sfx(r.correct ? (r.paid ? 'coin' : 'ok') : 'err')
  }
  const last = me.quizLast
  return (
    <div className="tab-body quiz">
      <h3>문제 풀이 <small>이번 라운드 <Drachma size={15} /> {st.earned} / {cap}</small></h3>
      <p className="note">쉬움 {RULES.study.easy}개 · 보통 {RULES.study.normal}개 · 어려움 {RULES.study.hard}개를 맞힐 때마다 <Drachma size={14} /> 1. 한 문제에 답은 한 번이고, 틀리거나 문제를 버리면 {RULES.study.wrongWait}초 동안 새 문제를 못 받소.</p>
      <div className="qz-levels">
        {['easy', 'normal', 'hard'].map(l => (
          <button key={l} className={`qz-level ${q?.level === l ? 'on' : ''}`} disabled={!open || capped || waitS > 0} onClick={() => draw(l)}>
            <b>{LEVEL_NAME[l]}</b><small>{st.count[l]} / {RULES.study[l]}</small>
          </button>
        ))}
      </div>
      {!open && <p className="note">문제 풀이는 작전·외교와 전투 때만 하오.</p>}
      {open && waitS > 0 && <p className="note err">{last && !last.correct ? '틀렸으니' : '문제를 버렸으니'} {waitS}초 뒤에 새 문제를 받을 수 있소.</p>}
      {open && capped && <p className="note ok">이번 라운드에 벌 수 있는 만큼 다 벌었소.</p>}
      {open && !capped && !q && <p className="note">난이도를 누르면 문제가 나오오. 문제를 받은 뒤 다른 난이도를 누르면 그 문제는 버리고, 틀렸을 때처럼 {RULES.study.wrongWait}초를 기다려야 하오.</p>}
      {q && (
        <div className="qz-card" key={q.id}>
          <div className="qz-head"><span className={`qz-tag ${q.level}`}>{LEVEL_NAME[q.level]}</span><span className="qz-kind">{q.kind}</span></div>
          <div className="qz-text">{q.text}</div>
          {q.choices.length ? (
            <div className="qz-choices">
              {q.choices.map((c, i) => <button key={i} disabled={busy} onClick={() => submit(String(i + 1))}><span>{'①②③④⑤'[i]}</span>{c}</button>)}
            </div>
          ) : (
            <form className="qz-form" onSubmit={e => { e.preventDefault(); submit(ans) }}>
              <input value={ans} onChange={e => setAns(e.target.value)} placeholder="답" maxLength={60} autoComplete="off" />
              <button className="primary" disabled={busy || !ans.trim()}>제출</button>
            </form>
          )}
        </div>
      )}
      {last && !q && (
        <div className={`qz-last ${last.correct ? 'ok' : 'no'}`} key={last.text + last.given}>
          <b>{last.correct ? '정답' : '오답'}</b>{last.paid ? <span className="qz-paid">+<Drachma size={14} /> 1</span> : null}
          <div className="qz-last-q">{last.text}</div>
          <small>낸 답: {last.choices?.length ? (last.choices[+last.given - 1] ?? last.given) : last.given} · 정답: {last.choices?.length ? last.answer.split('|').map(a => last.choices[+a - 1] ?? a).join(', ') : last.answer.split('|')[0]}</small>
        </div>
      )}
    </div>
  )
}

export default function TeamPage({ state, send, onLogout }) {
  const [tab, setTab] = useState('orders')
  const [picking, setPicking] = useState(null) // { unitId, type, from }
  const [toast, setToast] = useState(null)
  const me = state.me

  // 명령은 서버에 저장된 것을 그대로 보여준다 (같은 팀 기기끼리 공유)
  const draft = useMemo(() => Object.fromEntries((state.myOrders ?? []).map(o => [o.unitId, o])), [state.myOrders])
  useEffect(() => { setPicking(null) }, [state.round])
  const splash = usePhaseSplash(state, 2200)
  const intelN = me.intel?.length ?? 0, sphinxKey = me.sphinx ? `${me.sphinx.round}-${me.sphinx.used}` : ''
  const prevSphinx = useRef(sphinxKey), prevIntel = useRef(intelN)
  useEffect(() => {
    if (prevSphinx.current !== sphinxKey && sphinxKey) {
      const ok = intelN > prevIntel.current // 첩보가 늘었으면 정답 (기기 시계와 무관)
      flash({ ok: !!ok, error: '스핑크스의 수수께끼를 풀지 못했소' }, '스핑크스가 비밀을 알려 주었소 · 신탁 탭의 첩보 기록을 보시오')
    }
    prevSphinx.current = sphinxKey; prevIntel.current = intelN
  }, [sphinxKey, intelN])
  const [result, setResult] = useState(null)

  const flash = (r, okText) => { sfx(r?.ok ? 'ok' : 'err'); setToast(r?.ok ? { ok: true, text: okText } : { ok: false, text: r?.error ?? '실패했소' }); setTimeout(() => setToast(null), 2600) }

  // 지도에서 고를 수 있는 곳
  const origins = useMemo(() => new Set([me.capitalId, ...Object.entries(state.regions).filter(([, r]) => r.owner === me.id).map(([id]) => id)].filter(Boolean)), [me, state.regions])
  const highlight = useMemo(() => {
    if (!picking) return null
    if (!picking.from) return origins
    const r = reachable(graph, picking.from, picking.type)
    if ((me.raidRestUntil ?? 0) >= state.round) for (const id of [...r]) if (graph.node[id].type === 'capital') r.delete(id) // 약탈 성공 다음 라운드는 수도 침공 쉬기
    // 수도 침공은 한 라운드에 한 곳만: 다른 부대가 이미 수도로 가면 그 수도만 남김
    const raidAt = Object.values(draft).find(o => o.unitId !== picking.unitId && graph.node[o.to]?.type === 'capital')?.to
    if (raidAt) for (const id of [...r]) if (graph.node[id].type === 'capital' && id !== raidAt) r.delete(id)
    return r
  }, [picking, origins, me.raidRestUntil, state.round, draft])

  const onPick = id => {
    if (!picking || !highlight?.has(id)) return
    const save = async o => { const r = await send('team:setOrder', { unitId: picking.unitId, ...o }); if (!r.ok) flash(r); setPicking(null) }
    if (!picking.from) { setPicking(p => ({ ...p, from: id })); return }
    save({ from: picking.from, to: id })
  }

  const arrows = Object.values(draft).filter(o => o.from).map(o => ({ from: o.from, to: o.to, color: teamColor(me.id) }))
  const myBattles = (state.battles ?? []).filter(b => b.teams.includes(me.id) || b.defender === me.id)
  // 우리가 싸울 곳의 교실이 바뀌면 알림 (처음 받을 때는 조용히)
  const roomOf = b => (b.kind === 'multi' || b.kind === 'raid') && b.status !== 'done' ? state.rooms?.[b.target] : null
  const roomKey = myBattles.map(b => `${b.target}:${roomOf(b) ?? ''}`).join('|')
  const lastRooms = useRef(null)
  useEffect(() => {
    const prev = lastRooms.current; lastRooms.current = roomKey
    if (prev === null) return
    const before = Object.fromEntries(prev.split('|').filter(Boolean).map(x => x.split(':')))
    const changed = myBattles.find(b => roomOf(b) && b.target in before && before[b.target] !== roomOf(b))
    if (changed) { sfx('reveal'); setToast({ ok: true, text: `📍 ${NODE[changed.target].name} 장소: ${roomOf(changed)}` }); setTimeout(() => setToast(null), 6000) }
  }, [roomKey]) // eslint-disable-line react-hooks/exhaustive-deps
  useNewlyDone(myBattles, ids => {
    const b = myBattles.find(x => x.id === ids[0])
    if (!b || b.kind === 'cancel') return
    const won = b.winner === me.id
    sfx(won ? 'fanfare' : 'reveal')
    setResult({ k: Date.now(), won, place: NODE[b.target].name })
    setTimeout(() => setResult(null), 3000)
  })

  return (
    <div className="team-page">
      <Header state={state} onLogout={onLogout} />
      <main>
        <section className="map-wrap">
          <GameMap regions={state.regions} teams={state.teams} highlight={highlight} selected={picking?.from} onPick={picking ? onPick : undefined} arrows={arrows} />
          {picking && <div className="map-tip">{picking.from ? `${NODE[picking.from].name}에서 진군할 곳을 고르시오 (우리 땅을 고르면 지키기)` : '출발할 곳(수도·우리 땅)을 고르시오'}<button className="mini" onClick={() => setPicking(null)}>취소</button></div>}
          {myBattles.length > 0 && (
            <div className="battle-list">
              <h4>이번 라운드 전투</h4>
              {myBattles.map(b => <div key={b.id} className={`battle ${b.status} ${b.status === 'done' && b.winner === me.id ? 'won' : ''}`}><b>{NODE[b.target].name}</b> {b.kind === 'raid' ? '수도 침공' : b.kind === 'quiz' ? '단독 진입 · 문제' : b.kind === 'auto' ? (b.solo ? `무혈 점령 · 출전 인원 복귀, 문제 풀이 상한 +${RULES.soloQuizCap}` : '무혈 점령') : b.kind === 'cancel' ? '침공 취소 (드라크마 부족)' : '다팀전'} · {b.status === 'done' ? (b.winner === me.id ? '승리' : '종료') : '대기'}{roomOf(b) && <span className="room"> · 📍 {roomOf(b)}</span>}</div>)}
            </div>
          )}
        </section>
        <aside className="panel">
          <nav className="tabs">
            {[['orders', '작전'], ['quiz', '문제'], ['diplomacy', '외교'], ['oracle', '신탁']].map(([k, v]) => {
              const badge = k === 'diplomacy' ? (state.channels ?? []).filter(c => c.invited.includes(me.id)).length : 0
              return <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{v}{badge > 0 && <span className="badge">{badge}</span>}</button>
            })}
          </nav>
          {tab === 'orders' && <OrdersTab {...{ state, send, draft, picking, setPicking, flash }} />}
          {tab === 'quiz' && <QuizTab {...{ state, send, flash }} />}
          {tab === 'diplomacy' && <DiplomacyTab {...{ state, send, flash }} />}
          {tab === 'oracle' && <OracleTab {...{ state, send, flash }} />}
        </aside>
      </main>
      {toast && <div className={`toast ${toast.ok ? 'ok' : 'err'}`}>{toast.text}</div>}
      <PhaseBanner splash={splash} hint={splash && PHASE_HINT[splash.phase]} compact />
      {result && <div className={`result-pop ${result.won ? 'won' : ''}`} key={result.k}><small>{result.place}</small>{result.won ? '승리' : '전투 종료'}</div>}
      <NoticeBar notice={state.notice} />
      {state.phase === 'ended' && state.fame && !splash && <FinalBoard state={state} />}
    </div>
  )
}

// 게임이 끝나면 팀 화면에도 명성 순위를 띄운다. 우리 나라 줄은 강조, [지도 보기]로 접었다 펼 수 있음
function FinalBoard({ state }) {
  const me = state.me
  const [open, setOpen] = useState(true)
  const mine = state.fame[me.id]
  useEffect(() => { sfx(mine?.rank === 1 ? 'fanfare' : 'reveal') }, [])
  if (!open) return <button className="t-final-open" onClick={() => setOpen(true)}>최종 순위 보기</button>
  const rows = [...state.teams].sort((a, b) => state.fame[a.id].rank - state.fame[b.id].rank)
  return (
    <div className="t-final">
      <div className="t-final-box">
        <h2>신들이 기억할 이름</h2>
        {mine && <p className="t-final-me">{josa(me.name, '은는')} <b>{mine.rank}위</b> · 명성 {mine.total}</p>}
        <ol>
          {rows.map((t, i) => {
            const f = state.fame[t.id]
            return (
              <li key={t.id} className={`r${f.rank} ${t.id === me.id ? 'me' : ''}`} style={{ '--c': teamColor(t.id), '--d': `${(rows.length - 1 - i) * .35 + .3}s` }}>
                <span className="f-rank">{f.rank}</span><Flag capital={t.capitalId} color={teamColor(t.id)} size={32} />
                <span className="f-name">{t.name}<small>영토 {f.territory} · 수도 {f.capital} · 약탈 {f.raid} · 델포이 {f.center} · 신탁 {f.oracle} · 봉헌 {f.offering}</small></span>
                <span className="f-total">{f.total}</span>
              </li>
            )
          })}
        </ol>
        <button className="mini" onClick={() => setOpen(false)}>지도 보기</button>
      </div>
    </div>
  )
}

export { TERRAIN }
