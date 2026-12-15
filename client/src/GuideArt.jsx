// 학생용 규칙서(노션)에 넣을 그림들. /guide-art 에서 렌더링해 캡처한다.
import { Helmet, Horse, Galley, Temple, Scroll, Eye, Drachma, Flag } from './icons.jsx'
import { RULES } from '../../shared/rules.js'
import { teamColor } from './theme.js'

const Card = ({ id, title, children, w = 1200 }) => (
  <section id={id} className="ga-card" style={{ width: w }}>
    {title && <h2 className="ga-title">{title}</h2>}
    {children}
  </section>
)
const C = ({ n }) => <span className="ga-num">{n}</span>

// 한눈에 보기 부품
const Q = ({ n, ic, big, small }) => (
  <div className="gq">
    {n && <span className="gq-n">{n}</span>}
    <div className="gq-ic">{ic}</div>
    <div className="gq-big">{big}</div>
    {small && <div className="gq-small">{small}</div>}
  </div>
)
const Arrow = () => <svg className="gq-arrow" viewBox="0 0 40 40" width="40"><path d="M6 20 H30 M22 11 L32 20 L22 29" stroke="#8a6a2c" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
const Person = () => <svg viewBox="0 0 40 56" width="40"><circle cx="20" cy="12" r="9" fill="#7b2d26" /><path d="M4 54 Q4 26 20 26 Q36 26 36 54Z" fill="#7b2d26" /></svg>
const Laurel = () => (
  <svg viewBox="0 0 120 96" width="110">
    <path d="M30 18 H90 V40 Q90 66 60 70 Q30 66 30 40Z" fill="#e9c46a" stroke="#6b4a17" strokeWidth="3" />
    <path d="M30 26 Q12 26 14 40 Q16 52 32 52 M90 26 Q108 26 106 40 Q104 52 88 52" stroke="#6b4a17" strokeWidth="4" fill="none" />
    <path d="M52 70 V80 H44 V90 H76 V80 H68 V70" fill="#a8791f" stroke="#6b4a17" strokeWidth="3" />
    <text x="60" y="54" textAnchor="middle" fontSize="30" fontWeight="900" fill="#7b2d26">1</text>
  </svg>
)
const Land = ({ n, pick, win }) => (
  <svg viewBox="0 0 120 80" width="120">
    <path d="M8 60 Q20 20 50 26 Q70 8 100 22 Q118 40 104 62 Q80 76 50 70 Q20 76 8 60Z" fill="#e4d3a4" stroke="#6b4a17" strokeWidth="2.5" />
    {[[36, 50], [62, 38], [86, 54]].slice(0, n).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" fill={win ? '#7b2d26' : '#3f5f22'} stroke="#2a1e14" strokeWidth="2" />)}
    {pick && <path d="M20 72 Q40 40 58 42" stroke="#7b2d26" strokeWidth="4" fill="none" strokeDasharray="6 5" markerEnd="none" />}
    {win && <g transform="translate(30 14)"><path d="M6 36 V2" stroke="#2a1e14" strokeWidth="3" /><path d="M6 3 H24 L19 10 L24 17 H6Z" fill="#7b2d26" stroke="#2a1e14" strokeWidth="1.5" /></g>}
  </svg>
)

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
      {/* 0. 한눈에 보기: 글을 거의 안 읽어도 되게 그림 위주로 */}
      <Card id="q1" title="한눈에 보기 ① 이 게임은">
        <div className="gq-row">
          <Q n="7" ic={<div className="gq-flags">{['phthia', 'troy', 'knossos', 'mycenae', 'sparta', 'pylos', 'ithaca'].map((c, i) => <Flag key={c} capital={c} color={teamColor(`t${i + 1}`)} size={44} />)}</div>} big="일곱 나라" small="우리 팀이 한 나라" />
          <Arrow />
          <Q ic={<Land n={3} />} big="땅 차지하기" small="지도 위 빈 땅·남의 땅" />
          <Arrow />
          <Q ic={<Laurel />} big="명성 1등이 우승" small="6라운드가 끝날 때" />
        </div>
      </Card>

      <Card id="q2" title="한눈에 보기 ② 한 라운드에 하는 일">
        <div className="gq-row">
          <Q n="1" ic={<><Drachma size={58} /><span className="gq-to">→</span><Helmet size={62} /></>} big="부대 사기" small="드라크마로" />
          <Arrow />
          <Q n="2" ic={<Land n={2} pick />} big="보낼 땅 고르기" small="몰래 정해요" />
          <Arrow />
          <Q n="3" ic={<><Person /><Person /></>} big="전장에서 게임" small="부대마다 2명이 나가요" />
          <Arrow />
          <Q n="4" ic={<Land n={1} win />} big="이기면 우리 땅" small="다음 라운드에 또" />
        </div>
      </Card>

      <Card id="q3" title="한눈에 보기 ③ 드라크마 버는 법">
        <div className="gq-row">
          <Q ic={<Flag capital="sparta" color="#6a3d8f" size={70} />} big={<>수도 <b className="gq-plus">+2</b></>} small="라운드마다" />
          <Q ic={<Land n={1} win />} big={<>땅 1곳 <b className="gq-plus">+1</b></>} small="라운드마다" />
          <Q ic={<><Person /><Scroll size={56} /></>} big="문제 풀기" small="자리에 남은 사람들이" />
          <Q ic={<Helmet size={62} />} big="싸워서 이기기" small="진 나라가 돈을 내요" />
        </div>
      </Card>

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
            ['전투', '10분', '미니게임\n문제 풀이', '#3f5f22'],
            ['정산', '4분', '땅 주인 결정\n수입 받기', '#4a4a4a'],
          ].map(([n, t, d, c], i) => (
            <div key={n} className="ga-fs" style={{ '--c': c }}>
              <div className="ga-fs-n">{i + 1}</div>
              <div className="ga-fs-name">{n}</div>
              <div className="ga-step-t">{t}</div>
              <div className="ga-fs-d">{d}</div>
            </div>
          ))}
        </div>
        <p className="ga-foot">1라운드는 신성 휴전 — 델포이에 들어갈 수 없습니다.</p>
      </Card>

      {/* 3. 부대 */}
      <Card id="units" title="부대 — 라운드마다 2개까지, 쓰면 사라짐">
        <div className="ga-row">
          {[
            [<Helmet key="1" size={84} />, '보병', U.infantry.cost, '걸어서 1칸'],
            [<Horse key="2" size={84} />, '기병', U.cavalry.cost, '걸어서 1~2칸'],
            [<Galley key="3" size={84} />, '함선', U.ship.cost, '배로 1~2칸 · 섬'],
          ].map(([ic, n, c, m]) => (
            <div key={n} className="ga-unit">
              <div className="ga-ic">{ic}</div>
              <div className="ga-unit-n">{n}</div>
              <div className="ga-unit-c">{c ? <><Drachma size={26} /> {c}</> : '무료'}</div>
              <div className="ga-unit-m">{m}</div>
            </div>
          ))}
        </div>
        <p className="ga-foot">부대 하나에 2명이 나갑니다. 우리 땅으로 부대를 보내면 그 땅을 지킵니다. 아무도 안 지키면 그대로 빼앗깁니다.</p>
      </Card>

      {/* 4. 지도 읽기 */}
      <Card id="legend" title="지도 읽는 법">
        <div className="ga-legend">
          <div><svg width="90" height="20"><path d="M4 10 H86" stroke="#3a2a1c" strokeWidth="5" strokeDasharray="16 6" /></svg><b>걷는 길</b><span>보병·기병</span></div>
          <div><svg width="90" height="20"><path d="M6 10 H86" stroke="#1f5566" strokeWidth="6" strokeLinecap="round" strokeDasharray=".1 12" /></svg><b>뱃길</b><span>함선</span></div>
          <div><svg width="40" height="40"><circle cx="20" cy="20" r="15" fill="#3f5f22" stroke="#2a1e14" strokeWidth="2" /></svg><b>평야 3곳</b><span>평야 전장</span></div>
          <div><svg width="40" height="40"><circle cx="20" cy="20" r="15" fill="#6e3f1c" stroke="#2a1e14" strokeWidth="2" /></svg><b>산 3곳</b><span>산 전장 · 델포이 포함</span></div>
          <div><svg width="40" height="40"><circle cx="20" cy="20" r="15" fill="#1f5566" stroke="#2a1e14" strokeWidth="2" /></svg><b>섬 4곳</b><span>섬 전장 · 모험의 섬 2곳 포함</span></div>
          <div><svg width="40" height="40"><circle cx="20" cy="20" r="15" fill="#a8791f" stroke="#2a1e14" strokeWidth="2" /></svg><b>델포이</b><span>산 지형 · 한가운데 · 명성 +2</span></div>
        </div>
        <p className="ga-foot">모험의 섬(지도 왼쪽)은 어느 수도에서든 배로 한 칸. 섬에서 수도로는 갈 수 없습니다.</p>
      </Card>

      {/* 5. 전투 */}
      <Card id="battle" title="전투는 이렇게 정해집니다">
        <div className="ga-battles">
          {[
            ['두 나라 이상이 같은 땅', '미니게임 순위대로', `1등이 땅 + 드라크마 1\n진 나라는 1등에게 배상금\n${[2, 3, 4].map(k => `${k}등 ${RULES.indemnity[k]}`).join(' · ')}`, '#7b2d26'],
            ['한 나라만 온 땅', '싸움 없이 점령', '빈 땅이든 남의 땅이든\n출전 인원은 자리로 복귀\n그 라운드 문제 풀이 상한 +2', '#6b4a17'],
            ['남의 수도', '수비 나라와 한 판', `이기면 드라크마 ${RULES.capitalRaid.successSteal} · 명성 +${RULES.capitalRaid.successFame}\n(다음 라운드는 수도 침공 쉬기)\n지면 드라크마 ${RULES.capitalRaid.failPenalty} 물어주기\n다 막으면 수비 나라가\n온 나라 수 × ${RULES.capitalRaid.defendPerAttacker} 더`, '#1f5566'],
          ].map(([a, b, c, col]) => (
            <div key={a} className="ga-bt" style={{ '--c': col }}>
              <div className="ga-bt-a">{a}</div>
              <div className="ga-arrow">▼</div>
              <div className="ga-bt-b">{b}</div>
              <div className="ga-bt-c">{c}</div>
            </div>
          ))}
        </div>
        <p className="ga-foot">우리 땅으로 부대를 보내면 그 땅을 지킵니다. 수도는 빼앗기지 않고 돈만 털립니다. 수도를 치려면 드라크마 4개 이상 가지고 있어야 합니다.</p>
      </Card>

      {/* 6. 돈 */}
      <Card id="money" title="드라크마 — 벌고, 쓰고">
        <div className="ga-money">
          <div className="ga-col in">
            <h3>버는 법</h3>
            {[['시작', '8'], ['매 라운드 수도', '+2'], ['매 라운드 땅 1곳 (섬 포함)', '+1'], ['다팀전 1등', '+1 · 배상금'], ['다팀전에서 지면', `배상금 −${RULES.indemnity[2]} ~ −${RULES.indemnity[4]}`], ['「문제」 탭 문제 풀이', '라운드당 최대 +4'], ['싸움 없이 점령한 땅', '그 라운드 문제 상한 +2'], ['남의 수도 털기', '+3']].map(([a, b]) => <div key={a} className="ga-li"><span>{a}</span><b>{b}</b></div>)}
          </div>
          <div className="ga-coin"><Drachma size={150} /></div>
          <div className="ga-col out">
            <h3>쓰는 곳</h3>
            {[['보병', '2'], ['기병 · 함선', '3'], ['밀사(비밀 회담)', '2'], ['스핑크스 문제', '1'], ['신전 봉헌 → 명성 +1', '5']].map(([a, b]) => <div key={a} className="ga-li"><span>{a}</span><b>{b}</b></div>)}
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
            ['주둔', '1명 이상 · 필수', '컴퓨터·외교·명령\n「문제」 탭에서 풀어\n드라크마 벌기'],
            ['출전', '부대마다 2명', '전장에서\n미니게임'],
          ].map(([n, c, d]) => (
            <div key={n} className="ga-role"><div className="ga-role-n">{n}</div><div className="ga-role-c">{c}</div><div className="ga-role-d">{d}</div></div>
          ))}
        </div>
      </Card>

      {/* 10. 문제 풀이 */}
      <Card id="quiz" title="「문제」 탭 — 자리에 남은 사람들이 같이 풀기">
        <div className="ga-row">
          {[['쉬움', `${RULES.study.easy}개 맞히면`, '#3f5f22'], ['보통', `${RULES.study.normal}개 맞히면`, '#a8791f'], ['어려움', `${RULES.study.hard}개 맞히면`, '#7b2d26']].map(([n, c, col]) => (
            <div key={n} className="ga-bt" style={{ '--c': col, flex: 1 }}>
              <div className="ga-bt-a">{n}</div><div className="ga-bt-c">{c}</div>
              <div className="ga-bt-b" style={{ display: 'flex', gap: 6, justifyContent: 'center', alignItems: 'center', fontSize: 30, margin: '10px 0 0' }}><Drachma size={34} /> +1</div>
            </div>
          ))}
        </div>
        <div className="ga-chips">{['수능형 수학·과학', '초성·넌센스', '그리스 신화·상식', '순서 맞히기·암산'].map(t => <span key={t}>{t}</span>)}</div>
        <p className="ga-foot">난이도를 누르면 한 문제가 나오고, 답을 내면 바로 채점합니다. 한 문제에 답은 한 번, 틀리거나 버리면 {RULES.study.wrongWait}초 동안 새 문제를 못 받습니다. 라운드당 최대 드라크마 {RULES.study.capPerRound}. 작전·외교와 전투 때만.</p>
      </Card>

      {/* 11. 싸움 없이 점령 → 문제 풀이 상한 +2 */}
      <Card id="bonus" title="싸움 없이 땅을 얻으면">
        <div className="ga-flow">
          {[['1', '우리만 왔다', '빈 땅이든 남의 땅이든\n다른 나라가 안 옴'], ['2', '바로 점령', '공개 단계에\n땅이 우리 것이 됨'], ['3', '자리로 복귀', '출전 인원이\n주둔과 다시 합류'], ['4', '문제 상한 +2', '그 라운드 문제 풀이로\n드라크마 2개 더']].map(([n, a, d], i, arr) => (
            <div key={n} className="ga-fs"><div className="ga-fs-n">{n}</div><div className="ga-fs-a">{a}</div><div className="ga-fs-d">{d}</div>{i < arr.length - 1 && <span className="ga-fs-arrow">▶</span>}</div>
          ))}
        </div>
        <p className="ga-foot">그렇게 얻은 땅 1곳마다 +2 (기본 4 → 6). 주인이 지키러 왔다면 다팀전입니다.</p>
      </Card>

      {/* 12. 땅마다 다른 게임 */}
      <Card id="arena" title="땅마다 다른 게임">
        <div className="ga-arenas">
          {[['평야 전장', '#3f5f22', [['트라키아 평야', ['t1', 't2'], '게임 A'], ['아르카디아', ['t4', 't5'], '게임 B']]], ['산 전장', '#6e3f1c', [['핀도스산맥', ['t3', 't7', 't4'], '게임 C']]], ['섬 전장', '#1f5566', [['낙소스섬', ['t5', 't3'], '게임 D'], ['로도스섬', ['t2', 't3'], '게임 E']]]].map(([n, col, lands]) => (
            <div key={n} className="ga-ar" style={{ '--c': col }}>
              <div className="ga-ar-n">{n}</div>
              {lands.map(([l, ts, g]) => <div key={l} className="ga-ar-l"><b>{l}</b><span>{ts.map(t => <i key={t} style={{ background: teamColor(t) }} />)}</span><small>{g}</small></div>)}
            </div>
          ))}
        </div>
        <p className="ga-foot">땅마다 정해진 게임이 있고, 그 땅에서 싸울 때마다 돌아가며 바뀝니다. 순위는 그 땅에 온 나라끼리. (게임은 당일 공개)</p>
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
