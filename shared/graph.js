// 지도 그래프와 이동 범위 계산. 서버(검증)와 화면(이동 가능 표시)이 함께 쓴다.
import { RULES } from './rules.js';

// ───────── 지도 그래프 ─────────
export function buildGraph(map) {
  const node = Object.fromEntries(map.nodes.map(n => [n.id, n]));
  const adj = Object.fromEntries(map.nodes.map(n => [n.id, []]));
  const link = (a, b, route) => { adj[a].push({ to: b, route }); adj[b].push({ to: a, route }); };
  map.edges.forEach(e => link(e.a, e.b, e.route));
  const caps = map.nodes.filter(n => n.type === 'capital');
  const adv = map.nodes.filter(n => n.type === 'adventure');
  if (map.rules?.adventureSeaFromAllCapitals) caps.forEach(c => adv.forEach(a => link(c.id, a.id, 'sea')));
  if (map.rules?.adventureIslandsLinked) for (let i = 0; i < adv.length; i++) for (let j = i + 1; j < adv.length; j++) link(adv[i].id, adv[j].id, 'sea');
  const center = map.nodes.find(n => n.type === 'center')?.id;
  return { node, adj, center };
}

// 병종으로 from에서 갈 수 있는 곳 (from 제외)
export function reachable(graph, from, unitType) {
  const u = RULES.units[unitType];
  const dist = { [from]: 0 }, q = [from];
  while (q.length) {
    const cur = q.shift();
    if (dist[cur] >= u.range) continue;
    for (const { to, route } of graph.adj[cur]) {
      if (route !== u.route || dist[to] !== undefined) continue;
      if (graph.node[cur]?.type === 'adventure' && graph.node[to]?.type === 'capital') continue; // 모험의 섬에서 수도로는 못 감 (섬을 거친 수도 공격 막기)
      dist[to] = dist[cur] + 1; q.push(to);
    }
  }
  delete dist[from];
  return new Set(Object.keys(dist));
}

