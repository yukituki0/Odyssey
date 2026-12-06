// 게임용 아이콘 (지도와 같은 잉크 선 + 금속 질감). 이모지 대신 사용.
const INK = '#2a1e14'

const Grad = ({ id, a, b }) => (
  <defs>
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} />
    </linearGradient>
  </defs>
)

// 보병: 코린트식 투구
export function Helmet({ size = 32 }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
      <Grad id="g-helm" a="#e9c46a" b="#a8791f" />
      <path d="M32 3 C36 3 44 10 44 16 L44 18 L20 18 L20 16 C20 10 28 3 32 3Z" fill="#9b2c22" stroke={INK} strokeWidth="2" />
      <path d="M14 30 C14 18 22 14 32 14 C42 14 50 18 50 30 L50 52 C50 56 46 58 42 58 L40 58 L40 40 L36 34 L28 34 L24 40 L24 58 L22 58 C18 58 14 56 14 52Z" fill="url(#g-helm)" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M22 30 L30 30 L30 36 M42 30 L34 30 L34 36" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M20 22 Q32 18 44 22" fill="none" stroke="#fff6" strokeWidth="2" />
    </svg>
  )
}

// 기병: 말 머리
export function Horse({ size = 32 }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
      <Grad id="g-horse" a="#b57a4a" b="#6e3f1c" />
      <path d="M22 60 L24 40 C18 38 12 32 12 26 C12 22 16 20 20 22 L28 26 C30 18 34 10 42 6 L44 2 L46 8 C52 12 56 20 54 30 C53 40 48 50 46 60Z" fill="url(#g-horse)" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M42 6 C34 14 30 22 32 34 M46 8 C40 18 38 30 40 44" fill="none" stroke="#2a1e14" strokeWidth="3" strokeLinecap="round" opacity=".55" />
      <circle cx="20" cy="25" r="1.8" fill={INK} />
      <path d="M14 28 Q16 30 18 29" fill="none" stroke={INK} strokeWidth="1.6" />
    </svg>
  )
}

// 함선: 갤리선
export function Galley({ size = 32 }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
      <Grad id="g-sail" a="#fbf4e2" b="#e3cfa3" />
      <line x1="32" y1="8" x2="32" y2="42" stroke={INK} strokeWidth="2.4" />
      <path d="M18 12 Q32 18 46 12 L46 36 Q32 42 18 36Z" fill="url(#g-sail)" stroke={INK} strokeWidth="2.2" />
      <path d="M27 14 V38 M37 14 V38" stroke="#9b2c22" strokeWidth="4" opacity=".8" />
      <path d="M4 42 Q8 54 22 54 L46 54 Q58 52 62 38 Q52 46 44 46 L10 46Z" fill="#9b2c22" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M14 50 L10 60 M22 50 L18 60 M30 50 L26 60 M38 50 L34 60" stroke={INK} strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

// 방어: 원형 방패 (호플론)
export function Shield({ size = 32 }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
      <Grad id="g-shield" a="#e9c46a" b="#a8791f" />
      <circle cx="32" cy="32" r="28" fill="url(#g-shield)" stroke={INK} strokeWidth="2.6" />
      <circle cx="32" cy="32" r="21" fill="#9b2c22" stroke={INK} strokeWidth="2" />
      <path d="M22 44 L32 18 L42 44" fill="none" stroke="#fbf4e2" strokeWidth="5" strokeLinejoin="round" />
    </svg>
  )
}

// 신전
export function Temple({ size = 32 }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
      <Grad id="g-temple" a="#fbf4e2" b="#d9c393" />
      <path d="M4 22 L32 6 L60 22Z" fill="#9b2c22" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <rect x="8" y="22" width="48" height="6" fill="url(#g-temple)" stroke={INK} strokeWidth="2" />
      {[12, 22, 32, 42, 52].map(x => <rect key={x} x={x - 3} y="28" width="6" height="22" fill="url(#g-temple)" stroke={INK} strokeWidth="1.8" />)}
      <rect x="4" y="50" width="56" height="8" fill="url(#g-temple)" stroke={INK} strokeWidth="2.2" />
    </svg>
  )
}

// 드라크마 동전 (부엉이 문양)
export function Coin({ size = 32 }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
      <Grad id="g-coin" a="#f4d77a" b="#b8861f" />
      <circle cx="32" cy="32" r="28" fill="url(#g-coin)" stroke={INK} strokeWidth="2.6" />
      <circle cx="32" cy="32" r="22" fill="none" stroke="#7a5512" strokeWidth="1.5" strokeDasharray="2 3" />
      <path d="M22 44 C20 30 24 20 32 20 C40 20 44 30 42 44Z" fill="#c99a32" stroke={INK} strokeWidth="2" />
      <circle cx="27" cy="29" r="4" fill="#fbf4e2" stroke={INK} strokeWidth="1.6" /><circle cx="37" cy="29" r="4" fill="#fbf4e2" stroke={INK} strokeWidth="1.6" />
      <circle cx="27" cy="29" r="1.6" fill={INK} /><circle cx="37" cy="29" r="1.6" fill={INK} />
      <path d="M30 35 L32 38 L34 35Z" fill={INK} />
    </svg>
  )
}

// 밀서 (두루마리)
export function Scroll({ size = 32 }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
      <Grad id="g-scroll" a="#fbf4e2" b="#e3cfa3" />
      <path d="M14 12 H46 C50 12 52 16 52 20 V52 H18 C14 52 12 48 12 44 V20" fill="url(#g-scroll)" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M12 20 C12 14 18 14 18 20 V52" fill="none" stroke={INK} strokeWidth="2.4" />
      <path d="M24 24 H44 M24 31 H44 M24 38 H38" stroke="#6b5640" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="44" cy="48" r="7" fill="#9b2c22" stroke={INK} strokeWidth="2" />
    </svg>
  )
}

// 신탁의 눈 (스핑크스·첩보)
export function Eye({ size = 32 }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
      <path d="M4 32 C14 16 50 16 60 32 C50 48 14 48 4 32Z" fill="#fbf4e2" stroke={INK} strokeWidth="2.6" />
      <circle cx="32" cy="32" r="11" fill="#1f5566" stroke={INK} strokeWidth="2" />
      <circle cx="32" cy="32" r="5" fill={INK} />
      <circle cx="36" cy="28" r="2.4" fill="#fff" />
    </svg>
  )
}

export const UNIT_ICON = { infantry: Helmet, cavalry: Horse, ship: Galley, defense: Shield }
export function UnitIcon({ type, size }) { const C = UNIT_ICON[type] ?? Helmet; return <C size={size} /> }
