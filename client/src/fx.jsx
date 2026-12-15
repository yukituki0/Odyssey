// 손맛 연출: 효과음(파일 없이 Web Audio로 합성) + 단계 전환 배너 + 숫자 올라가기
import { useEffect, useRef, useState } from 'react'

// ── 효과음 ──
const KEY = 'odyssey-sound'
let ctx = null
let muted = (() => { try { return localStorage.getItem(KEY) === 'off' } catch { return false } })()
const listeners = new Set()

function audio() {
  if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C() }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}
// 브라우저는 사용자가 한 번 누른 뒤에만 소리를 허락함 → 첫 입력 때 깨워 둠
if (typeof window !== 'undefined') {
  const wake = () => audio()
  window.addEventListener('pointerdown', wake, { capture: true })
  window.addEventListener('keydown', wake, { capture: true })
  // 모든 버튼에 누르는 소리
  window.addEventListener('pointerdown', e => {
    const b = e.target.closest?.('button')
    if (b && !b.disabled && !b.dataset.silent) sfx('click')
  })
}

function tone(c, { f = 440, f2, type = 'sine', at = 0, dur = .15, vol = .2, attack = .005 }) {
  const t = c.currentTime + at
  const o = c.createOscillator(), g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(f, t)
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(vol, t + attack)
  g.gain.exponentialRampToValueAtTime(.0001, t + dur)
  o.connect(g).connect(c.destination)
  o.start(t); o.stop(t + dur + .02)
}

const SOUNDS = {
  click: c => tone(c, { f: 520, f2: 380, type: 'triangle', dur: .06, vol: .12 }),
  ok: c => { tone(c, { f: 660, type: 'triangle', dur: .12, vol: .16 }); tone(c, { f: 990, type: 'triangle', at: .08, dur: .2, vol: .14 }) },
  err: c => tone(c, { f: 180, f2: 140, type: 'square', dur: .18, vol: .06 }),
  tick: c => tone(c, { f: 1400, type: 'square', dur: .04, vol: .05 }),
  coin: c => { tone(c, { f: 1320, dur: .25, vol: .12 }); tone(c, { f: 1760, at: .07, dur: .35, vol: .1 }) },
  reveal: c => { [523, 659, 784].forEach((f, i) => tone(c, { f, type: 'triangle', at: i * .07, dur: .4, vol: .12 })) },
  // 징: 낮은 음 두 개를 살짝 어긋나게 + 긴 여운
  phase: c => {
    tone(c, { f: 98, type: 'sine', dur: 2.4, vol: .35, attack: .01 })
    tone(c, { f: 98 * 2.01, type: 'sine', dur: 1.8, vol: .14, attack: .01 })
    tone(c, { f: 98 * 2.76, type: 'triangle', dur: 1.2, vol: .06, attack: .02 })
  },
  fanfare: c => { [392, 523, 659, 784, 1047].forEach((f, i) => tone(c, { f, type: 'triangle', at: i * .12, dur: i === 4 ? 1.2 : .3, vol: .14 })) },
}

export function sfx(name) {
  if (muted) return
  const c = audio()
  if (c && SOUNDS[name]) try { SOUNDS[name](c) } catch {}
}

export function useMuted() {
  const [m, setM] = useState(muted)
  useEffect(() => { listeners.add(setM); return () => listeners.delete(setM) }, [])
  const toggle = () => {
    muted = !muted
    try { localStorage.setItem(KEY, muted ? 'off' : 'on') } catch {}
    listeners.forEach(f => f(muted))
  }
  return [m, toggle]
}

export function SoundToggle({ className = '' }) {
  const [m, toggle] = useMuted()
  return (
    <button type="button" className={`sound-toggle ${m ? 'off' : ''} ${className}`} onClick={toggle} data-silent title={m ? '소리 켜기' : '소리 끄기'}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
        {m ? <path d="M17 9l5 6M22 9l-5 6" /> : <><path d="M16.5 8.5a5 5 0 0 1 0 7" /><path d="M19 6a8.5 8.5 0 0 1 0 12" /></>}
      </svg>
    </button>
  )
}

// ── 단계 전환 배너 ──
export function usePhaseSplash(state, ms = 3200) {
  const [splash, setSplash] = useState(null)
  const prev = useRef(null)
  useEffect(() => {
    const key = `${state.round}-${state.phase}`
    if (prev.current && prev.current !== key && state.phase !== 'lobby') {
      const p = state.phases.find(x => x.id === state.phase)
      setSplash({ key, round: state.round, name: state.phase === 'ended' ? '전쟁의 끝' : p?.name, phase: state.phase })
      sfx(state.phase === 'ended' ? 'fanfare' : 'phase')
      const t = setTimeout(() => setSplash(null), ms)
      prev.current = key
      return () => clearTimeout(t)
    }
    prev.current = key
  }, [state.round, state.phase])
  return splash
}

export function PhaseBanner({ splash, hint, compact }) {
  if (!splash) return null
  return (
    <div className={`phase-banner ${compact ? 'compact' : ''}`} key={splash.key}>
      <div className="pb-band">
        {splash.round > 0 && <div className="pb-round">제 {splash.round} 라운드</div>}
        <div className="pb-name">{splash.name}</div>
        {hint && <div className="pb-hint">{hint}</div>}
      </div>
    </div>
  )
}

// ── 타이머: 마지막 10초 째깍 ──
export function useUrgent(time, paused, sound = true) {
  const last = useRef(null)
  const s = time ? time.split(':').reduce((m, x) => m * 60 + Number(x), 0) : null
  const urgent = !paused && s !== null && s > 0 && s <= 10
  useEffect(() => {
    if (urgent && sound && last.current !== s) sfx('tick')
    last.current = s
  }, [s, urgent, sound])
  return urgent
}

// ── 숫자가 올라가며 바뀜 (+n 떠오름) ──
export function CountUp({ value, sound = true }) {
  const [shown, setShown] = useState(value)
  const [delta, setDelta] = useState(null)
  const from = useRef(value)
  useEffect(() => {
    const a = from.current, b = value
    from.current = value
    if (a === b) return
    setDelta({ n: b - a, k: Date.now() })
    if (sound && b > a) sfx('coin')
    const start = performance.now(), dur = Math.min(900, 150 * Math.abs(b - a) + 200)
    let raf
    const step = now => {
      const p = Math.min(1, (now - start) / dur)
      setShown(Math.round(a + (b - a) * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return (
    <span className="countup">
      <span className={delta ? 'bump' : ''} key={delta?.k}>{shown}</span>
      {delta && <i key={`d${delta.k}`} className={delta.n > 0 ? 'up' : 'down'}>{delta.n > 0 ? `+${delta.n}` : delta.n}</i>}
    </span>
  )
}

// 새로 끝난 항목이 생기면 콜백 (결과 공개 소리 등)
export function useNewlyDone(list, onNew) {
  const seen = useRef(null)
  useEffect(() => {
    const done = new Set(list.filter(b => b.status === 'done').map(b => b.id))
    if (seen.current) {
      const fresh = [...done].filter(id => !seen.current.has(id))
      if (fresh.length) onNew(fresh)
    }
    seen.current = done
  }, [list.map(b => `${b.id}:${b.status}`).join(',')])
}

// 로그아웃: 이 탭에 저장된 로그인을 지우고 로그인 화면으로 (서버 상태는 그대로)
export function LogoutButton({ onLogout, className = '' }) {
  if (!onLogout) return null
  return <button className={`logout ${className}`} data-silent title="로그아웃" onClick={() => { if (confirm('로그아웃 하겠소? 다시 들어오려면 비밀번호가 필요하오.')) onLogout() }}>로그아웃</button>
}

// 운영진 공지: 팀·전장·수도 담당 화면 위쪽에 띄운다. 새 공지가 오면 소리 한 번, [닫기]로 내 화면에서만 숨김
export function NoticeBar({ notice }) {
  const [hidden, setHidden] = useState(null)
  const seen = useRef(notice?.at)
  useEffect(() => {
    if (notice && notice.at !== seen.current) sfx('reveal')
    seen.current = notice?.at
  }, [notice?.at])
  if (!notice || hidden === notice.at) return null
  return (
    <div className="p-notice" key={notice.at} role="status">
      <span className="p-notice-tag">공지</span>
      <span className="p-notice-text">{notice.text}</span>
      <button className="p-notice-x" data-silent onClick={() => setHidden(notice.at)} aria-label="공지 닫기">닫기</button>
    </div>
  )
}
