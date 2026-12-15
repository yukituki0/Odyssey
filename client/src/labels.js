// 지도 이름표 겹침 풀기: 이름표 상자끼리, 그리고 이름표와 지점 아이콘이 겹치면 조금씩 밀어낸다.
// 팀 이름이 바뀌면 이름표 폭도 바뀌므로 이름이 바뀔 때마다 다시 계산한다.
const PAD = 6

// 이름표 상자 (가로 w, 세로 h, 기준점에서 위아래 치우침 dy)
export function labelBox(n, text, sub) {
  if (n.type === 'capital') {
    const w = Math.max(text.length * 26, 80) + 34 + 32 // 깃발 몸통 + 양쪽 꼬리
    const subW = sub ? sub.length * 15 + 10 : 0
    return { w: Math.max(w, subW), h: sub ? 74 : 50, dy: sub ? 10 : 0 }
  }
  if (n.type === 'center') return { w: 184, h: 72, dy: 2 }
  return { w: text.length * 19.6 + 22, h: 34, dy: 0 }
}

// 아이콘(움직이지 않는 장애물) 크기
function iconBox(n, p) {
  if (n.type === 'capital') return { x: p.x, y: p.y - 7, w: 46, h: 44 }
  if (n.type === 'center') return { x: p.x, y: p.y, w: 64, h: 64 }
  return { x: p.x, y: p.y, w: 46, h: 46 }
}

function overlap(a, b) {
  const ox = (a.w + b.w) / 2 + PAD - Math.abs(a.x - b.x)
  const oy = (a.h + b.h) / 2 + PAD - Math.abs(a.y - b.y)
  return ox > 0 && oy > 0 ? { ox, oy } : null
}

export function resolveLabels(nodes, pos, texts, width, height) {
  const L = nodes.map(n => {
    const p = pos[n.id], t = texts[n.id], b = labelBox(n, t.text, t.sub)
    return { id: n.id, n, p, w: b.w, h: b.h, dy: b.dy, x: p.lx, y: p.ly + b.dy, x0: p.lx, y0: p.ly + b.dy }
  })
  const icons = nodes.map(n => iconBox(n, pos[n.id]))

  for (let it = 0; it < 200; it++) {
    let moved = false
    // 이름표끼리
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], o = overlap(a, b)
      if (!o) continue
      moved = true
      if (o.ox < o.oy) { const s = Math.sign(a.x - b.x) || 1; a.x += s * o.ox / 2; b.x -= s * o.ox / 2 }
      else { const s = Math.sign(a.y - b.y) || 1; a.y += s * o.oy / 2; b.y -= s * o.oy / 2 }
    }
    // 이름표와 아이콘 (아이콘은 고정)
    for (const a of L) for (const c of icons) {
      const o = overlap(a, c)
      if (!o) continue
      moved = true
      if (o.ox < o.oy) a.x += (Math.sign(a.x - c.x) || 1) * o.ox
      else a.y += (Math.sign(a.y - c.y) || 1) * o.oy
    }
    // 원래 자리로 살짝 당기기 + 지도 밖으로 안 나가게
    for (const a of L) {
      if (!moved) break
      a.x += (a.x0 - a.x) * .02; a.y += (a.y0 - a.y) * .02
      a.x = Math.min(width - a.w / 2 - 8, Math.max(a.w / 2 + 8, a.x))
      a.y = Math.min(height - a.h / 2 - 8, Math.max(a.h / 2 + 8, a.y))
    }
    if (!moved) break
  }

  return Object.fromEntries(L.map(a => {
    // 아이콘에서 상자 가장자리까지 거리가 멀면 지시선
    const gx = Math.max(0, Math.abs(a.p.x - a.x) - a.w / 2), gy = Math.max(0, Math.abs(a.p.y - a.y) - a.h / 2)
    return [a.id, { ...a.p, lx: a.x, ly: a.y - a.dy, leader: Math.hypot(gx, gy) > 28 }]
  }))
}
