// 지도 공평성 검증: 수도별 거리·인접 지형·경로 종류 출력
import fs from 'node:fs';
const map = JSON.parse(fs.readFileSync(new URL('../shared/map.json', import.meta.url)));
const byId = Object.fromEntries(map.nodes.map(n => [n.id, n]));
const adj = {};
const link = (a, b, route) => { (adj[a] ??= []).push({ to: b, route }); (adj[b] ??= []).push({ to: a, route }); };
map.edges.forEach(e => link(e.a, e.b, e.route));
const caps = map.nodes.filter(n => n.type === 'capital');
const adv = map.nodes.filter(n => n.type === 'adventure');
if (map.rules.adventureSeaFromAllCapitals) caps.forEach(c => adv.forEach(a => link(c.id, a.id, 'sea')));
const bfs = (src, ok = () => true) => {
  const d = { [src]: 0 }, q = [src];
  while (q.length) { const u = q.shift(); for (const { to, route } of adj[u] ?? []) {
    if (byId[u].type === 'adventure' && byId[to].type === 'capital') continue; // 섬에서 수도로는 못 감
    if (ok(route) && d[to] === undefined) { d[to] = d[u] + 1; q.push(to); }
  } }
  return d;
};
for (const c of caps) {
  const d = bfs(c.id);
  const near = (adj[c.id] ?? []).filter(x => byId[x.to].type === 'border').map(x => `${byId[x.to].terrain}/${x.route}`).sort();
  const capD = caps.filter(o => o.id !== c.id).map(o => d[o.id]).sort();
  console.log(c.name.padEnd(5), '델포이', d.delphi, '| 다른수도', capD.join(','), '| 모험섬', d.cyclops, '| 인접', near.join(' '));
}
