import assert from 'node:assert/strict'
import { fillLine, shortName, isSideDish, isSoup, mainDish, timeIn, dayTodos, dueAlerts, mealScene, mealCfgOf, charFor, toggleTaste, nextPreview, fromOldConfig, weatherSituation, offCard } from '../src/buddy.js'
import { coerceData } from '../src/storage.js'
import { MEAL_LINES, TODO_LINES, CAL_LINES } from '../src/buddyLines.js'

// 윈도우용 급식알리미가 실제로 낸 결과와 같은지 [메뉴, 문장, 곁들이, 국]
const GO = [["닭갈비", "오늘은 닭갈비래. 닭갈비가 나와. 닭갈비라니!", false, false],
  ["떡꼬치", "오늘은 떡꼬치래. 떡꼬치가 나와. 떡꼬치라니!", false, false],
  ["콘드레국", "오늘은 콘드레국이래. 콘드레국이 나와. 콘드레국이라니!", false, true],
  ["발아현미밥", "오늘은 발아현미밥이래. 발아현미밥이 나와. 발아현미밥이라니!", true, false],
  ["배추김치", "오늘은 배추김치래. 배추김치가 나와. 배추김치라니!", true, false],
  ["육개장", "오늘은 육개장이래. 육개장이 나와. 육개장이라니!", false, true],
  ["키위파인펍(아이스크림)", "오늘은 키위파인펍이래. 키위파인펍이 나와. 키위파인펍이라니!", false, false],
  ["돈가스*", "오늘은 돈가스*래. 돈가스*가 나와. 돈가스*라니!", false, false],
  ["쌀국수", "오늘은 쌀국수래. 쌀국수가 나와. 쌀국수라니!", false, false],
  ["치즈스틱2", "오늘은 치즈스틱2래. 치즈스틱2가 나와. 치즈스틱2라니!", false, false],
  ["짜장면", "오늘은 짜장면이래. 짜장면이 나와. 짜장면이라니!", false, false]]
for (const [m, out, side, soup] of GO) {
  assert.equal(fillLine('{when}{은/는} {main}{이래/래}. {main}{이/가} 나와. {main}{이라니/라니}!', { when: '오늘', main: shortName(m) }), out)
  assert.equal(isSideDish(m), side, m)
  assert.equal(isSoup(m), soup, m)
}
assert.equal(mainDish([{ name: '우유' }, { name: '미역국' }, { name: '김치볶음밥' }]), '김치볶음밥')
// 말투마다 빠진 상황이 없는지
for (const t of [MEAL_LINES, TODO_LINES, CAL_LINES]) for (const k in t) assert.deepEqual(Object.keys(t[k]).sort(), Object.keys(t.friend).sort())

// 시각 읽기
assert.deepEqual(timeIn('3시 회의'), { min: 900, rest: '회의' })
assert.deepEqual(timeIn('협의회 15:30 과학실'), { min: 930, rest: '협의회 과학실' })
assert.deepEqual(timeIn('오전 10시 반 상담'), { min: 630, rest: '상담' })
assert.deepEqual(timeIn('3시까지 제출'), { min: 900, rest: '3시까지 제출' })
assert.equal(timeIn('3시간 수업'), null)
assert.equal(timeIn('6시수 정리'), null)
assert.equal(timeIn('채점'), null)

const D = '2026-11-10' // 화요일
let d = coerceData({ classes: [], pattern: {}, school: { code: '1', region: 'J10', name: 'x' }, overtime: { cfg: { offTime: '16:40' } },
  events: [{ id: 1, start: '2026-11-12', end: '2026-11-12', name: '재량휴업일', type: '휴업일' }],
  todos: { '2026-11-09': [{ id: 9, text: '어제 일', done: false }], [D]: [{ id: 1, text: '끝', done: true }, { id: 2, text: '5시 상담', done: false }, { id: 3, text: '3시 회의', done: false }] } })
assert.deepEqual(dayTodos(d, D, D).map(t => t.id), [9, 3, 2, 1])
assert.deepEqual(dueAlerts(d, new Date(2026, 10, 10, 14, 50)).map(a => a.title), ['10분 뒤 · 15:00'])
assert.deepEqual(dueAlerts(d, new Date(2026, 10, 10, 15, 0)).map(a => a.title), ['지금 할 일 · 15:00'])
assert.deepEqual(dueAlerts(d, new Date(2026, 10, 10, 15, 6)), [])
assert.equal(offCard(d, mealCfgOf(d), D, new Date(2026, 10, 10, 15, 20)).big, '1시간 20분')
assert.equal(offCard(d, mealCfgOf(d), '2026-11-14', new Date(2026, 10, 14, 15, 20)), null)

// 급식 상황 고르기
const lunch = { meal: '중식', dishes: [{ name: '흑미밥', allergy: [] }, { name: '닭갈비', allergy: [15] }, { name: '가지무침', allergy: [] }], cal: '' }
const scene = (p, row = lunch, iso = D) => { const x = { ...d, mealCfg: p }, cfg = mealCfgOf(x); return mealScene({ data: x, cfg, set: charFor(cfg, 'meal', false), iso, today: D, day: { rows: row ? [row] : [] }, row, wx: null }) }
assert.equal(scene({}).sit, 'normal')
assert.equal(scene({ likes: ['닭'] }).sit, 'like')
assert.equal(scene({ likes: ['닭'], dislikes: ['가지'] }).sit, 'mixed')
assert.equal(scene({ allergies: [15], likes: ['닭'] }).sit, 'allergy')
assert.equal(scene({}, null, '2026-11-12').sit, 'off')
assert.match(scene({}, null, '2026-11-12').comment, /재량휴업일이라/)
assert.equal(scene({}, null, '2026-11-14').sit, 'weekend')
assert.equal(scene({ likes: ['닭'] }).mood, 'base') // 표정 바꾸기를 켜야 바뀐다
assert.equal(scene({ likes: ['닭'], moodByMenu: true }).mood, 'happy')
for (const tone of Object.keys(MEAL_LINES)) assert.doesNotMatch(scene({ tone }).comment, /[{}]/)
let c = mealCfgOf(d)
c = { ...c, ...toggleTaste(c, '닭갈비', true) }
assert.deepEqual(c.likes, ['닭갈비'])
c = { ...c, ...toggleTaste(c, '닭갈비', false) }
assert.deepEqual([c.likes, c.dislikes], [[], ['닭갈비']])
assert.equal(weatherSituation({ code: 61, rain: 80, max: 20, min: 10 }), 'rain')
assert.equal(weatherSituation({ code: 61, rain: 20, max: 20, min: 10 }), '')
assert.equal(weatherSituation({ code: 0, rain: 0, max: 2, min: -9 }), 'cold')
// 금요일 오후에는 월요일 점심을 미리 보여 준다
const mm = { '2026-11-13': { rows: [lunch] }, '2026-11-16': { rows: [lunch] }, '2026-11-17': { rows: [lunch] } }
assert.equal(nextPreview(mm, '2026-11-13', new Date(2026, 10, 13, 14, 0)).label, '월요일 점심')
assert.equal(nextPreview(mm, '2026-11-13', new Date(2026, 10, 13, 9, 0)), null)

// 예전 설정 옮기기 — 연결 코드·인증키는 어디에도 남지 않아야 한다
const old = fromOldConfig({ tone: 'hype', likes: ['떡볶이'], jindoToken: 'SECRET', apiKey: 'SECRET', schoolCode: '7', officeCode: 'J10', schoolName: '가고', lat: 37, lon: 127, weatherName: '집',
  activeSet: 'a', rainSet: '없는것', sets: [{ id: 'a', name: '가', images: { base: '1.png', happy: '2.png' }, library: ['3.png', '1.png'], poke: ['안녕'], lines: { normal: ['{메인}!'], like: [] } }] })
assert.doesNotMatch(JSON.stringify(old), /SECRET/)
assert.deepEqual(old.sets[0].files, ['1.png', '2.png', '3.png'])
assert.deepEqual([old.cfg.activeSet, old.cfg.rainSet, old.cfg.tone], ['a', '', 'hype'])
assert.throws(() => fromOldConfig({}))
// 새 항목은 불러올 때 지워지지 않고, 안 쓰면 생기지도 않는다
assert.equal(coerceData({ classes: [], pattern: {}, memoPad: '메모' }).memoPad, '메모')
assert.ok(!('mealCfg' in coerceData({ classes: [], pattern: {} })))
console.log('급식 캐릭터 검사 통과')
