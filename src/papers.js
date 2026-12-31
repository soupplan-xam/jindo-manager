// 담임 — 출결 서류 체크: 안내를 보낸 학생의 증빙 서류를 받았는지.
// 학생 이름과 결석 사유가 남으므로 폰 브라우저에만 따로 둔다. data 에 넣지 않는다(기기 연동·JSON 파일에 실린다).
import { addDays, fromISO, toISO } from './logic.js'
import { buildMessage, dateText } from './homeroom.js'
import { isOffDay } from './overtime.js'

const KEY = 'jindo.papers.v1'
const CHANGED = 'jindo-papers'
const str = v => (typeof v === 'string' ? v : '')

// { id, cid(연락처 id, 모르면 ''), name, start, end, reason, kind, docs: { 질병, 인정 }, done: 받은 날 | '' }
export function loadPapers() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || '[]')
    return (Array.isArray(d) ? d : []).filter(p => p && p.id && str(p.name) && /^\d{4}-\d\d-\d\d$/.test(p.start))
      .map(p => ({ id: p.id, cid: str(p.cid), name: p.name, start: p.start, end: str(p.end) || p.start, reason: str(p.reason), kind: str(p.kind), docs: { 질병: !!(p.docs && p.docs.질병), 인정: !!(p.docs && p.docs.인정) }, done: str(p.done) }))
  } catch { return [] }
}
// 저장 공간이 막혀 있으면 오류를 그대로 던진다
export function savePapers(list) {
  if (list.length) localStorage.setItem(KEY, JSON.stringify(list))
  else localStorage.removeItem(KEY)
  window.dispatchEvent(new Event(CHANGED))
}
export function watchPapers(cb) {
  const on = e => { if (e.type === CHANGED || e.key === KEY || e.key === null) cb(loadPapers()) }
  window.addEventListener(CHANGED, on)
  window.addEventListener('storage', on)
  return () => { window.removeEventListener(CHANGED, on); window.removeEventListener('storage', on) }
}

// 같은 학생의 같은 날 같은 출결은 한 줄만 둔다 — 문자를 다시 보내도 늘지 않고, 받았다고 체크한 것도 그대로 둔다
export const samePaper = (a, b) => a.start === b.start && a.end === b.end && a.kind === b.kind && a.name === b.name && (!a.cid || !b.cid || a.cid === b.cid)
export function addPaper(list, form, contact) {
  const p = {
    id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), cid: contact ? contact.id : '', name: (contact ? contact.name : form.name).trim(),
    start: form.start, end: form.end || form.start, reason: form.reason, kind: form.kind, docs: { ...form.docs }, done: '',
  }
  const old = list.find(x => samePaper(x, p))
  if (!old) return { list: [...list, p], added: p }
  return { list: list.map(x => (x === old ? { ...x, cid: x.cid || p.cid, reason: p.reason, docs: p.docs } : x)), added: null }
}

// 기한 — 출결 마지막 날 다음 날부터 n일째. skipOff 면 주말·공휴일·휴업일은 세지 않는다
export const docDays = hr => (hr.docDays >= 1 && hr.docDays <= 30 ? Math.floor(hr.docDays) : 5)
export function dueOf(paper, data) {
  const hr = data.homeroom || {}
  let d = fromISO(paper.end), left = docDays(hr)
  for (let i = 0; left > 0 && i < 200; i++) { d = addDays(d, 1); if (!hr.docSkipOff || !isOffDay(data, toISO(d))) left-- }
  return toISO(d)
}
export const daysLeft = (due, today) => Math.round((fromISO(due) - fromISO(today)) / 86400000)
export const leftText = n => (n < 0 ? -n + '일 지남' : n === 0 ? '오늘까지' : n + '일 남음')

// 기한이 오늘·내일이거나 지난 서류 수 — 화면 메뉴의 점
export const urgentCount = (list, data, today) => list.filter(p => !p.done && daysLeft(dueOf(p, data), today) <= 1).length

const REMIND = `안녕하세요~ {학교} {반} 담임교사 {담임}입니다.
{날짜}자 {이름} 학생 {사유} {출결} 증빙 서류가 아직 제출되지 않아 다시 안내드립니다.

{서류안내}

`
// 아직 안 낸 학생에게 다시 보낼 글
export function remindMessage(hr, paper, due, today) {
  const end = daysLeft(due, today) < 0 ? '제출 기한(' + dateText(due) + ')이 지났습니다. 빠른 시일 내에 제출해 주시기 바랍니다.' : dateText(due) + '까지 제출해 주시기 바랍니다.'
  return buildMessage({ ...hr, template: REMIND + end + '\n\n감사합니다.' }, paper)
}
