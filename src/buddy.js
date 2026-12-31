// 급식 캐릭터 — 급식·할 일을 보고 한마디와 표정을 고른다(화면은 views/BuddyCard.jsx).
// 윈도우용 급식알리미에서 옮겨 온 규칙. 설정은 data.mealCfg, 메모는 data.memoPad 에 두어 기기 연동으로 같이 다닌다.
// (두 항목은 defaultData 에 넣지 않는다 — 새 칸이 생긴 것만으로 「양쪽이 다 바뀜」으로 보이지 않게)
import { DAYS, fromISO, toISO, addDays } from './logic.js'
import { ALLERGY, weatherText } from './today.js'
import { MEAL_LINES, TODO_LINES, CAL_LINES, BURSTS } from './buddyLines.js'
import { todosOn, carriedTo } from './todos.js'
import { holidayOn } from './kcal.js'

export const DEFAULT_SET = { id: 'default', name: '주먹밥', images: {}, lib: [] }
export const DEFAULT_MEAL_CFG = {
  tone: 'friend', likes: [], dislikes: [], allergies: [],
  sets: [DEFAULT_SET], // 캐릭터 [{ id, name, lib: [{id, src}], images: {base, happy, sad → lib id}, burst, poke, lines }]
  activeSet: 'default',
  todoSet: '', // 할 일·달력·메모 탭 캐릭터 ('' = 같은 캐릭터)
  rainSet: '', // 비 오는 날 캐릭터 ('' = 같은 캐릭터)
  weather: true,
  moodByMenu: false, // 메뉴에 따라 표정 바꾸기
  offShow: true, // 퇴근까지 남은 시간
}
export function mealCfgOf(data) {
  const c = { ...DEFAULT_MEAL_CFG, ...(data.mealCfg || {}) }
  if (!Array.isArray(c.sets) || !c.sets.some(s => s.id === 'default')) c.sets = [DEFAULT_SET, ...(Array.isArray(c.sets) ? c.sets : [])]
  return c
}
export const patchMealCfg = (d, p) => ({ ...d, mealCfg: { ...mealCfgOf(d), ...p } })
const setById = (c, id) => c.sets.find(s => s.id === id)
export function charFor(cfg, tab, rain) {
  return (tab !== 'meal' && setById(cfg, cfg.todoSet)) || (rain && setById(cfg, cfg.rainSet)) || setById(cfg, cfg.activeSet) || cfg.sets[0]
}

// ---- 문장 ----
export function hasBatchim(s) {
  const r = [...String(s).trim()]
  for (let i = r.length - 1; i >= 0; i--) {
    const ch = r[i], c = ch.codePointAt(0)
    if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 !== 0
    if (/[0-9]/.test(ch)) return '013678'.includes(ch)
    if (/[a-z]/i.test(ch)) return /[lmnr]/i.test(ch)
  }
  return false
}
export function fillLine(tpl, vars = {}) {
  let s = String(tpl).replace(/\{([^{}/]+)\}/g, (m, k) => (k in vars ? vars[k] : m))
  // 조사는 앞에서부터 차례로 — 앞 글자가 정해져야 받침을 볼 수 있다
  for (let m; (m = /\{([^{}/]*)\/([^{}/]*)\}/.exec(s));) s = s.slice(0, m.index) + (hasBatchim(s.slice(0, m.index)) ? m[1] : m[2]) + s.slice(m.index + m[0].length)
  return s
}
const KO = [['좋은메뉴', 'like'], ['싫은메뉴', 'dislike'], ['메인', 'main'], ['메뉴', 'menu'], ['재료', 'al'], ['끼니', 'meal'], ['언제', 'when'], ['행사', 'event']]
export const fromKo = s => KO.reduce((a, [k, e]) => a.split('{' + k + '}').join('{' + e + '}'), String(s))
export const toKo = s => KO.reduce((a, [k, e]) => a.split('{' + e + '}').join('{' + k + '}'), String(s))

// 같은 날·같은 상황이면 늘 같은 문장이 나오게 글자에서 번호를 만든다(FNV-1a)
export function pickFrom(opts, seed) {
  if (!opts || !opts.length) return ''
  let h = 0x811c9dc5
  for (const b of new TextEncoder().encode(seed)) h = Math.imul(h ^ b, 0x01000193) >>> 0
  return opts[h % opts.length]
}
const toneLines = (tbl, tone, sit) => (tbl[tone] && tbl[tone][sit]) || tbl.friend[sit]
function mealLine(set, tone, sit, seed) {
  const own = set.lines && set.lines[sit === 'weekend' || sit === 'off' ? 'nomeal' : sit]
  return own && own.length ? fromKo(pickFrom(own, seed)) : pickFrom(toneLines(MEAL_LINES, tone, sit), seed)
}
export const pokeLines = (set, tone) => (set.poke && set.poke.length ? set.poke.map(fromKo) : toneLines(MEAL_LINES, tone, 'poke'))
export const burstWords = (set, tone) => (set.burst && set.burst.length ? set.burst : BURSTS[tone] || BURSTS.friend)

// ---- 급식 ----
export const shortName = n => n.replace(/\s*[([][^)\]]*[)\]]/g, '').trim() || n
const PLAIN_RICE_NOT = ['볶음', '덮', '비빔', '김밥', '초밥', '국밥', '쌈밥', '주먹', '컵밥', '알밥', '솥밥']
export function isSideDish(name) {
  const n = shortName(name)
  if (n.endsWith('밥') && [...n].length <= 6 && !PLAIN_RICE_NOT.some(k => n.includes(k))) return true
  // 배추김치는 곁들이지만 김치볶음밥·김치찌개는 아니다
  return n.endsWith('김치') || ['깍두기', '석박지', '섞박지', '우유', '요구르트', '요거트', '주스', '단무지', '피클', '음료', '생수'].some(k => n.includes(k))
}
export const isSoup = n => ['국', '탕', '찌개', '스프', '수프', '개장', '전골'].some(k => shortName(n).endsWith(k))
export function mainDish(dishes) {
  const d = dishes.find(x => !isSideDish(x.name) && !isSoup(x.name)) || dishes.find(x => !isSideDish(x.name)) || dishes[0]
  return d ? shortName(d.name) : '밥'
}
export function dishSummary(dishes) {
  const main = mainDish(dishes)
  return [main, ...dishes.map(d => d.name).filter(n => shortName(n) !== main && !isSideDish(n)).map(shortName)].join(', ')
}
export const mealWord = kind => (/조/.test(kind) ? '아침' : /석/.test(kind) ? '저녁' : '점심')
const matchAny = (name, words) => (words || []).some(w => w && name.includes(w))
// 반찬 하나에 좋아함·싫어함·알레르기 표시를 붙인다
export function tasteOf(dish, cfg) {
  const liked = matchAny(dish.name, cfg.likes)
  return { liked, disliked: !liked && matchAny(dish.name, cfg.dislikes), al: (dish.allergy || []).filter(n => cfg.allergies.includes(n)).map(n => ALLERGY[n]).join('·') }
}
// ♥ / × 를 누르면 취향에 넣거나 뺀다
export function toggleTaste(cfg, dishName, like) {
  const key = like ? 'likes' : 'dislikes', other = like ? 'dislikes' : 'likes'
  const drop = ws => ws.filter(w => !dishName.includes(w))
  return { [other]: drop(cfg[other]), [key]: matchAny(dishName, cfg[key]) ? drop(cfg[key]) : [...cfg[key], shortName(dishName)] }
}
const minOf = d => d.getHours() * 60 + d.getMinutes()
export function defaultMeal(rows, isToday, now) {
  const t = minOf(now)
  const want = isToday && t < 510 ? '조식' : isToday && t >= 840 ? '석식' : '중식'
  const i = rows.findIndex(r => r.meal === want)
  return i >= 0 ? i : Math.max(0, rows.findIndex(r => r.meal === '중식'))
}
export const dateLabel = iso => { const d = fromISO(iso); return d.getMonth() + 1 + '/' + d.getDate() + '(' + DAYS[d.getDay()] + ')' }
export const dayDiff = (a, b) => Math.round((fromISO(a) - fromISO(b)) / 86400000)
export const whenWord = (iso, today) => ({ 0: '오늘', 1: '내일', 2: '모레', '-1': '어제' }[dayDiff(iso, today)] || dateLabel(iso))
export function nextWeekdays(iso, n) {
  const out = []
  for (let d = addDays(fromISO(iso), 1); out.length < n; d = addDays(d, 1)) if (d.getDay() % 6) out.push(toISO(d))
  return out
}
// 점심이 지났거나 오늘 급식이 없으면 다음 학교 가는 날 점심 — { label, text } | null
export function nextPreview(meals, today, now) {
  const td = meals[today]
  if (!(td && td.rows && !td.rows.length) && minOf(now) < 780) return null
  for (const iso of nextWeekdays(today, 2)) {
    const m = meals[iso]
    if (!m || !m.rows) return null
    if (!m.rows.length) continue
    const r = m.rows.find(x => x.meal === '중식') || m.rows[0]
    const n = dayDiff(iso, today)
    return { label: (n === 1 ? '내일' : n === 2 ? '모레' : DAYS[fromISO(iso).getDay()] + '요일') + ' ' + mealWord(r.meal), text: dishSummary(r.dishes) }
  }
  return null
}

// ---- 학사일정(진도계획표 일정) ----
const wholeDay = e => !e.period && !e.cls && e.type !== '개인'
export function offName(data, iso) {
  const ev = (data.events || []).find(e => wholeDay(e) && e.start <= iso && iso <= e.end && e.type === '휴업일')
  return ev ? ev.name : holidayOn(iso) || ''
}
const NOTABLE = /고사|평가|시험|방학|재량|휴업|개교기념|체험학습|수학여행|축제|졸업|종업|개학|수능|모의/
export function nextEvent(data, today) {
  const e = (data.events || []).filter(x => wholeDay(x) && x.end >= today && (x.type === '고사' || x.type === '휴업일' || NOTABLE.test(x.name)))
    .sort((a, b) => a.start.localeCompare(b.start))[0]
  if (!e) return null
  const n = Math.max(0, dayDiff(e.start, today))
  return n > 14 ? null : { tag: n ? 'D-' + n : '오늘', name: e.name }
}

// ---- 날씨 ----
export function weatherKind(code) {
  const t = weatherText(code)
  return { 맑음: 'sun', '구름 조금': 'partly', 안개: 'fog', 이슬비: 'rain', 비: 'rain', 소나기: 'rain', 눈: 'snow', 뇌우: 'thunder' }[t] || 'cloud'
}
export function weatherSituation(d) {
  if (!d) return ''
  const k = weatherKind(d.code), known = d.rain != null
  if (k === 'snow' && (!known || d.rain >= 50)) return 'snow'
  if ((k === 'rain' || k === 'thunder') && (!known || d.rain >= 50)) return 'rain'
  if (known && d.rain >= 70) return 'rain'
  if (d.max >= 30) return 'hot'
  if (d.min <= -5) return 'cold'
  return ''
}

// 급식 탭의 한마디·표정. row: 보고 있는 끼니(없으면 null), day: { rows, err } | undefined
export function mealScene({ data, cfg, set, iso, today, day, row, wx }) {
  const vars = { when: whenWord(iso, today), meal: '점심', event: '쉬는 날' }
  if (!data.school) return { comment: '우리 학교를 골라 주면 급식을 알려 줄게요.', mood: 'base', vars }
  if (!day) return { comment: '급식 불러오는 중…', mood: 'base', vars }
  if (day.err) return { comment: '급식을 못 불러왔어요. 인터넷 연결을 확인해 주세요.', mood: 'sad', vars }
  const seed = iso.replace(/-/g, '') + cfg.tone
  let sit = 'normal', mood = 'base', extraSeed = ''
  if (!row) {
    const off = offName(data, iso)
    if (off) vars.event = off
    sit = off ? 'off' : fromISO(iso).getDay() % 6 ? 'nomeal' : 'weekend'
    mood = 'sad'
  } else {
    vars.meal = mealWord(row.meal)
    vars.main = mainDish(row.dishes)
    const t = row.dishes.map(d => ({ n: shortName(d.name), ...tasteOf(d, cfg) }))
    const al = t.find(x => x.al), like = t.find(x => x.liked), dis = t.find(x => x.disliked)
    if (al) { sit = 'allergy'; mood = 'sad'; vars.menu = al.n; vars.al = al.al } else if (like && dis) { sit = 'mixed'; mood = 'happy'; vars.like = like.n; vars.dislike = dis.n } else if (like) { sit = 'like'; mood = 'happy'; vars.menu = like.n } else if (dis) { sit = 'dislike'; mood = 'sad'; vars.menu = dis.n }
    extraSeed = row.meal + (vars.menu || '')
  }
  let comment = fillLine(mealLine(set, cfg.tone, sit, seed + extraSeed), vars)
  const w = weatherSituation(wx)
  if (w) comment += ' ' + fillLine(mealLine(set, cfg.tone, 'w_' + w, seed), vars)
  return { comment, mood: cfg.moodByMenu ? mood : 'base', vars, sit }
}

// ---- 할 일 ----
const T1 = /(오전|오후)?\s*(\d{1,2})\s*[:：]\s*(\d{2})/
const T2 = /(오전|오후)?\s*(\d{1,2})\s*시(?:\s*(반|(\d{1,2})\s*분))?/
// 글에서 시각 찾기: 「3시 회의」 → { min: 900, rest: '회의' }. 없으면 null. 오전·오후를 안 쓴 1~7시는 오후로 본다
export function timeIn(text) {
  const s = String(text || '')
  let g = T1.exec(s), h, m
  if (g) { h = +g[2]; m = +g[3] } else {
    g = T2.exec(s)
    if (!g) return null
    if (!g[3] && /^[간수]/.test(s.slice(g.index + g[0].length))) return null // 3시간, 6시수
    h = +g[2]; m = g[3] === '반' ? 30 : +(g[4] || 0)
  }
  if (h > 23 || m > 59) return null
  if (g[1] === '오후' && h < 12) h += 12
  else if (g[1] === '오전' && h === 12) h = 0
  else if (!g[1] && h >= 1 && h <= 7) h += 12
  // 시각을 따로 보여 주므로 글에서는 뺀다. 「3시까지」처럼 말이 붙어 있으면 그대로 둔다
  const after = s.slice(g.index + g[0].length)
  const rest = !after || /^\s/.test(after) ? (s.slice(0, g.index).trimEnd() + ' ' + after.trimStart()).trim() : s
  return { min: h * 60 + m, rest: rest || s }
}
export const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')

// 그 날 보일 할 일 — 넘어온 것, 안 끝낸 것(시각 순), 끝낸 것 순서
export function dayTodos(data, iso, today) {
  const list = [...todosOn(data, iso).map(t => ({ ...t, from: iso })), ...(iso === today ? carriedTo(data, today).map(t => ({ ...t, late: true })) : [])]
    .map(t => { const g = timeIn(t.text); return { ...t, min: g ? g.min : null, show: g ? g.rest : t.text } })
  const rank = t => (t.done ? 2 : t.late ? 0 : 1)
  return list.map((t, i) => ({ t, i })).sort((a, b) => rank(a.t) - rank(b.t) || (rank(a.t) === 1 ? (a.t.min ?? 9999) - (b.t.min ?? 9999) : 0) || a.i - b.i).map(x => x.t)
}
export function todoScene({ cfg, items, iso, today, now }) {
  const left = items.filter(t => !t.done).length
  const t = minOf(now)
  const near = iso === today && items.find(x => !x.done && x.min != null && x.min >= t && x.min - t <= 30)
  let sit = near ? 'soon' : !items.length ? 'none' : !left ? 'done' : iso !== today ? 'other' : left >= 6 ? 'many' : 'some'
  return { comment: fillLine(pickFrom(toneLines(TODO_LINES, cfg.tone, sit), iso + sit + left), { n: left, soon: near ? hhmm(near.min) + ' ' + near.show : '' }), mood: sit === 'done' ? 'happy' : 'base' }
}
export function calScene(cfg, items) {
  const left = items.filter(t => !t.done).length
  const sit = !items.length ? 'free' : left ? 'left' : 'done'
  return { comment: fillLine(toneLines(CAL_LINES, cfg.tone, sit), { n: left }), mood: sit === 'done' ? 'happy' : 'base' }
}
export const memoScene = cfg => ({ comment: toneLines(CAL_LINES, cfg.tone, 'memo'), mood: 'base' })

// 퇴근까지 — { small, big } | null. 쉬는 날·주말에는 없다
export function offCard(data, cfg, today, now) {
  if (!cfg.offShow || !(fromISO(today).getDay() % 6) || offName(data, today)) return null
  const g = timeIn(((data.overtime || {}).cfg || {}).offTime)
  if (!g) return null
  const off = g.min, left = off - minOf(now)
  if (left > 540 || left <= -120) return null
  if (left <= 0) return { small: '퇴근 ' + hhmm(off), big: '퇴근 시간이에요' }
  const h = Math.floor(left / 60), m = left % 60
  return { small: hhmm(off) + ' 퇴근까지', big: [h ? h + '시간' : '', m ? m + '분' : ''].filter(Boolean).join(' ') }
}

// 시각이 적힌 오늘 할 일 알림 — 10분 전과 정각. [{ key, title, body }]
export function dueAlerts(data, now) {
  const iso = toISO(now), t = minOf(now), out = []
  for (const x of todosOn(data, iso)) {
    const g = !x.done && timeIn(x.text)
    if (!g) continue
    const key = iso + '|' + x.id + '|' + x.text
    if (t >= g.min && t < g.min + 5) out.push({ key: key + '|0', title: '지금 할 일 · ' + hhmm(g.min), body: g.rest })
    else if (t >= g.min - 10 && t < g.min) out.push({ key: key + '|10', title: g.min - t + '분 뒤 · ' + hhmm(g.min), body: g.rest })
  }
  return out
}

// ---- 예전 급식알리미 설정 옮기기 ----
// config.json 에서 캐릭터·말·취향만 골라 온다. 진도계획표 연결 코드(jindoToken)와 인증키는 읽지 않는다.
// 그림은 파일 이름으로 남겨 두고(files), 화면 쪽에서 줄여 넣는다. used: 표정에 쓰는 그림 먼저
export function fromOldConfig(c) {
  if (!c || typeof c !== 'object' || !Array.isArray(c.sets)) throw new Error('급식알리미 설정 파일이 아니에요.')
  const words = a => (Array.isArray(a) ? a.filter(x => typeof x === 'string' && x.trim()) : [])
  const ids = c.sets.map(s => String(s.id))
  const ref = id => (id && ids.includes(id) ? id : '')
  return {
    cfg: {
      tone: MEAL_LINES[c.tone] ? c.tone : 'friend', likes: words(c.likes), dislikes: words(c.dislikes),
      allergies: (Array.isArray(c.allergies) ? c.allergies : []).filter(n => n > 0 && n < ALLERGY.length),
      activeSet: ref(c.activeSet) || 'default', todoSet: ref(c.todoSet), rainSet: ref(c.rainSet),
      weather: c.weather !== false, moodByMenu: !!c.moodByMenu, offShow: !c.hideOffTime,
    },
    sets: c.sets.map(s => {
      const im = s.images || {}
      const files = [...new Set([im.base, im.happy, im.sad, ...words(s.library)].filter(Boolean))]
      const lines = {}
      for (const [k, v] of Object.entries(s.lines || {})) if (words(v).length) lines[k] = words(v)
      return { id: String(s.id), name: String(s.name || '캐릭터'), moods: { base: im.base || '', happy: im.happy || '', sad: im.sad || '' }, files, burst: words(s.burst), poke: words(s.poke), lines }
    }),
    school: c.schoolCode && c.officeCode ? { code: String(c.schoolCode), region: String(c.officeCode), name: String(c.schoolName || '') } : null,
    place: c.lat && c.lon ? { name: String(c.weatherName || '내 위치'), lat: +c.lat, lon: +c.lon } : null,
  }
}
