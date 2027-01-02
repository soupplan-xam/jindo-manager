// 학년도별 보관 — 학기가 끝나면 그동안의 기록을 통째로 data.archives 에 넣어 두고 새 학기를 시작한다.
// 보관한 것은 줄여서(압축) 글자로 둔다. 기기 연동 문서 하나에 몇 해치가 같이 들어가야 하기 때문이다.
// data.archives = [{ id, year, sem, from, to, savedAt, z }] — z 는 아래 YEARLY 칸들을 압축한 것
// 담임 연락처·서류·비밀번호는 data 밖(폰)에 있으므로 여기 들어오지 않는다.
import { deflateSync, inflateSync, strToU8, strFromU8 } from 'fflate'
import { guessSemester } from './schools.js'
import { coerceData, defaultData } from './storage.js'

// 학기마다·해마다 새로 쌓이는 것. 여기 없는 것(모음·메모장·급식 캐릭터·우리 학교·화면 설정)은 계속 이어 쓴다.
const YEARLY = ['semStart', 'semEnd', 'semGuess', 'classes', 'pattern', 'colors', 'subjectColors', 'subjects', 'clsSubject', 'contents', 'secContents', 'events',
  'cancels', 'extras', 'extraKind', 'makeups', 'fixed', 'notes', 'memos', 'todos', 'dayColors', 'ddays', 'repeats', 'perf', 'perfs', 'bellSets', 'bellByDate', 'trips', 'travelCfg', 'overtime', 'homeroom']
const YEARLY_CFG = ['examReset', 'examId', 'targetExamId', 'bells']
const pickKeys = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]))

export const schoolYearOf = iso => Number(iso.slice(0, 4)) - (Number(iso.slice(5, 7)) < 3 ? 1 : 0)
// 지금 기록의 학년도·학기. 3월에 시작해 겨울까지 한 번에 잡아 둔 사람은 학기 없이 학년도로(sem 0)
export function termOf(data, today) {
  const s = data.semStart || today
  const year = schoolYearOf(s), m = Number(s.slice(5, 7))
  const first = m >= 3 && m <= 7
  return { year, sem: !first ? 2 : data.semEnd && data.semEnd >= year + '-10-01' ? 0 : 1 }
}
export const termLabel = t => t.year + '학년도' + (t.sem ? ' ' + t.sem + '학기' : '')
// 다음에 시작할 학기 — 1학기 다음은 같은 해 2학기, 그 밖에는 새 학년
export const nextTerm = t => (t.sem === 1 ? { year: t.year, sem: 2 } : { year: t.year + 1, sem: 1 })
export const termGuessed = data => !!data.semGuess && data.semGuess === data.semStart + '|' + data.semEnd

const pack = o => { let s = ''; for (const b of deflateSync(strToU8(JSON.stringify(o)), { level: 9 })) s += String.fromCharCode(b); return btoa(s) }
const unpack = z => JSON.parse(strFromU8(inflateSync(Uint8Array.from(atob(z), c => c.charCodeAt(0)))))

const filled = v => (Array.isArray(v) ? v.length : Object.keys(v || {}).length) > 0
const hasRecord = d => ['classes', 'events', 'pattern', 'secContents', 'perfs', 'notes', 'todos', 'dayColors', 'ddays', 'trips'].some(k => filled(d[k])) || filled(d.overtime.logs) || filled(d.overtime.plans)
function archived(data, today) {
  const list = data.archives || []
  if (!hasRecord(data)) return list
  const ids = list.map(a => Number(a.id) || 0)
  return [...list, {
    id: String(Math.max(0, ...ids) + 1), ...termOf(data, today), from: data.semStart, to: data.semEnd, savedAt: today,
    z: pack({ ...pickKeys(data, YEARLY), cfg: pickKeys(data.cfg, YEARLY_CFG) }),
  }]
}

// 보관한 기록을 지금 화면에서 볼 수 있는 모양으로. 깨져 있으면 오류를 던진다
export function openArchive(data, id) {
  const a = (data.archives || []).find(x => x.id === id)
  if (!a) throw new Error('보관한 기록을 찾지 못했습니다.')
  const base = defaultData()
  const { cfg, ...old } = unpack(a.z)
  const now = { ...data }
  for (const k of YEARLY) delete now[k]
  return coerceData({ ...now, ...pickKeys(base, YEARLY), ...old, cfg: { ...data.cfg, ...pickKeys(base.cfg, YEARLY_CFG), ...cfg } })
}
// 보관한 기록으로 되돌리기 — 지금 것을 대신 보관하므로 아무것도 사라지지 않는다
export function restoreArchive(data, id, today) {
  const back = openArchive(data, id)
  return { ...back, archives: archived(data, today).filter(a => a.id !== id) }
}
export const removeArchive = (data, id) => ({ ...data, archives: (data.archives || []).filter(a => a.id !== id) })

const fromDate = (o, cut) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => k.slice(0, 10) >= cut))

// 지금까지의 기록을 보관하고 새 학기·새 학년을 시작한다. to = { year, sem }
// - 같은 학년도의 2학기: 반·시간표·학사일정·할 일·초근·여비는 이어 쓰고, 차시와 수행평가만 새로 센다
// - 새 학년: 모두 비운다. 다만 이번 달부터의 할 일·일정·초근·여비는 새 쪽에도 남긴다(겨울방학에 미리 바꿔도 이어 쓰도록)
export function startTerm(data, to, today) {
  const archives = archived(data, today)
  const base = defaultData()
  const sameYear = to.year === termOf(data, today).year
  const day = to.year + (to.sem === 2 ? '-08-17' : '-03-02')
  // 학사일정에 개학식이 있으면 그것으로, 없으면 통상적인 날짜로 어림잡는다(다음 화면에서 고친다)
  const evs = sameYear ? data.events.map(e => ({ date: e.start, name: e.name })) : []
  const g = guessSemester(evs.some(e => e.date >= to.year + '-08-01' && /개학|시업/.test(e.name)) ? evs : [], day, to.sem)
  const cfg = { ...data.cfg, examId: data.cfg.examId === 'all' ? 'all' : null, targetExamId: data.cfg.targetExamId === 'semester' ? 'semester' : null }
  const next = {
    ...data, archives, cfg, setupDone: true,
    semStart: g.start, semEnd: g.end, semGuess: g.start + '|' + g.end,
    contents: {}, secContents: {}, memos: {}, perf: {}, perfs: [],
  }
  const cutCells = cut => { for (const k of ['cancels', 'extras', 'extraKind', 'makeups', 'notes']) next[k] = fromDate(data[k], cut) }
  if (sameYear) { cutCells(g.start); return next }

  const march = to.year + '-03-01', month = today.slice(0, 7) + '-01'
  const cut = month < march ? month : march
  cutCells(march)
  for (const k of ['classes', 'pattern', 'colors', 'clsSubject', 'fixed']) next[k] = base[k]
  for (const k of ['todos', 'dayColors', 'bellByDate']) next[k] = fromDate(data[k], cut)
  next.events = data.events.filter(e => (e.end || e.start) >= cut)
  next.ddays = data.ddays.filter(x => x.date >= cut)
  next.trips = data.trips.filter(t => (t.endDate || t.date) >= cut)
  next.repeats = data.repeats.filter(r => !r.end || r.end >= cut).map(r => ({ ...r, done: fromDate(r.done, cut), skip: fromDate(r.skip, cut) }))
  next.overtime = {
    ...data.overtime, logs: fromDate(data.overtime.logs, cut), plans: data.overtime.plans.filter(p => !p.end || p.end >= cut),
    workDays: Object.fromEntries(Object.entries(data.overtime.workDays).filter(([k]) => k >= cut.slice(0, 7))),
  }
  next.homeroom = { ...data.homeroom, cls: '' } // 작년 반 이름으로 안내가 나가지 않게
  return next
}
