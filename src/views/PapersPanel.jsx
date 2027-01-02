import React, { useState } from 'react'
import { GREEN, INK, SUB, FAINT, LINE, LINE_SOFT, WARN, RED, SECTION_TITLE, toISO } from '../logic.js'
import { dateText } from '../homeroom.js'
import { findByName, isIOS, isPhone, onPhone, smsHref } from '../contacts.js'
import { schoolYearOf } from '../years.js'
import { daysLeft, docDays, dueOf, leftText, remindMessage } from '../papers.js'

const link = { border: 'none', background: 'none', padding: 0, cursor: 'pointer', fontSize: 13, color: SUB }

// 담임 › 서류 — 출결 안내를 보낸 학생이 증빙 서류를 냈는지. 기한이 가까운 학생이 위로 온다.
export default function PapersPanel({ data, setData, papers, setPapers, contacts, setSnack }) {
  const hr = data.homeroom
  const today = toISO(new Date())
  const [who, setWho] = useState('parent')
  const [showDone, setShowDone] = useState(false)
  const setHr = p => setData(d => ({ ...d, homeroom: { ...d.homeroom, ...p } }))
  const note = text => setSnack({ text, kind: 'none', ms: 6000 })

  if (!onPhone()) {
    return (
      <section aria-label="출결 서류" style={{ width: '100%', maxWidth: 1080, margin: '0 auto' }}>
        <div style={SECTION_TITLE}>출결 서류</div>
        <div style={{ fontSize: 14, color: SUB, lineHeight: 1.7, marginTop: 8 }}>학생 이름과 결석 사유가 남는 화면이라 폰에서만 씁니다. 폰에서 [담임] → [서류]를 열어 주세요.</div>
      </section>
    )
  }

  const rows = papers.map(p => { const due = dueOf(p, data); return { ...p, due, left: daysLeft(due, today) } })
  const wait = rows.filter(p => !p.done).sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name, 'ko'))
  const done = rows.filter(p => p.done).sort((a, b) => schoolYearOf(b.start) - schoolYearOf(a.start) || b.done.localeCompare(a.done) || b.start.localeCompare(a.start))
  const manyYears = new Set(done.map(p => schoolYearOf(p.start))).size > 1 || done.some(p => schoolYearOf(p.start) !== schoolYearOf(today))

  const check = (p, on) => {
    if (!setPapers(l => l.map(x => (x.id === p.id ? { ...x, done: on ? today : '' } : x)))) return
    if (on) setSnack({ text: p.name + ' 학생 서류를 받았습니다.', kind: 'fn', undo: () => setPapers(l => l.map(x => (x.id === p.id ? { ...x, done: '' } : x))) })
  }
  const remove = p => {
    const old = papers.find(x => x.id === p.id)
    if (setPapers(l => l.filter(x => x.id !== p.id))) setSnack({ text: p.name + ' 학생을 서류 목록에서 뺐습니다.', kind: 'fn', undo: () => setPapers(l => (l.some(x => x.id === old.id) ? l : [...l, old])) })
  }
  const clearDone = () => {
    const old = papers.filter(x => x.done)
    if (setPapers(l => l.filter(x => !x.done))) setSnack({ text: '받은 서류 기록 ' + old.length + '건을 지웠습니다.', kind: 'fn', undo: () => setPapers(l => [...l, ...old.filter(o => !l.some(x => x.id === o.id))]) })
  }
  const remind = p => {
    const same = findByName(contacts, p.name)
    const c = contacts.find(x => x.id === p.cid) || (same.length === 1 ? same[0] : null)
    if (!c) return note(same.length > 1 ? p.name + ' 학생이 연락처에 ' + same.length + '명이라 누구인지 알 수 없습니다. [출결 메시지]에서 보내 주세요.' : p.name + ' 학생이 연락처에 없습니다.')
    const phone = (who === 'student' ? [c.phone] : [c.p1, c.p2]).find(isPhone)
    if (!phone) return note(p.name + ' 학생은 ' + (who === 'student' ? '학생' : '학부모') + ' 번호가 없거나 자릿수가 맞지 않습니다.')
    window.location.href = smsHref(phone, remindMessage(hr, p, p.due, today), isIOS())
  }

  const what = p => dateText(p.start, p.end) + ' ' + p.reason + ' ' + p.kind
  const box = (p, on) => (
    <button type="button" role="checkbox" aria-checked={on} aria-label={p.name + ' ' + what(p) + ' 서류 받음'} onClick={() => check(p, !on)}
      style={{ width: 44, height: 52, border: 'none', background: 'none', padding: 0, flex: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
      <span style={{ width: 24, height: 24, borderRadius: 7, boxSizing: 'border-box', border: '2px solid ' + (on ? GREEN : '#B0B8C1'), background: on ? GREEN : '#FFFFFF', color: '#FFFFFF', fontSize: 14, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{on ? '✓' : ''}</span>
    </button>
  )
  const del = p => <button type="button" onClick={() => remove(p)} aria-label={p.name + ' ' + what(p) + ' 목록에서 빼기'} style={{ border: 'none', background: 'none', color: FAINT, cursor: 'pointer', fontSize: 17, width: 34, height: 44, padding: 0, flex: 'none' }}>×</button>

  return (
    <section aria-label="출결 서류" style={{ width: '100%', maxWidth: 640, margin: '0 auto' }}>
      {wait.length > 0 && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <div style={{ ...SECTION_TITLE, flex: 1 }}>아직 안 낸 서류 {wait.length}건</div>
            <div role="radiogroup" aria-label="다시 보낼 사람" style={{ display: 'flex', gap: 6 }}>
              {[['parent', '학부모'], ['student', '학생']].map(([k, n]) => (
                <button key={k} type="button" role="radio" aria-checked={who === k} onClick={() => setWho(k)}
                  style={{ border: '1px solid ' + (who === k ? GREEN : LINE), borderRadius: 999, padding: '6px 13px', cursor: 'pointer', background: who === k ? 'var(--accent-soft)' : '#FFFFFF', color: who === k ? GREEN : SUB, fontSize: 13, fontWeight: who === k ? 700 : 500 }}>{n}</button>
              ))}
            </div>
          </div>
          <div style={{ fontSize: 12.5, color: FAINT, lineHeight: 1.6, margin: '6px 0' }}>받으면 네모를 누르세요. 이름을 누르면 고른 사람에게 다시 안내하는 문자 앱이 열립니다.</div>
          {wait.map(p => (
            <div key={p.id} style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid ' + LINE_SOFT }}>
              {box(p, false)}
              <button type="button" onClick={() => remind(p)} aria-label={p.name + ' ' + (who === 'student' ? '학생' : '학부모') + '에게 다시 안내'} style={{ flex: 1, minWidth: 0, border: 'none', background: 'none', textAlign: 'left', padding: '10px 0', cursor: 'pointer' }}>
                <span style={{ display: 'block', fontSize: 15.5, fontWeight: 700, color: INK, overflowWrap: 'anywhere' }}>{p.name}</span>
                <span style={{ display: 'block', marginTop: 2, fontSize: 12.5, color: SUB }}>{what(p)}</span>
              </button>
              <span style={{ textAlign: 'right', flex: 'none', paddingLeft: 8 }}>
                <span style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: p.left < 0 ? RED : p.left <= 1 ? WARN : SUB }}>{leftText(p.left)}</span>
                <span style={{ display: 'block', marginTop: 2, fontSize: 12, color: FAINT }}>{dateText(p.due)}까지</span>
              </span>
              {del(p)}
            </div>
          ))}
        </>
      )}
      {!wait.length && (
        <div style={{ border: '1px dashed ' + LINE, borderRadius: 12, padding: '26px 16px', textAlign: 'center', fontSize: 13.5, color: SUB, lineHeight: 1.7 }}>
          기다리는 서류가 없습니다.<br />[출결 메시지]에서 서류 안내를 켜고 문자를 보내면 여기에 올라옵니다.
        </div>
      )}

      {done.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <button type="button" aria-expanded={showDone} onClick={() => setShowDone(o => !o)} style={{ ...link, fontWeight: 700, padding: '6px 0' }}>{showDone ? '▾' : '▸'} 받은 서류 {done.length}건</button>
          {showDone && done.map((p, i) => (
            <React.Fragment key={p.id}>
            {manyYears && (!i || schoolYearOf(done[i - 1].start) !== schoolYearOf(p.start)) && <div style={{ fontSize: 12.5, fontWeight: 700, color: INK, padding: '10px 0 2px' }}>{schoolYearOf(p.start)}학년도</div>}
            <div style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid ' + LINE_SOFT }}>
              {box(p, true)}
              <span style={{ flex: 1, minWidth: 0, fontSize: 14, color: SUB }}><b style={{ fontWeight: 600 }}>{p.name}</b> {what(p)}</span>
              <span style={{ fontSize: 12, color: FAINT, flex: 'none' }}>{dateText(p.done)} 받음</span>
              {del(p)}
            </div>
            </React.Fragment>
          ))}
          {showDone && <button type="button" onClick={clearDone} style={{ ...link, color: WARN, padding: '10px 0' }}>받은 서류 기록 모두 지우기</button>}
        </div>
      )}

      <div style={{ marginTop: 20, fontSize: 13, color: SUB, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 14px' }}>
        <label>기한: 출결 마지막 날부터{' '}
          <select value={docDays(hr)} onChange={e => setHr({ docDays: Number(e.target.value) })} style={{ border: '1px solid ' + LINE, borderRadius: 7, background: '#FFFFFF', fontSize: 16, padding: '4px 6px' }}>
            {[...new Set([1, 2, 3, 4, 5, 7, 10, 14, docDays(hr)])].sort((a, b) => a - b).map(n => <option key={n} value={n}>{n}일</option>)}
          </select>
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer' }}>
          <input type="checkbox" checked={!!hr.docSkipOff} onChange={e => setHr({ docSkipOff: e.target.checked })} style={{ accentColor: GREEN, margin: 0 }} />주말·공휴일·휴업일 빼고 세기
        </label>
      </div>
      <div style={{ marginTop: 10, fontSize: 12, color: FAINT, lineHeight: 1.6 }}>이 목록은 이 폰의 브라우저에만 저장됩니다. 기기 연동이나 전체 데이터 저장(.json) 파일에는 들어가지 않습니다.</div>
    </section>
  )
}
