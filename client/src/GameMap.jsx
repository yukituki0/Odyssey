// 게임 지도: 일러스트 배경(map-base.jpg) 위에 경로·지점·소유 현황을 SVG로 그린다.
// highlight: 강조할 지점 id 집합, selected: 선택된 지점, onPick(id): 지점 클릭
import rawLayout from '../../shared/map-layout.json'
import map from '../../shared/map.json'
import { teamColor, TERRAIN } from './theme.js'

// 몰려 있는 곳(펠로폰네소스)은 이름표를 바깥으로 빼고 지시선으로 잇는다
const LABEL = {
  elis: [760, 640], arcadia: [850, 722], pylos: [800, 845], taygetus: [985, 890],
  sparta: [1145, 830], mycenae: [1185, 640], delphi: [1140, 515], ithaca: [690, 545],
}

const layout = { ...rawLayout, nodes: Object.fromEntries(Object.entries(rawLayout.nodes).map(([id, p]) => [id, LABEL_FIX(id, p)])) }
function LABEL_FIX(id, p) { const o = LABEL[id]; return o ? { ...p, lx: o[0], ly: o[1], leader: true } : p }
const NODE = Object.fromEntries(map.nodes.map(n => [n.id, n]))
const INK = '#3d2f22', PAPER = '#fbf4e2'
// 이름표는 평소 작게, 마우스를 올리거나 고를 수 있을 때 크게 (CSS .lbl)
const Zoom = ({ children }) => <g className="lbl">{children}</g>


function City({ x, y, color }) {
  return (
    <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round" transform={`translate(${x},${y}) scale(1.4)`}>
      <ellipse cy="9" rx="20" ry="5" fill={INK} opacity=".2" stroke="none" />
      <rect x="-15" y="-6" width="30" height="15" fill={PAPER} />
      <path d="M-15,-6 v-4 h5 v4 h5 v-4 h5 v4 h5 v-4 h5 v4" fill={PAPER} />
      <path d="M-9,-10 L0,-19 L9,-10 Z" fill={color} />
      <path d="M-6,-3 v10 M-2,-3 v10 M2,-3 v10 M6,-3 v10" strokeWidth="1.2" />
    </g>
  )
}

function Banner({ x, y, text, sub, color }) {
  const w = Math.max(text.length * 26, 80) + 34, h = 40
  const L = x - w / 2, R = x + w / 2, T = y - h / 2, B = y + h / 2
  return (
    <g>
      <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
        <path d={`M${L - 16},${T + 8} L${L},${T + 8} L${L},${B + 6} L${L - 16},${B + 6} L${L - 8},${y + 7} Z`} fill={color} style={{ filter: 'brightness(.7)' }} />
        <path d={`M${R + 16},${T + 8} L${R},${T + 8} L${R},${B + 6} L${R + 16},${B + 6} L${R + 8},${y + 7} Z`} fill={color} style={{ filter: 'brightness(.7)' }} />
        <path d={`M${L},${T} Q${x},${T - 7} ${R},${T} L${R},${B} Q${x},${B - 7} ${L},${B} Z`} fill={color} />
      </g>
      <text x={x} y={y + 8} textAnchor="middle" className="t-title" fontSize="26" fill={PAPER}>{text}</text>
      {sub && <text x={x} y={B + 20} textAnchor="middle" className="t-label" fontSize="15" fill={INK} stroke={PAPER} strokeWidth="5" paintOrder="stroke">{sub}</text>}
    </g>
  )
}

function Seal({ x, y, terrain, owner }) {
  const c = TERRAIN[terrain].color
  return (
    <g>
      {owner && <circle cx={x} cy={y} r="24" fill="none" stroke={teamColor(owner)} strokeWidth="7" />}
      <circle cx={x} cy={y + 2} r="16" fill={INK} opacity=".25" />
      <circle cx={x} cy={y} r="16" fill={c} stroke={INK} strokeWidth="1.5" />
      {terrain === 'mountain' && <path d={`M${x - 7},${y + 4} L${x - 1},${y - 6} L${x + 7},${y + 4} Z`} fill={PAPER} />}
      {terrain === 'plain' && <path d={`M${x - 6},${y + 4} q2,-6 3,-8 M${x},${y + 4} q0,-7 1,-10 M${x + 6},${y + 4} q-1,-6 -3,-8`} stroke={PAPER} strokeWidth="1.8" fill="none" strokeLinecap="round" />}
      {terrain === 'island' && <path d={`M${x - 7},${y + 1} q3.5,-4 7,0 t7,0 M${x - 7},${y + 6} q3.5,-4 7,0 t7,0`} stroke={PAPER} strokeWidth="2" fill="none" strokeLinecap="round" />}
    </g>
  )
}

function Plate({ x, y, text, color, owner }) {
  const size = 20, w = text.length * size * .98 + 22, h = size + 14
  return (
    <g>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx="7" fill={owner ? teamColor(owner) : PAPER} fillOpacity=".95" stroke={owner ? INK : color} strokeWidth="2" />
      <text x={x} y={y + size * .36} textAnchor="middle" className="t-label" fontSize={size} fill={owner ? PAPER : color}>{text}</text>
    </g>
  )
}

import { useState } from 'react'

export default function GameMap({ regions = {}, teams = [], highlight, selected, onPick, arrows = [] }) {
  const [hover, setHover] = useState(null)
  const capOwner = Object.fromEntries(teams.filter(t => t.capitalId).map(t => [t.capitalId, t]))
  const hl = highlight ?? new Set()
  return (
    <div className="map">
      <img src="/map-base.jpg" alt="" draggable="false" />
      <svg viewBox={`0 0 ${layout.width} ${layout.height}`}>
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="context-stroke" />
          </marker>
        </defs>
        {layout.edges.map((e, i) => e.route === 'land' ? (
          <g key={i}>
            <path d={e.d} fill="none" stroke={PAPER} strokeWidth="10" strokeLinecap="round" opacity=".85" />
            <path d={e.d} fill="none" stroke="#3a2a1a" strokeWidth="4.6" strokeLinecap="round" strokeDasharray="16 6" />
          </g>
        ) : <path key={i} d={e.d} fill="none" stroke="#1f5566" strokeWidth="5.5" strokeLinecap="round" strokeDasharray=".1 11" />)}

        {arrows.map((a, i) => {
          const f = layout.nodes[a.from], t = layout.nodes[a.to]
          if (!f || !t) return null
          return <path key={i} d={`M${f.x},${f.y} Q${(f.x + t.x) / 2},${Math.min(f.y, t.y) - 50} ${t.x},${t.y}`} fill="none" stroke={a.color} strokeWidth="6" strokeDasharray="2 10" strokeLinecap="round" markerEnd="url(#arrow)" opacity=".9" />
        })}

        {[...map.nodes].sort((a, b) => (a.id === hover || a.id === selected) - (b.id === hover || b.id === selected)).map(n => {
          const p = layout.nodes[n.id]
          const owner = regions[n.id]?.owner ?? null
          const isHl = hl.has(n.id), isSel = selected === n.id
          const pick = onPick ? () => onPick(n.id) : undefined
          return (
            <g key={n.id} className={`node ${isHl ? 'hl' : ''} ${isSel ? 'sel' : ''} ${hover === n.id ? 'hover' : ''}`} onClick={pick}
              onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(h => (h === n.id ? null : h))}>
              {p.leader && <path d={`M${p.x},${p.y} L${p.lx},${p.ly}`} stroke={INK} strokeWidth="1.5" strokeDasharray="3 3" opacity=".6" />}
              {(isHl || isSel) && <circle cx={p.x} cy={p.y} r="44" className={isSel ? 'ring-sel' : 'ring-hl'} />}
              {n.type === 'capital' && (() => {
                const t = capOwner[n.id]
                const color = t ? teamColor(t.id) : '#7b2d26'
                return <><Zoom><City x={p.x} y={p.y} color={color} /></Zoom><Zoom><Banner x={p.lx} y={p.ly} text={t ? t.name : n.name} sub={t ? n.name : n.hero} color={color} /></Zoom></>
              })()}
              {n.type === 'center' && (
                <>
                  {owner && <circle cx={p.x} cy={p.y} r="34" fill="none" stroke={teamColor(owner)} strokeWidth="8" />}
                  <circle cx={p.x} cy={p.y} r="22" fill="#a8791f" stroke={INK} strokeWidth="1.5" />
                  <path d={`M${p.x - 12},${p.y + 8} Q${p.x - 12},${p.y - 14} ${p.x},${p.y - 14} Q${p.x + 12},${p.y - 14} ${p.x + 12},${p.y + 8} Z`} fill={PAPER} stroke={INK} strokeWidth="1.5" />
                  <Zoom>
                  <rect x={p.lx - 92} y={p.ly - 34} width="184" height="72" rx="8" fill={owner ? teamColor(owner) : PAPER} fillOpacity=".95" stroke="#a8791f" strokeWidth="2.5" />
                  <text x={p.lx} y={p.ly + 4} textAnchor="middle" className="t-title" fontSize="32" fill={owner ? PAPER : '#8a5f0c'}>{n.name}</text>
                  <text x={p.lx} y={p.ly + 27} textAnchor="middle" className="t-label" fontSize="14" fill={owner ? PAPER : INK}>세계의 배꼽 · 명성 +2</text>
                  </Zoom>
                </>
              )}
              {(n.type === 'border' || n.type === 'adventure') && (
                <>
                  <Zoom><Seal x={p.x} y={p.y} terrain={n.terrain} owner={owner} /></Zoom>
                  <Zoom><Plate x={p.lx} y={p.ly} text={n.name} color={TERRAIN[n.terrain].color} owner={owner} /></Zoom>
                </>
              )}
              {/* 클릭·마우스 영역 넓히기 */}
              <circle cx={p.x} cy={p.y} r="34" fill="transparent" />
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export { NODE }
