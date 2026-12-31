import React, { useMemo, useState } from 'react'
import { GREEN, INK, SUB, FAINT, LINE, LINE_SOFT, WARN, SECTION_TITLE } from '../logic.js'
import { FIELDS, blankContact, contactsToTSV, formatPhone, guessColumns, isPhone, mergeContacts, onPhone, parseTable, rowsToContacts, sortContacts } from '../contacts.js'

const field = { border: '1px solid ' + LINE, borderRadius: 8, background: '#FFFFFF', fontSize: 14, padding: '7px 9px', boxSizing: 'border-box', width: '100%', minWidth: 0 }
const mainBtn = { border: 'none', borderRadius: 8, background: GREEN, color: '#FFFFFF', padding: '8px 16px', fontSize: 13.5, fontWeight: 700, cursor: 'pointer' }
const subBtn = { border: '1px solid ' + LINE, borderRadius: 8, background: '#FFFFFF', color: SUB, padding: '8px 14px', fontSize: 13.5, cursor: 'pointer' }
const link = { border: 'none', background: 'none', padding: 0, cursor: 'pointer', fontSize: 12.5, color: WARN }

// 담임 › 연락처 — 학생·학부모 전화번호를 적어 둔다. 이 기기 브라우저에만 저장한다(contacts.js).
export default function ContactsPanel({ contacts, setContacts, setSnack, isMobile }) {
  const [q, setQ] = useState('')
  const [paste, setPaste] = useState(null) // 붙여 넣기 칸에 든 글 — null 이면 접힘
  const note = (text, ms = 4000) => setSnack({ text, kind: 'none', ms })

  const edit = (id, p) => setContacts(l => l.map(c => (c.id === id ? { ...c, ...p } : c)))
  const add = () => {
    const c = blankContact()
    setQ('')
    setContacts(l => [...l, c])
    setTimeout(() => document.getElementById('ct-no-' + c.id)?.focus(), 0)
  }
  const remove = c => {
    setContacts(l => l.filter(x => x.id !== c.id))
    setSnack({ text: (c.name || '빈 줄') + ' 연락처를 지웠습니다.', kind: 'fn', undo: () => setContacts(l => (l.some(x => x.id === c.id) ? l : sortContacts([...l, c]))) })
  }
  const clearAll = () => {
    const prev = contacts
    setContacts(() => [])
    setSnack({ text: '연락처 ' + prev.length + '명을 모두 지웠습니다.', kind: 'fn', undo: () => setContacts(l => [...prev, ...l]) })
  }
  const copyAll = async () => {
    try { await navigator.clipboard.writeText(contactsToTSV(contacts)); note('목록을 복사했습니다. 다른 기기의 [명렬표 붙여넣기]나 엑셀에 붙여 넣으세요.', 6000) } catch { note('자동 복사가 막혀 있습니다. 브라우저의 클립보드 권한을 확인해 주세요.', 6000) }
  }

  // 전화번호는 폰에만 둔다 — 컴퓨터에서는 새로 넣지 못하고, 이미 넣어 둔 것이 있으면 옮기고 지울 수 있게만 보여 준다
  const phone = onPhone()
  if (!phone && !contacts.length) {
    return (
      <section aria-label="연락처" style={{ width: '100%', maxWidth: 1080, margin: '0 auto' }}>
        <div style={SECTION_TITLE}>우리 반 연락처</div>
        <div style={{ fontSize: 14, color: SUB, lineHeight: 1.7, marginTop: 8 }}>
          전화번호는 폰에만 저장합니다. 폰에서 진도계획표를 열고 [담임] → [연락처]에 넣어 주세요.<br />
          엑셀 명렬표는 이름·전화번호 칸을 복사해 폰으로 보낸 뒤 [명렬표 붙여넣기]에 붙이면 한 번에 들어갑니다.
        </div>
      </section>
    )
  }

  const words = q.replace(/[\s-]/g, '')
  const shown = words ? contacts.filter(c => [c.no, c.name, c.phone, c.p1, c.p2].some(v => v.replace(/[\s-]/g, '').includes(words))) : contacts

  const input = (c, k, label, extra = {}) => {
    const tel = k === 'phone' || k === 'p1' || k === 'p2'
    const odd = tel && c[k].trim() && !isPhone(c[k])
    return (
      <input
        id={k === 'no' ? 'ct-no-' + c.id : undefined}
        aria-label={(c.name || '새 학생') + ' ' + label}
        title={odd ? '전화번호 자릿수를 확인해 주세요' : undefined}
        value={c[k]}
        onChange={e => edit(c.id, { [k]: e.target.value })}
        onBlur={tel ? e => { const v = formatPhone(e.target.value); if (v !== c[k]) edit(c.id, { [k]: v }) } : undefined}
        inputMode={tel ? 'tel' : k === 'no' ? 'numeric' : undefined}
        placeholder={label}
        autoComplete="off"
        style={{ ...field, ...(isMobile ? { fontSize: 16 } : {}), ...(odd ? { color: WARN } : {}), ...extra }}
      />
    )
  }
  const del = c => <button type="button" onClick={() => remove(c)} aria-label={(c.name || '빈 줄') + ' 지우기'} title="지우기" style={{ border: 'none', background: 'none', color: FAINT, cursor: 'pointer', fontSize: 17, width: 32, height: 32, padding: 0, flex: 'none' }}>×</button>
  const pair = (rel, tel) => <div style={{ display: 'grid', gridTemplateColumns: '76px minmax(0, 1fr)', gap: 5 }}>{rel}{tel}</div>
  const cols = '56px minmax(80px, 0.8fr) minmax(125px, 1fr) minmax(210px, 1.5fr) minmax(210px, 1.5fr) 32px'

  return (
    <section aria-label="연락처" style={{ width: '100%', maxWidth: 1080, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div style={SECTION_TITLE}>우리 반 연락처</div>
        <span style={{ fontSize: 12.5, color: FAINT }}>{contacts.length}명</span>
        <div style={{ flex: 1 }} />
        {contacts.length > 5 && <input aria-label="연락처 찾기" value={q} onChange={e => setQ(e.target.value)} placeholder="이름·번호 찾기" style={{ ...field, width: 140 }} />}
        {phone && <button type="button" onClick={() => setPaste(p => (p == null ? '' : null))} aria-expanded={paste != null} style={subBtn}>명렬표 붙여넣기</button>}
        {phone && <button type="button" onClick={add} style={mainBtn}>+ 학생 추가</button>}
      </div>
      <div style={{ fontSize: 12.5, color: FAINT, lineHeight: 1.6, margin: '6px 0 12px' }}>
        {phone
          ? '적는 대로 이 폰의 브라우저에만 저장됩니다. 기기 연동이나 전체 데이터 저장(.json) 파일에는 들어가지 않습니다.'
          : '전화번호는 폰에만 두는 것이 원칙입니다. 이 컴퓨터에 남아 있는 연락처는 [목록 복사]로 폰에 옮긴 뒤 [모두 지우기]로 지워 주세요.'}
      </div>

      {paste != null && <PasteBox text={paste} setText={setPaste} isMobile={isMobile} onDone={incoming => {
        const r = mergeContacts(contacts, incoming)
        setContacts(() => r.list)
        setPaste(null)
        const prev = contacts
        setSnack({ text: [r.added && r.added + '명을 넣었습니다', r.updated && r.updated + '명을 고쳤습니다'].filter(Boolean).join(', ') + '.', kind: 'fn', undo: () => setContacts(() => prev) })
      }} />}

      {contacts.length === 0 && paste == null && (
        <div style={{ border: '1px dashed ' + LINE, borderRadius: 12, padding: '28px 16px', textAlign: 'center', fontSize: 13.5, color: SUB, lineHeight: 1.7 }}>
          아직 연락처가 없습니다.<br />엑셀 명렬표를 복사해 [명렬표 붙여넣기]로 한 번에 넣거나, [학생 추가]로 한 명씩 적으세요.
        </div>
      )}

      {shown.length > 0 && !isMobile && (
        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: 780 }}>
            <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: cols, gap: 8, fontSize: 12, fontWeight: 700, color: SUB, padding: '4px 0 6px', borderBottom: '1px solid ' + LINE }}>
              <span>번호</span><span>이름</span><span>학생</span><span>학부모1</span><span>학부모2</span><span />
            </div>
            {shown.map(c => (
              <div key={c.id} style={{ display: 'grid', gridTemplateColumns: cols, gap: 8, alignItems: 'center', padding: '5px 0', borderBottom: '1px solid ' + LINE_SOFT }}>
                {input(c, 'no', '번호')}
                {input(c, 'name', '이름')}
                {input(c, 'phone', '학생 전화')}
                {pair(input(c, 'rel1', '관계'), input(c, 'p1', '학부모1 전화'))}
                {pair(input(c, 'rel2', '관계'), input(c, 'p2', '학부모2 전화'))}
                {del(c)}
              </div>
            ))}
          </div>
        </div>
      )}
      {shown.length > 0 && isMobile && shown.map(c => (
        <div key={c.id} style={{ border: '1px solid ' + LINE, borderRadius: 12, background: '#FFFFFF', padding: 10, marginBottom: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '64px minmax(0, 1fr) 32px', gap: 6, alignItems: 'center' }}>
            {input(c, 'no', '번호')}{input(c, 'name', '이름')}{del(c)}
          </div>
          {input(c, 'phone', '학생 전화')}
          {pair(input(c, 'rel1', '관계'), input(c, 'p1', '학부모1 전화'))}
          {pair(input(c, 'rel2', '관계'), input(c, 'p2', '학부모2 전화'))}
        </div>
      ))}
      {words && !shown.length && <div style={{ fontSize: 13, color: SUB, padding: '14px 0' }}>찾는 학생이 없습니다.</div>}

      {contacts.length > 0 && (
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginTop: 14, flexWrap: 'wrap' }}>
          <button type="button" onClick={copyAll} style={{ ...link, color: GREEN }}>목록 복사 (다른 기기로 옮기기)</button>
          <button type="button" onClick={clearAll} style={link}>모두 지우기</button>
        </div>
      )}
    </section>
  )
}

// 엑셀에서 복사한 명렬표 — 어느 칸이 무엇인지 짐작해 보여 주고, 틀리면 고른 뒤 넣는다
function PasteBox({ text, setText, isMobile, onDone }) {
  const rows = useMemo(() => parseTable(text), [text])
  const guess = useMemo(() => guessColumns(rows), [rows])
  const [fix, setFix] = useState(null) // { text, map } 손으로 고른 칸 — 글이 바뀌면 버린다
  const map = fix && fix.text === text ? fix.map : guess.map
  const pick = (i, k) => setFix({ text, map: map.map((v, j) => (j === i ? k : v === k ? '' : v)) })
  const list = rowsToContacts(rows, { ...guess, map, rels: map === guess.map ? guess.rels : relsAfterFix(guess, map) })
  const body = rows.slice(guess.start, guess.start + 4)
  const td = { border: '1px solid ' + LINE_SOFT, padding: '5px 8px', fontSize: 12.5, whiteSpace: 'nowrap', color: INK }
  return (
    <div style={{ border: '1px solid ' + LINE, borderRadius: 12, background: '#FFFFFF', padding: '12px 14px', marginBottom: 14 }}>
      <label style={{ fontSize: 13, color: SUB, lineHeight: 1.6 }}>
        엑셀에서 이름과 전화번호 칸을 제목 줄까지 골라 복사한 뒤 붙여 넣으세요. 순서는 상관없습니다.
        <textarea autoFocus value={text} onChange={e => setText(e.target.value)} rows={5} placeholder={'번호\t이름\t학생\t어머니\t아버지'}
          style={{ ...field, display: 'block', marginTop: 6, fontSize: isMobile ? 16 : 13, lineHeight: 1.6, resize: 'vertical', whiteSpace: 'pre', overflowX: 'auto' }} />
      </label>
      {text.trim() && (
        <>
          <div style={{ fontSize: 12.5, color: SUB, margin: '10px 0 6px' }}>칸이 맞는지 확인하고, 다르면 위쪽에서 고르세요.</div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ borderCollapse: 'collapse' }}>
              <thead><tr>{map.map((k, i) => (
                <th key={i} style={{ ...td, fontWeight: 400 }}>
                  <select aria-label={i + 1 + '번째 칸'} value={k} onChange={e => pick(i, e.target.value)} style={{ border: '1px solid ' + LINE, borderRadius: 6, padding: '4px 5px', fontSize: 12.5, background: '#FFFFFF', color: k ? GREEN : FAINT, fontWeight: k ? 700 : 400 }}>
                    {FIELDS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                  </select>
                </th>
              ))}</tr></thead>
              <tbody>{body.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} style={{ ...td, color: map[j] ? INK : FAINT }}>{v}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </>
      )}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, flexWrap: 'wrap' }}>
        <button type="button" disabled={!list.length} onClick={() => onDone(list)} style={{ ...mainBtn, ...(list.length ? {} : { background: '#D1D6DB', cursor: 'default' }) }}>{list.length ? list.length + '명 넣기' : '넣기'}</button>
        <button type="button" onClick={() => setText(null)} style={subBtn}>취소</button>
        {text.trim() && !map.includes('name') && <span role="status" style={{ fontSize: 12.5, color: WARN }}>이름 칸을 골라 주세요.</span>}
        <span style={{ fontSize: 12, color: FAINT }}>이미 있는 학생은 새로 적힌 번호만 바뀝니다.</span>
      </div>
    </div>
  )
}

// 칸을 옮겨 고르면 제목에서 읽은 관계(어머니 등)도 그 칸을 따라간다
function relsAfterFix(guess, map) {
  const out = {}
  guess.map.forEach((k, i) => { if (guess.rels[k] && (map[i] === 'p1' || map[i] === 'p2')) out[map[i]] = guess.rels[k] })
  return out
}
