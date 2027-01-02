import assert from 'node:assert/strict'
import { startTerm, openArchive, restoreArchive, removeArchive, termOf, termLabel, nextTerm, termGuessed } from '../src/years.js'
import { coerceData } from '../src/storage.js'
import { compute } from '../src/logic.js'
import { syncJSON } from '../src/sync.js'
import { guessSemester, schoolYearRange } from '../src/schools.js'
import { seedState } from './ui-seed.mjs'

const old = coerceData({ ...seedState(), memoPad: '메모', mealCfg: { sets: [] } })
old.todos['2027-01-04'] = [{ id: 'n', text: '업무 분장 희망서', done: false }]
old.overtime.logs['2027-01-04'] = { start: '09:00', end: '12:00' }
old.overtime.workDays = { '2026-12': 20, '2027-01': 3 }
const before = JSON.stringify(old)

assert.equal(termLabel(termOf(old, '2027-01-04')), '2026학년도 2학기')
assert.deepEqual(nextTerm(termOf(old, '2027-01-04')), { year: 2027, sem: 1 })
assert.deepEqual(nextTerm({ year: 2026, sem: 1 }), { year: 2026, sem: 2 })
assert.equal(termLabel(termOf({ semStart: '2026-03-02', semEnd: '2027-01-08' }, '2027-01-09')), '2026학년도')

// 겨울방학에 미리 새 학년으로
const y = startTerm(old, { year: 2027, sem: 1 }, '2027-01-04')
assert.equal(JSON.stringify(old), before) // 원본은 건드리지 않는다
assert.equal(y.semStart, '2027-03-02'); assert.ok(termGuessed(y)); assert.ok(!termGuessed({ ...y, semEnd: '2027-07-20' }))
assert.deepEqual([y.classes, y.pattern, y.fixed, y.secContents, y.perfs, y.cancels, y.notes], [[], {}, {}, {}, [], {}, {}])
assert.deepEqual(Object.keys(y.todos), ['2027-01-04'])
assert.deepEqual(Object.keys(y.overtime.logs), ['2027-01-04'])
assert.deepEqual(y.overtime.workDays, { '2027-01': 3 })
assert.equal(y.overtime.cfg.step, 8) // 호봉은 그대로
assert.deepEqual(y.trips, [])
assert.deepEqual([y.clips.length, y.memoPad, y.repeats.length], [2, '메모', 1])
assert.deepEqual([y.homeroom.cls, y.homeroom.teacher], ['', '김선생'])
assert.equal(Object.keys(compute(y, '2027-01-04').sessions).length, 0)

// 지난 기록은 그대로 열리고 차시 계산도 같다
const past = openArchive(y, y.archives[0].id)
assert.deepEqual(compute(past, '2027-01-04'), compute(old, '2027-01-04'))
for (const k of ['todos', 'overtime', 'trips', 'perfs', 'homeroom', 'events', 'secContents']) assert.deepEqual(past[k], old[k], k)
assert.equal(past.memoPad, '메모')
// 한 학기를 꽉 채워 써도 작게 들어간다(기기 연동 문서는 90만 글자까지)
const big = structuredClone(old)
for (let i = 0; i < 150; i++) { const iso = new Date(Date.UTC(2026, 7, 17 + i)).toISOString().slice(0, 10); big.todos[iso] = [1, 2, 3].map(n => ({ id: i * 10 + n, text: n + '번째 할 일 ' + iso + ' 까지 내기', done: i % 2 > 0 })); big.notes[iso + '|' + (1 + i % 7)] = (i % 30) + '번 결시, 다음 시간에 확인'; big.overtime.logs[iso] = { end: '1' + (i % 10) + ':30' } }
const bigZ = startTerm(big, { year: 2027, sem: 1 }, '2027-03-02').archives[0].z.length
assert.ok(bigZ < 30000 && bigZ < JSON.stringify(big).length / 3, '보관 크기 ' + bigZ)
// 저장·기기 연동을 거쳐도 남는다
const trip = coerceData(JSON.parse(syncJSON(y)))
assert.deepEqual(trip.archives, y.archives)
// 모음·메모장은 해마다 나뉘지 않으므로 보관본에 들어가지 않는다
assert.equal(openArchive({ ...y, clips: [], memoPad: '' }, '1').clips.length, 0)

// 되돌리면 지금 것이 대신 보관된다
const mine = { ...y, classes: ['3-1'] }
const back = restoreArchive(mine, '1', '2027-01-05')
assert.deepEqual(back.classes, old.classes)
assert.equal(back.archives.length, 1)
assert.deepEqual(openArchive(back, back.archives[0].id).classes, ['3-1'])
assert.equal(removeArchive(back, back.archives[0].id).archives.length, 0)
// 빈 기록은 보관하지 않는다
assert.equal(startTerm({ ...y, todos: {}, events: [], overtime: { ...y.overtime, logs: {} } }, { year: 2028, sem: 1 }, '2028-03-02').archives.length, 1)

// 같은 학년도 2학기: 반·시간표·일정·할 일은 이어 쓰고 차시만 새로
const first = coerceData({ ...seedState(), semStart: '2026-03-02', semEnd: '2026-07-17', events: [
  { id: 1, start: '2026-08-18', end: '2026-08-18', name: '2학기 개학식', type: '행사' }, { id: 2, start: '2026-12-31', end: '2026-12-31', name: '겨울방학식', type: '행사' }, { id: 3, start: '2027-02-09', end: '2027-02-09', name: '종업식', type: '행사' }] })
const t = startTerm(first, { year: 2026, sem: 2 }, '2026-07-20')
assert.deepEqual([t.semStart, t.semEnd], ['2026-08-18', '2027-02-09'])
assert.deepEqual([t.pattern, t.todos, t.overtime, t.homeroom], [first.pattern, first.todos, first.overtime, first.homeroom])
assert.deepEqual([t.secContents, t.perfs], [{}, []])
assert.equal(t.archives[0].sem, 1)

// 방학 기간이 날마다 들어와도 학기 끝은 방학식
const ev = (date, name) => ({ date, name })
assert.equal(guessSemester([ev('2027-03-02', '개학식'), ev('2027-07-16', '여름방학식'), ev('2027-07-19', '여름방학'), ev('2027-07-30', '여름방학')], '2027-03-02').end, '2027-07-16')
assert.equal(schoolYearRange('2027-03-02').to, '2028-02-29')
console.log('PASS: school-year archives (start, view, restore, carry-over, sync round trip), semester guess')
