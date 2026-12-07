// 학생용 규칙서(노션)에 넣을 그림들. /guide-art 에서 렌더링해 캡처한다.
import { Helmet, Horse, Galley, Shield, Temple, Scroll, Eye, Drachma, Flag } from './icons.jsx'
import { RULES } from '../../shared/rules.js'
import { teamColor } from './theme.js'

const Card = ({ id, title, children, w = 1200 }) => (
  <section id={id} className="ga-card" style={{ width: w }}>
    {title && <h2 className="ga-title">{title}</h2>}
    {children}
  </section>
)
const C = ({ n }) => <span className="ga-num">{n}</span>

export default function GuideArt() {
  const U = RULES.units
  return (
    <div className="ga">
      {/* 노션 커버 (1500×600) */}
      <section id="cover" className="ga-cover">
        <div className="gc-title">오디세이아</div>
        <div className="gc-sub">에게해 일곱 왕국의 전쟁</div>
        <div className="gc-flags">
          {['phthia', 'troy', 'knossos', 'mycenae', 'sparta', 'pylos', 'ithaca'].map((c, i) => <Flag key={c} capital={c} color={teamColor(`t${i + 1}`)} size={120} />)}
        </div>
      </section>
      {/* 노션 아이콘 (로고) */}
      <section id="logo" className="ga-logo"><Drachma size={236} style={{ filter: "drop-shadow(0 6px 10px #0008)" }} /></section>
      {/* 1. 목표 */}
      <Card id="goal" title="이기는 법: 전쟁이 끝날 때 명성이 가장 높은 나라">
        <div className="ga-row">
          {[
            ['땅 1곳', '+1', <svg key="l" viewBox="0 0 40 40" width="56"><circle cx="20" cy="20" r="16" fill="#3f5f22" stroke="#2a1e14" strokeWidth="2" /><path d="M13 26 q2-7 3-9 M20 26 q0-8 1-11 M27 26 q-1-7-3-9" stroke="#fbf4e2" strokeWidth="2.4" fill="none" strokeLinecap="round" /></svg>],
            ['수도', '+2', <Flag key="f" capital="sparta" color="#6a3d8f" size={60} />],
            ['남의 수도 털기 1번', '+2', <Helmet key="h" size={56} />],
            ['델포이 차지', '+2', <svg key="d" viewBox="0 0 40 40" width="56"><circle cx="20" cy="20" r="16" fill="#a8791f" stroke="#2a1e14" strokeWidth="2" /><path d="M12 26 Q12 12 20 12 Q28 12 28 26Z" fill="#fbf4e2" stroke="#2a1e14" strokeWidth="1.5" /></svg>],
            ['신전 봉헌 1번', '+1', <Temple key="t" size={56} />],
            ['비밀 신탁 성공', '+1', <Eye key="e" size={56} />],
          ].map(([t, p, ic]) => (
            <div key={t} className="ga-tile"><div className="ga-ic">{ic}</div><div className="ga-pts">{p}</div><div className="ga-lbl">{t}</div></div>
          ))}
        </div>
        <p className="ga-foot">명성은 마지막에 한 번만 셉니다. 중간에 많이 가져도 끝에 빼앗기면 소용없습니다.</p>
      </Card>

      {/* 2. 한 라운드 */}
      <Card id="round" title="한 라운드 25분 · 모두 6라운드">
        <div className="ga-flow">
          {[
            ['작전·외교', '7분', '부대 모집\n밀사·봉헌', '#7b2d26'],
            ['명령 제출', '2분', '어디로 갈지\n몰래 정하기', '#6b4a17'],
            ['공개', '2분', '모든 나라의\n진군이 드러남', '#1f5566'],
            ['전투·원정', '10분', '미니게임\n문제 풀이', '#3f5f22'],
            ['정산', '4분', '땅 주인 결정\n수입 받기', '#4a4a4a'],
          ].map(([n, t, d, c], i) => (
            <div key={n} className="ga-step" style={{ '--c': c }}>
              <div className="ga-step-n">{i + 1}</div>
              <div className="ga-step-name">{n}</div>
              <div className="ga-step-t">{t}</div>
              <div className="ga-step-d">{d}</div>
            </div>
          ))}
        </div>
        <p className="ga-foot">1라운드는 신성 휴전 — 델포이에 들어갈 수 없습니다.</p>
      </Card>

      {/* 3. 부대 */}
      <Card id="units" title="부대 — 라운드마다 새로 모집, 쓰면 사라짐">
        <div className="ga-row">
          {[
            [<Helmet key="1" size={84} />, '보병', U.infantry.cost, '걸어서 1칸'],
            [<Horse key="2" size={84} />, '기병', U.cavalry.cost, '걸어서 2칸'],
            [<Galley key="3" size={84} />, '함선', U.ship.cost, '배로 2칸 · 섬'],
            [<Shield key="4" size={84} />, '방어 부대', 0, '우리 땅 어디든'],
          ].map(([ic, n, c, m]) => (
            <div key={n} className="ga-unit">
              <div className="ga-ic">{ic}</div>
              <div className="ga-unit-n">{n}</div>
              <div className="ga-unit-c">{c ? <><Drachma size={26} /> {c}</> : '무료'}</div>
              <div className="ga-unit-m">{m}</div>
            </div>
          ))}
        </div>
        <p className="ga-foot">부대 하나에 2명이 나갑니다. 우리 땅에 적이 오는데 아무도 안 지키면 그대로 빼앗깁니다.</p>
      </Card>

      {/* 4. 지도 읽기 */}
      <Card id="legend" title="지도 읽는 법">
        <div className="ga-legend">
          <div><svg width="90" height="20"><path d="M4 10 H86" stroke="#3a2a1c" strokeWidth="5" strokeDasharray="16 6" /></svg><b>걷는 길</b><span>보병·기병</span></div>
          <div><svg width="90" height="20"><path d="M6 10 H86" stroke="#1f5566" strokeWidth="6" strokeLinecap="round" strokeDasharray=".1 12" /></svg><b>뱃길</b><span>함선</span></div>
          <div><svg width="40" height="40"><circle cx="20" cy="20" r="15" fill="#3f5f22" stroke="#2a1e14" strokeWidth="2" /></svg><b>평야</b><span>몸쓰기 미니게임</span></div>
          <div><svg width="40" height="40"><circle cx="20" cy="20" r="15" fill="#6e3f1c" stroke="#2a1e14" strokeWidth="2" /></svg><b>산</b><span>두뇌·수학</span></div>
          <div><svg width="40" height="40"><circle cx="20" cy="20" r="15" fill="#1f5566" stroke="#2a1e14" strokeWidth="2" /></svg><b>섬</b><span>과학 · 수입 2배</span></div>
          <div><svg width="40" height="40"><circle cx="20" cy="20" r="15" fill="#a8791f" stroke="#2a1e14" strokeWidth="2" /></svg><b>델포이</b><span>지도 한가운데 · 명성 +2</span></div>
        </div>
        <p className="ga-foot">모험의 섬(지도 왼쪽)은 어느 수도에서든 배로 한 칸, 거기서 어느 수도로든 한 칸.</p>
      </Card>

      {/* 5. 전투 */}
      <Card id="battle" title="전투는 이렇게 정해집니다">
        <div className="ga-battles">
          {[
            ['두 나라 이상이 같은 땅', '미니게임 순위대로', '1등이 땅을 가짐\n1등 +3 · 2등 +1 드라크마', '#7b2d26'],
            ['주인 없는 땅에 한 나라만', '운영진과 미니게임', '이기면 땅을 가짐', '#6b4a17'],
            ['주인이 안 지킨 땅에 한 나라만', '싸움 없음', '그대로 빼앗음', '#3f5f22'],
            ['남의 수도', '수비 나라와 한 판', '이기면 드라크마 3 빼앗기 · 명성 +2\n지면 드라크마 4 물어주기', '#1f5566'],
          ].map(([a, b, c, col]) => (
            <div key={a} className="ga-bt" style={{ '--c': col }}>
              <div className="ga-bt-a">{a}</div>
              <div className="ga-arrow">▼</div>
              <div className="ga-bt-b">{b}</div>
              <div className="ga-bt-c">{c}</div>
            </div>
          ))}
        </div>
        <p className="ga-foot">수도는 빼앗기지 않습니다. 돈만 털립니다. 수도를 치려면 드라크마 4개 이상 가지고 있어야 합니다.</p>
      </Card>

      {/* 6. 돈 */}
      <Card id="money" title="드라크마 — 벌고, 쓰고">
        <div className="ga-money">
          <div className="ga-col in">
            <h3>버는 법</h3>
            {[['시작', '8'], ['매 라운드 수도', '+2'], ['매 라운드 땅 1곳', '+1'], ['매 라운드 섬 1곳', '+2'], ['전투 1등 / 2등', '+3 / +1'], ['원정대 문제 풀이', '라운드당 최대 +4'], ['남의 수도 털기', '+3']].map(([a, b]) => <div key={a} className="ga-li"><span>{a}</span><b>{b}</b></div>)}
          </div>
          <div className="ga-coin"><Drachma size={150} /></div>
          <div className="ga-col out">
            <h3>쓰는 곳</h3>
            {[['보병', '2'], ['기병 · 함선', '3'], ['방어 부대', '무료'], ['밀사(비밀 회담)', '2'], ['스핑크스 문제', '1'], ['신전 봉헌 → 명성 +1', '5']].map(([a, b]) => <div key={a} className="ga-li"><span>{a}</span><b>{b}</b></div>)}
          </div>
        </div>
      </Card>

      {/* 7. 특별한 행동 */}
      <Card id="extra" title="알아두면 이기는 것들">
        <div className="ga-row">
          {[
            [<Scroll key="s" size={70} />, '밀사', '다른 나라와 비밀 채팅.\n양쪽 모두 드라크마 2.\n그 라운드 동안만.'],
            [<Eye key="e" size={70} />, '스핑크스', '수수께끼를 맞히면\n다른 나라의 돈이나\n산 부대를 몰래 봄.'],
            [<Temple key="t" size={70} />, '신전 봉헌', '드라크마 5를 바치고\n명성 +1.\n라운드당 한 번.'],
            [<svg key="o" viewBox="0 0 64 64" width="70"><rect x="10" y="6" width="44" height="52" rx="4" fill="#fbf4e2" stroke="#2a1e14" strokeWidth="2.4" /><rect x="15" y="11" width="34" height="42" fill="none" stroke="#a8791f" strokeWidth="1.6" /><text x="32" y="40" textAnchor="middle" fontSize="22" fontWeight="900" fill="#7b2d26">?</text></svg>, '비밀 신탁', '나라마다 받는\n비밀 목표 카드.\n이루면 명성 +1.'],
          ].map(([ic, n, d]) => (
            <div key={n} className="ga-x"><div className="ga-ic">{ic}</div><div className="ga-x-n">{n}</div><div className="ga-x-d">{d}</div></div>
          ))}
        </div>
      </Card>

      {/* 8. 역할 */}
      <Card id="roles" title="우리 나라 사람들의 역할">
        <div className="ga-row">
          {[
            ['주둔', '1명 이상 · 필수', '컴퓨터 담당\n외교·명령\n수도 지키기'],
            ['출전', '부대마다 2명', '전장에서\n미니게임'],
            ['원정', '0~4명', '원정 스테이션에서\n문제 풀어 돈 벌기'],
          ].map(([n, c, d]) => (
            <div key={n} className="ga-role"><div className="ga-role-n">{n}</div><div className="ga-role-c">{c}</div><div className="ga-role-d">{d}</div></div>
          ))}
        </div>
      </Card>

      {/* 9. 깃발 */}
      <Card id="flags" title="일곱 나라">
        <div className="ga-flags">
          {[['phthia', '프티아', '아킬레우스'], ['troy', '트로이', '헥토르'], ['knossos', '크노소스', '이도메네우스'], ['mycenae', '미케네', '아가멤논'], ['sparta', '스파르타', '메넬라오스'], ['pylos', '필로스', '네스토르'], ['ithaca', '이타카', '오디세우스']].map(([c, n, h], i) => (
            <div key={c} className="ga-flag"><Flag capital={c} color={teamColor(`t${i + 1}`)} size={110} /><b>{n}</b><span>{h}</span></div>
          ))}
        </div>
        <p className="ga-foot">깃발 색은 나라(팀)마다 정해집니다.</p>
      </Card>
    </div>
  )
}
