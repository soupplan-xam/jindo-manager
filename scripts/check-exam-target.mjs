import assert from 'node:assert/strict'
import { compute, progressFor, pickTargetExam, examDdayText } from '../src/logic.js'
import { defaultData, coerceData } from '../src/storage.js'
const d = defaultData()
Object.assign(d, { semStart: '2026-10-01', semEnd: '2026-11-30', classes: ['A','B'], pattern: {'1-1':'A','2-1':'A','3-1':'B','4-1':'B','5-1':'A'}, events: [
  {id:1, type:'고사', name:'1차', start:'2026-10-12', end:'2026-10-15'},
  {id:2, type:'고사', name:'2차', start:'2026-11-09', end:'2026-11-12'}
]})
d.cfg.examReset = true; d.cfg.examId = 1
const at = '2026-10-16'
let c=compute(d, at)
assert.equal(c.exam.id,2)
assert.equal(c.sessions['2026-10-16|1'].num,1)
assert.equal(c.sessions['2026-10-21|1'].num,1)
assert.deepEqual(progressFor(d,c,'B','2026-10-16'),{current:0,total:6,remaining:6})
assert.deepEqual(progressFor(d,c,'A','2026-10-20'),{current:3,total:10,remaining:7})
assert.equal(progressFor(d,c,'A','2026-11-30').remaining,0)
d.cfg.targetExamId='1'; c=compute(d, at)
assert.equal(c.exam.id,1)
assert.equal(c.sessions['2026-10-16|1'].num,1)
d.cfg.targetExamId='2'; d.cancels['2026-10-19|1']={kind:'perf'}; c=compute(d, at)
assert.deepEqual(progressFor(d,c,'A','2026-10-20'),{current:2,total:9,remaining:7})
d.cfg.targetExamId='semester'; assert.equal(pickTargetExam(d),null)
d.cfg.targetExamId='deleted'; assert.equal(pickTargetExam(d, at).id,2)
d.cfg.examReset=false; delete d.cfg.targetExamId
assert.equal(pickTargetExam(d, '2026-10-01').id,1)
assert.equal(pickTargetExam(d, '2026-10-15').id,1) // 보는 동안은 그 고사
assert.equal(pickTargetExam(d, at).id,2) // 지난 고사는 목표가 아니다
assert.equal(pickTargetExam(d, '2026-11-13'),null)
const legacy=coerceData({...d,cfg:{examReset:true,examId:1},contents:{수학:{1:'기존 내용'}}})
assert.equal(legacy.cfg.targetExamId,null)
assert.equal(legacy.secContents.start.수학[1],'기존 내용')
assert.equal(compute(legacy, at).exam.id,2)
// 초기화 고사가 아직 안 왔으면 학기 처음부터 센 진도가 보인다(0이 아니라)
const w = { ...d, cancels: {}, cfg: { ...d.cfg, examReset: true, examId: 1, targetExamId: null } }
assert.deepEqual(progressFor(w, compute(w, '2026-10-06'), 'A', '2026-10-06'), { current: 3, total: 4, remaining: 1 })
// 학기 말까지 세도 아직 안 온 고사로 나누지 않는다
w.cfg.targetExamId = 'semester'
assert.ok(progressFor(w, compute(w, '2026-10-06'), 'A', '2026-10-06').current === 3)
assert.equal(examDdayText(d.events[0], '2026-10-10'), 'D-2')
assert.equal(examDdayText(d.events[0], '2026-10-13'), '시험 중')
assert.equal(examDdayText(d.events[0], '2026-10-20'), 'D+8')
console.log('PASS: independent reset/target, first-class boundary, remaining counts, cancellations, fallback, legacy data')
