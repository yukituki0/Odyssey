// 수도 전담 운영진 화면 (운영진 폰·패드): 맡은 나라 자리에서 하는 판정을 모두 여기서 입력
//  - 문제 풀이 현황 (팀 화면에서 자동 채점, 여기엔 비상용 수동 채점)
//  - 수도 약탈전 (이 나라 수도가 공격받음)
import { useState, useRef } from 'react'
import BattleResult from './BattleResult.jsx'
import { useCountdown } from './TeamPage.jsx'
import { sfx, useUrgent, SoundToggle, usePhaseSplash, PhaseBanner, NoticeBar, LogoutButton } from './fx.jsx'
import { RULES } from '../../shared/rules.js'

const LV = [['easy', '쉬움'], ['normal', '보통'], ['hard', '어려움']]

export default function StaffPage({ state, send, onLogout }) {
  const me = state.me
  const [toast, setToast] = useState(null)
  const flash = (r, okText) => { sfx(r?.ok ? 'ok' : 'err'); setToast(r?.ok ? { ok: true, text: okText } : { ok: false, text: r?.error ?? '실패했소' }); setTimeout(() => setToast(null), 2400) }
  const [card, setCard] = useState('')
  const time = useCountdown(state)
  const urgent = useUrgent(time, state.paused !== null, false)
  const splash = usePhaseSplash(state, 2000)
  const phase = state.phases.find(p => p.id === state.phase)?.name ?? (state.phase === 'lobby' ? '시작 전' : '종료')
  const S = RULES.study
  const st = me.study?.round === state.round ? me.study : { earned: 0, count: { easy: 0, normal: 0, hard: 0 } }
  const canStudy = ['plan', 'battle'].includes(state.phase)

  const studyBusy = useRef(false)
  const study = async (level, correct) => {
    if (studyBusy.current) return // 두 번 눌러 두 번 세지 않게
    studyBusy.current = true
    const r = await send('staff:study', { level, correct, card: card || undefined })
    studyBusy.current = false
    flash(r, correct ? (r.study?.paid ? '정답 · 드라크마 1개 지급' : '정답') : '오답')
    if (r.ok) setCard('')
  }
  const sphinx = async correct => {
    if (!confirm(correct ? '정답으로 넣겠소? 팀 노트북에 결과가 뜨오.' : '오답으로 넣겠소? 드라크마 1개가 빠지오.')) return
    flash(await send('staff:sphinx', { correct }), correct ? '정답 · 팀 노트북에 결과가 떴소' : '오답 처리했소')
  }
  const staffSend = (_event, payload) => send('staff:battleResult', payload)
  const mine = (state.battles ?? []).filter(b => (b.kind === 'quiz' && b.teams[0] === me.id) || (b.kind === 'raid' && b.defender === me.id))
    .sort((a, b) => (a.status === 'done') - (b.status === 'done'))

  return (
    <div className="mobile staff">
      <header className="m-top" style={{ '--c': 'var(--bronze)' }}>
        <div><b>{me.name}</b><small>수도 전담 · {state.round}R · {phase}</small></div>
        <div className="m-right"><LogoutButton onLogout={onLogout} className="m-logout" /><SoundToggle className="m-sound" /><div className={`m-timer ${urgent ? 'urgent' : ''}`}>{time ?? '—'}</div></div>
      </header>
      <main className="m-body">
        <section className="m-sec">
          <h3 className="m-h">이 자리에서 판정할 전투</h3>
          {state.phase !== 'battle' && <p className="m-note">결과는 <b>전투</b> 때만 넣을 수 있소.</p>}
          {!mine.length ? <p className="m-empty">없소. 이 나라 수도가 공격받으면 수도 약탈전이 여기 뜨오.</p>
            : mine.map(b => <BattleResult key={b.id} battle={b} teams={state.teams} send={staffSend} flash={flash} room={state.rooms?.[b.target]} />)}
        </section>

        <section className="m-sec">
          <h3 className="m-h">스핑크스의 수수께끼 <small>드라크마 {RULES.sphinx.cost} · 라운드당 한 번</small></h3>
          {me.sphinxUsed ? <p className="m-note">이번 라운드 도전은 끝났소.</p> : state.phase !== 'plan' ? <p className="m-note">작전·외교 때만 할 수 있소.</p> : (
            <>
              <p className="m-note">{me.sphinxPick
                ? <>엿볼 나라 <b>{state.teams.find(t => t.id === me.sphinxPick.target)?.name}</b> · 알아낼 것 <b>{me.sphinxPick.info === 'drachma' ? '보유 드라크마' : '이번 라운드에 산 부대'}</b></>
                : '팀 노트북 신탁 탭에서 엿볼 나라를 먼저 고르게 하시오.'}</p>
              <div className="m-row">
                <b>결과</b><small>맞혀도 틀려도 1 차감</small>
                <button className="mini ok" disabled={!me.sphinxPick} onClick={() => sphinx(true)}>정답</button>
                <button className="mini" onClick={() => sphinx(false)}>오답</button>
              </div>
            </>
          )}
        </section>

        <section className="m-sec">
          <h3 className="m-h">문제 풀이 <small>이번 라운드 {st.earned}/{me.studyCap ?? S.capPerRound} 드라크마</small></h3>
          <p className="m-note">학생이 팀 노트북 「문제」 탭에서 풀고 프로그램이 바로 채점하오. 쉬움 {S.easy}개 · 보통 {S.normal}개 · 어려움 {S.hard}개당 드라크마 1개.</p>
          <div className="m-row"><b>맞힌 수</b><small>쉬움 {st.count.easy}/{S.easy} · 보통 {st.count.normal}/{S.normal} · 어려움 {st.count.hard}/{S.hard}</small></div>
          {me.quizLast && <p className="m-note">방금 푼 문제: {me.quizLast.kind} · {LV.find(l => l[0] === me.quizLast.level)?.[1]} · <b>{me.quizLast.correct ? '정답' : '오답'}</b></p>}
          <details className="m-manual">
            <summary>비상용 수동 채점 (팀 화면이 안 될 때만)</summary>
            <input className="m-input" inputMode="numeric" placeholder="카드 번호 (선택, 같은 카드 두 번 금지)" value={card} onChange={e => setCard(e.target.value)} />
            {LV.map(([k, v]) => (
              <div key={k} className="m-row">
                <b>{v}</b><small>{st.count[k]}/{S[k]}</small>
                <button className="mini ok" disabled={!canStudy} onClick={() => study(k, true)}>정답</button>
                <button className="mini" disabled={!canStudy} onClick={() => study(k, false)}>오답</button>
              </div>
            ))}
          </details>
        </section>
      </main>
      {toast && <div className={`toast ${toast.ok ? 'ok' : 'err'}`}>{toast.text}</div>}
      <NoticeBar notice={state.notice} />
      <PhaseBanner splash={splash} compact />
    </div>
  )
}
