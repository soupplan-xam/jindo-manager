import assert from 'node:assert/strict'
import { addPaper, daysLeft, dueOf, leftText, loadPapers, remindMessage, savePapers, urgentCount } from '../src/papers.js'
import { defaultData } from '../src/storage.js'

const data = defaultData()
data.semStart = '2026-08-17'; data.semEnd = '2027-02-10'
Object.assign(data.homeroom, { school: '한빛고등학교', cls: '1학년 3반', teacher: '김선생' })
const skip = { ...data, homeroom: { ...data.homeroom, docSkipOff: true } }
const form = { start: '2026-11-05', end: '2026-11-05', name: '홍길동', reason: '질병', kind: '조퇴', docs: { 질병: true, 인정: false } } // 목요일

let { list, added } = addPaper([], form, null)
assert.equal(added.name, '홍길동')
assert.equal(dueOf(added, data), '2026-11-10')
assert.equal(dueOf(added, skip), '2026-11-12') // 토·일을 빼고 센다
assert.equal(dueOf({ ...added, end: '2026-11-06' }, { ...data, homeroom: { docDays: 1 } }), '2026-11-07')
assert.deepEqual([3, 0, -2].map(leftText), ['3일 남음', '오늘까지', '2일 지남'])
assert.equal(daysLeft('2027-01-02', '2026-12-31'), 2)

// 다시 보내도 늘지 않고 체크도 남는다. 같은 이름 다른 학생, 다른 날은 따로
list = list.map(p => ({ ...p, done: '2026-11-06' }))
const again = addPaper(list, form, { id: 'a', name: '홍길동' })
assert.deepEqual([again.list.length, again.added, again.list[0].cid, again.list[0].done], [1, null, 'a', '2026-11-06'])
assert.equal(addPaper(again.list, form, { id: 'b', name: '홍길동' }).list.length, 2)
assert.equal(addPaper(again.list, { ...form, start: '2026-11-09', end: '2026-11-09' }, { id: 'a', name: '홍길동' }).list.length, 2)

assert.equal(urgentCount([added], data, '2026-11-08'), 0)
assert.equal(urgentCount([added], data, '2026-11-09'), 1)
assert.equal(urgentCount([{ ...added, done: '2026-11-09' }], data, '2026-11-20'), 0)

const m = remindMessage(data.homeroom, added, '2026-11-10', '2026-11-09')
assert.ok(m.includes('11월 5일자 홍길동 학생 질병 조퇴 증빙 서류가') && m.includes('투약봉지') && m.includes('11월 10일까지 제출'))
assert.ok(remindMessage(data.homeroom, added, '2026-11-10', '2026-11-11').includes('제출 기한(11월 10일)이 지났습니다'))

const mem = {}
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v) }, removeItem: k => { delete mem[k] } }
globalThis.window = new EventTarget()
savePapers(list)
assert.deepEqual(loadPapers(), list)
assert.deepEqual(Object.keys(mem), ['jindo.papers.v1'])
savePapers([])
assert.deepEqual(Object.keys(mem), [])
console.log('PASS: papers due dates, no duplicates, reminder text, phone-only storage')
