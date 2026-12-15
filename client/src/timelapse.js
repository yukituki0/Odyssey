// 타임랩스 파일 만들기: 서버의 라운드별 기록 + 지도 + 팀 정보를 플레이어 HTML 하나에 넣어 내려받게 한다.
// 받은 파일은 인터넷 없이 더블클릭만으로 열린다 (지도 그림도 파일 안에 들어감).
import player from './timelapse-player.html?raw'
import rawLayout from '../../shared/map-layout.json'
import map from '../../shared/map.json'
import { teamColor } from './theme.js'
import { josa } from '../../shared/josa.js'
import { createElement } from 'react'
import GameMap from './GameMap.jsx'
import { Flag } from './icons.jsx'

const NODE = Object.fromEntries(map.nodes.map(n => [n.id, n]))

async function mapImage() {
  const blob = await (await fetch('/map-base.jpg')).blob()
  return new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob) })
}

// 라운드마다 학생들이 볼 사건 문장 (점령·약탈·방어·선두 교체)
function events(frames, team) {
  frames.forEach((f, i) => {
    const prev = frames[i - 1], out = []
    if (!prev) { f.events = []; return }
    for (const [id, o] of Object.entries(f.regions)) {
      if (!o || prev.regions[id] === o || !NODE[id]) continue
      const before = prev.regions[id]
      out.push({ color: teamColor(o), big: NODE[id].type === 'center',
        text: before ? `⚔ ${josa(team(o), '이가')} ${team(before)}에게서 ${josa(NODE[id].name, '을를')} 빼앗았다` : `🏴 ${josa(team(o), '이가')} ${josa(NODE[id].name, '을를')} 차지했다` })
    }
    for (const [id, o] of Object.entries(prev.regions)) {
      if (o && !f.regions[id] && NODE[id]) out.push({ color: teamColor(o), text: `💨 ${team(o)}, ${NODE[id].name}에서 물러남` })
    }
    for (const b of f.battles) {
      if (b.kind !== 'raid') continue
      const won = Object.entries(b.success ?? {}).filter(([, v]) => v).map(([id]) => id)
      const place = NODE[b.target]?.name ?? b.target
      if (won.length) out.push({ color: teamColor(won[0]), big: true, text: `🔥 ${josa(won.map(team).join('·'), '이가')} ${team(b.defender)}의 수도 ${josa(place, '을를')} 약탈했다` })
      else out.push({ color: teamColor(b.defender), text: `🛡 ${josa(team(b.defender), '이가')} 수도 ${josa(place, '을를')} 지켜냈다` })
    }
    const leader = x => Object.entries(x.fame).filter(([, v]) => v.rank === 1).map(([id]) => id).sort().join()
    if (i > 1 && leader(f) !== leader(prev)) {
      const ids = leader(f).split(',')
      out.unshift({ color: teamColor(ids[0]), big: true, text: `👑 선두 교체! ${ids.map(team).join('·')} ${ids.length > 1 ? '공동 1위' : '1위'}` })
    }
    f.events = out
  })
}

// 화면에 쓰는 지도(GameMap)를 그대로 그려 라운드별 SVG로 넣는다. 새로 차지한 땅·약탈당한 수도는 강조 고리
async function mapFrames(frames, teams) {
  const { renderToStaticMarkup } = await import('react-dom/server')
  const pub = teams.map(t => ({ id: t.id, name: t.name, capitalId: t.capital }))
  for (const t of teams) t.flag = renderToStaticMarkup(createElement(Flag, { capital: t.capital ?? t.id, color: t.color, size: 48 }))
  frames.forEach((f, i) => {
    const prev = frames[i - 1]
    const hl = new Set()
    if (prev) for (const [id, o] of Object.entries(f.regions)) if (o && prev.regions[id] !== o) hl.add(id)
    for (const b of f.battles) if (b.kind === 'raid') hl.add(b.target)
    const regions = Object.fromEntries(Object.entries(f.regions).map(([id, o]) => [id, { owner: o }]))
    const html = renderToStaticMarkup(createElement(GameMap, { regions, teams: pub, highlight: hl }))
    f.svg = html.slice(html.indexOf('<svg'), html.lastIndexOf('</svg>') + 6)
  })
}

// 지도에 필요한 화면 CSS만 골라 담기 (지금 운영 본부 화면에 올라와 있는 규칙에서)
function mapCss() {
  const want = /(^|[\s,(])(:root|\.map\b|\.map-inner|\.node|\.lbl|\.ring-|\.t-title|\.t-label)/
  const out = []
  for (const sh of document.styleSheets) {
    let rules; try { rules = sh.cssRules } catch { continue }
    for (const r of rules) {
      if (r.selectorText && want.test(r.selectorText)) out.push(r.cssText)
      else if (r.type === CSSRule.KEYFRAMES_RULE && r.name === 'pulse') out.push(r.cssText)
    }
  }
  return out.join('\n')
}

// 함렛 글꼴: 파일 안 글자에 필요한 조각(unicode-range)만 담아 인터넷 없이도 같은 글씨로
async function fontCss(text) {
  const cps = new Set([...text].map(ch => ch.codePointAt(0)))
  const hit = range => range.split(',').some(p => {
    const m = p.trim().replace(/^U\+/i, '').split('-')
    if (m[0].includes('?')) { const lo = parseInt(m[0].replace(/\?/g, '0'), 16), hi = parseInt(m[0].replace(/\?/g, 'F'), 16); return [...cps].some(c => c >= lo && c <= hi) }
    const lo = parseInt(m[0], 16), hi = m[1] ? parseInt(m[1], 16) : lo
    for (const c of cps) if (c >= lo && c <= hi) return true
    return false
  })
  const faces = []
  for (const sh of document.styleSheets) {
    let rules; try { rules = sh.cssRules } catch { continue }
    for (const r of rules) if (r.type === CSSRule.FONT_FACE_RULE && /hahmlet/i.test(r.style.getPropertyValue('font-family'))) faces.push(r)
  }
  const out = await Promise.all(faces.map(async r => {
    const range = r.style.getPropertyValue('unicode-range') || 'U+0-10FFFF'
    if (!hit(range)) return ''
    const url = /url\(["']?([^"')]+\.woff2)["']?\)/.exec(r.style.getPropertyValue('src'))?.[1]
    if (!url) return ''
    const blob = await (await fetch(new URL(url, r.parentStyleSheet?.href ?? location.href))).blob()
    const data = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob) })
    return `@font-face{font-family:'Hahmlet';font-style:normal;font-display:swap;font-weight:${r.style.getPropertyValue('font-weight') || 400};src:url(${data}) format('woff2');unicode-range:${range}}`
  }))
  return out.join('\n')
}

// 라운드별 전투 카드: 어디서(전장·미니게임) 누가 싸워 어떻게 끝났는지
const ARENA = { plain: '평야 전장', mountain: '산 전장', island: '섬 전장', capital: '수도 공방' }
const KIND = { raid: ['🔥', '수도 침공'], multi: ['⚔', '다팀전'], quiz: ['📜', '단독 진입 · 문제'], auto: ['🏴', '무혈 점령'], cancel: ['💨', '침공 취소'] }
const ORDER = { raid: 0, multi: 1, quiz: 2, auto: 3, cancel: 4 }
function cards(frames, team) {
  frames.forEach((f, i) => {
    const prev = frames[i - 1]
    f.cards = [...f.battles].sort((a, b) => (ORDER[a.kind] ?? 9) - (ORDER[b.kind] ?? 9)).map(b => {
      const place = NODE[b.target]?.name ?? b.target
      const [icon, kind] = KIND[b.kind] ?? ['⚔', '전투']
      const before = prev?.regions[b.target] ?? null
      const sub = [kind, b.kind === 'raid' ? ARENA.capital : ARENA[b.arena], b.game].filter(Boolean).join(' · ')
      const chip = (id, tag) => ({ id, name: team(id), color: teamColor(id), tag })
      let teamsOut = [], result = '', win = b.winner
      if (b.kind === 'raid') {
        const won = (b.teams ?? []).filter(id => b.success?.[id])
        teamsOut = [chip(b.defender, '수비'), ...(b.teams ?? []).map(id => chip(id, b.success?.[id] ? '약탈 성공' : '실패'))]
        result = won.length ? `${josa(won.map(team).join('·'), '이가')} 수도를 털었다!` : `${josa(team(b.defender), '이가')} 막아냈다${b.defendBonus ? ` · 방어 보상 ${b.defendBonus}드라크마` : ''}`
        win = won[0] ?? b.defender
      } else if (b.kind === 'multi') {
        const rk = b.ranking ?? b.teams ?? []
        teamsOut = rk.map((id, j) => chip(id, `${j + 1}위`))
        const pay = Object.entries(b.indemnity ?? {}).map(([id, n]) => `${team(id)} ${n}`).join(', ')
        result = (before && before !== b.winner ? `${josa(team(b.winner), '이가')} ${team(before)}에게서 빼앗았다` : before === b.winner ? `${josa(team(b.winner), '이가')} 지켜냈다` : `${josa(team(b.winner), '이가')} 차지했다`) + (pay ? ` · 패자가 낸 돈: ${pay}` : '')
      } else if (b.kind === 'quiz') {
        teamsOut = (b.teams ?? []).map(id => chip(id, id === b.winner ? '정답' : '오답'))
        result = b.winner ? `${josa(team(b.winner), '이가')} 문제를 풀고 차지했다` : '아무도 못 풀어 점령 실패'
      } else if (b.kind === 'auto') {
        teamsOut = (b.teams ?? []).map(id => chip(id, '진군'))
        result = before && before !== b.winner ? `싸움 없이 ${team(before)}의 땅을 차지했다` : '맞서는 나라 없이 차지했다'
      } else {
        teamsOut = (b.teams ?? []).map(id => chip(id, '취소'))
        result = '드라크마가 모자라 침공을 접었다'
      }
      return { target: b.target, icon, place, sub, teams: teamsOut, result, color: win ? teamColor(win) : '#8a7a5a', big: b.kind === 'raid' || b.kind === 'multi' }
    })
    // 무혈 점령은 한 장으로 묶기 (나라 → 땅)
    const autos = f.battles.filter(b => b.kind === 'auto')
    f.cards = f.cards.filter(k => k.icon !== KIND.auto[0])
    if (autos.length) f.cards.push({ targets: autos.map(b => b.target), icon: KIND.auto[0], place: '무혈 점령', sub: '맞서는 나라 없이 진군한 곳',
      teams: autos.map(b => ({ id: b.winner, name: team(b.winner), color: teamColor(b.winner), tag: `→ ${NODE[b.target]?.name ?? b.target}` })), result: `${autos.length}곳이 싸움 없이 주인을 찾았다`, color: '#a8791f' })
  })
}

export async function downloadTimelapse(state, send) {
  const r = await send('admin:timelapse')
  if (!r?.ok) return r
  const frames = r.frames
  if (frames.length < 2) return { ok: false, error: '아직 정산이 끝난 라운드가 없소' }
  const teams = Object.values(state.full.teams).map(t => ({ id: t.id, name: t.name, color: teamColor(t.id), capital: t.capitalId, capitalName: t.capitalId ? NODE[t.capitalId].name : '' }))
  const team = id => teams.find(t => t.id === id)?.name ?? id
  events(frames, team)
  cards(frames, team)
  await mapFrames(frames, teams)
  const data = {
    W: rawLayout.width, H: rawLayout.height, edges: rawLayout.edges.map(e => ({ d: e.d, route: e.route })),
    nodes: map.nodes.filter(n => rawLayout.nodes[n.id]).map(n => ({ id: n.id, name: n.name, type: n.type, ...rawLayout.nodes[n.id] })),
    teams, frames, mapImg: await mapImage(),
  }
  // </script> 가 데이터 안에 있어도 깨지지 않게
  const json = JSON.stringify(data).replace(/</g, '\\u003c')
  const fonts = await fontCss(player + JSON.stringify({ teams, ev: frames.map(f => f.events), svg: frames.map(f => f.svg.replace(/<[^>]+>/g, '')) }))
  const html = player.replace('/*__MAPCSS__*/', () => mapCss() + '\n' + fonts).replace('/*__DATA__*/null', () => json)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
  const d = new Date(), p = n => String(n).padStart(2, '0')
  a.download = `오디세이아-타임랩스-${d.getMonth() + 1}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.html`
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  return { ok: true }
}
