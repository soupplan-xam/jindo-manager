import React, { useEffect, useState } from 'react'
import { GREEN, INK, SUB, FAINT, LINE, LINE_SOFT, WARN, RED, SECTION_TITLE } from '../logic.js'
import { clipId, groupsOf, linkOf, listOf, loadSecrets, nextLabel, saveSecrets, watchSecrets } from '../clips.js'
import { onPhone } from '../contacts.js'
import useWindowWidth from '../useWindowWidth.js'

const mainBtn = { border: 'none', borderRadius: 8, background: GREEN, color: '#FFFFFF', padding: '9px 16px', fontSize: 14, fontWeight: 700, cursor: 'pointer' }
const small = { border: '1px solid ' + LINE, borderRadius: 8, background: '#FFFFFF', color: SUB, padding: '7px 11px', fontSize: 13, cursor: 'pointer', flex: 'none' }
const link = { border: 'none', background: 'none', padding: 0, cursor: 'pointer', fontSize: 13, color: SUB }
const PLAIN = { autoComplete: 'off', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false }
const EMPTY = { id: null, secret: false, name: '', group: '', value: '', rows: [{ label: '', value: '' }], pin: false }

// 모음 — 링크는 누르면 열리고, 글은 누르면 복사되고, 비밀번호는 눌러야 보인다.
export default function ClipsView({ data, setData, setSnack }) {
  const { isMobile } = useWindowWidth()
  const phone = onPhone()
  const clips = data.clips
  const [secrets, setSecrets] = useState(loadSecrets)
  const [q, setQ] = useState('')
  const [pickGroup, setPickGroup] = useState(null) // 보고 있는 묶음 — null 은 전체, '' 는 안 묶은 것
  const [open, setOpen] = useState(null) // 펼친 비밀번호 항목
  const [shown, setShown] = useState(null) // 보이게 한 줄: id|줄
  const [draft, setDraft] = useState(null)
  const [err, setErr] = useState('')
  const field = { border: '1px solid ' + LINE, borderRadius: 8, background: '#FFFFFF', fontSize: isMobile ? 16 : 14, padding: '9px 11px', boxSizing: 'border-box', width: '100%', minWidth: 0 }
  const note = (text, ms = 3000) => setSnack({ text, kind: 'none', ms })

  useEffect(() => watchSecrets(setSecrets), [])
  // 다른 앱으로 넘어가면 다시 가린다
  useEffect(() => {
    const on = () => { if (document.hidden) setShown(null) }
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])

  const groups = groupsOf(clips, secrets)
  const named = groups.filter(g => g.name)
  const group = named.length && groups.some(g => g.name === pickGroup) ? pickGroup : null // 묶음이 비면 전체로

  const setClips = fn => setData(d => ({ ...d, clips: fn(d.clips) }))
  const storeSecrets = fn => {
    const next = fn(loadSecrets())
    try { saveSecrets(next) } catch { note('저장하지 못했습니다. 브라우저 저장 공간이 막혀 있을 수 있습니다.', 6000); return false }
    setSecrets(next)
    return true
  }
  const change = (secret, fn) => (secret ? storeSecrets(fn) : (setClips(fn), true))

  const copy = async (text, what) => {
    try { await navigator.clipboard.writeText(text); note(what + ' 복사했습니다.') } catch { note('자동 복사가 막혀 있습니다. [고치기]에서 직접 골라 복사해 주세요.', 6000) }
  }
  const pin = c => change(c.secret, l => l.map(x => (x.id === c.id ? { ...x, pin: !x.pin } : x)))
  const edit = c => { setErr(''); setShown(null); setDraft(c ? { ...EMPTY, ...c, rows: c.rows && c.rows.length ? c.rows : EMPTY.rows } : { ...EMPTY, group: group || '' }) }

  const save = e => {
    e.preventDefault()
    const name = draft.name.trim()
    if (!name) return setErr('이름을 넣어 주세요.')
    const item = { id: draft.id || clipId(), name, group: draft.group.trim(), pin: draft.pin }
    if (draft.secret) {
      item.rows = draft.rows.filter(r => r.value.trim()).map(r => ({ label: r.label.trim(), value: r.value.trim() }))
      if (!item.rows.length) return setErr('비밀번호를 넣어 주세요.')
    } else {
      item.value = draft.value.trim()
      if (!item.value) return setErr('링크나 내용을 넣어 주세요.')
    }
    if (change(draft.secret, l => (l.some(x => x.id === item.id) ? l.map(x => (x.id === item.id ? item : x)) : [...l, item]))) { setDraft(null); setQ(''); if (group != null) setPickGroup(item.group) }
  }
  const remove = () => {
    const { id, secret, name } = draft
    const old = (secret ? secrets : clips).find(x => x.id === id)
    if (!change(secret, l => l.filter(x => x.id !== id))) return
    setDraft(null)
    if (old) setSnack({ text: name + ' 항목을 지웠습니다.', kind: 'fn', undo: () => change(secret, l => (l.some(x => x.id === id) ? l : [...l, old])) })
  }
  const setRow = (i, p) => setDraft(d => ({ ...d, rows: d.rows.map((r, j) => (j === i ? { ...r, ...p } : r)) }))
  const addRow = () => {
    const at = draft.rows.length
    setDraft(d => ({ ...d, rows: [...d.rows, { label: nextLabel(d.rows[d.rows.length - 1]?.label || ''), value: '' }] }))
    setTimeout(() => document.getElementById('clip-row-' + at)?.focus(), 0)
  }

  // 찾을 때는 묶음에 상관없이 전체에서 찾는다
  const all = listOf(clips, secrets, q)
  const list = q.trim() || group == null ? all : all.filter(c => (c.group || '') === group)
  const total = clips.length + secrets.length

  const chip = (text, on, onClick, label) => (
    <button key={text} type="button" aria-pressed={on} aria-label={label} onClick={onClick}
      style={{ border: '1px solid ' + (on ? GREEN : LINE), borderRadius: 999, padding: '6px 13px', cursor: 'pointer', flex: 'none', background: on ? 'var(--accent-soft)' : '#FFFFFF', color: on ? GREEN : SUB, fontSize: 13, fontWeight: on ? 700 : 500, whiteSpace: 'nowrap' }}>{text}</button>
  )

  const form = draft && (
    <form onSubmit={save} aria-label={draft.id ? '항목 고치기' : '항목 넣기'} style={{ border: '1px solid ' + LINE, borderRadius: 12, padding: 14, background: '#FFFFFF', marginBottom: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
      {phone && !draft.id && (
        <div role="radiogroup" aria-label="종류" style={{ display: 'flex', gap: 6 }}>
          {[[false, '링크·글'], [true, '비밀번호']].map(([k, n]) => {
            const on = draft.secret === k
            return <button key={n} type="button" role="radio" aria-checked={on} onClick={() => { setErr(''); setDraft(d => ({ ...d, secret: k })) }}
              style={{ border: '1px solid ' + (on ? GREEN : LINE), borderRadius: 999, padding: '7px 15px', cursor: 'pointer', background: on ? 'var(--accent-soft)' : '#FFFFFF', color: on ? GREEN : SUB, fontSize: 14, fontWeight: on ? 700 : 500 }}>{n}</button>
          })}
        </div>
      )}
      <input aria-label="이름" autoFocus value={draft.name} onChange={e => setDraft(d => ({ ...d, name: e.target.value }))} placeholder={draft.secret ? '이름 (예: 태블릿 비밀번호)' : '이름 (예: 공동수리대장)'} autoComplete="off" style={field} />
      <div>
        <input aria-label="묶음" value={draft.group} onChange={e => setDraft(d => ({ ...d, group: e.target.value }))} placeholder="묶음 (예: 행정, 평가) — 비워 둬도 됩니다" autoComplete="off" style={field} />
        {named.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 7 }}>
            {named.map(g => chip(g.name, draft.group.trim() === g.name, () => setDraft(d => ({ ...d, group: d.group.trim() === g.name ? '' : g.name })), g.name + ' 묶음에 넣기'))}
          </div>
        )}
      </div>
      {!draft.secret && <textarea aria-label="링크나 내용" value={draft.value} onChange={e => setDraft(d => ({ ...d, value: e.target.value }))} rows={2} placeholder="링크나 내용" {...PLAIN} style={{ ...field, resize: 'vertical', lineHeight: 1.5 }} />}
      {draft.secret && draft.rows.map((r, i) => (
        <div key={i} style={{ display: 'grid', gridTemplateColumns: '88px minmax(0, 1fr) 32px', gap: 6, alignItems: 'center' }}>
          <input aria-label={i + 1 + '번째 줄 반'} value={r.label} onChange={e => setRow(i, { label: e.target.value })} placeholder="1반" autoComplete="off" style={field} />
          <input id={'clip-row-' + i} aria-label={i + 1 + '번째 줄 비밀번호'} value={r.value} onChange={e => setRow(i, { value: e.target.value })} placeholder="비밀번호" {...PLAIN} style={field} />
          <button type="button" aria-label={i + 1 + '번째 줄 빼기'} onClick={() => setDraft(d => ({ ...d, rows: d.rows.length > 1 ? d.rows.filter((_, j) => j !== i) : [{ label: '', value: '' }] }))} style={{ border: 'none', background: 'none', color: FAINT, fontSize: 17, height: 32, padding: 0, cursor: 'pointer' }}>×</button>
        </div>
      ))}
      {draft.secret && <button type="button" onClick={addRow} style={{ ...link, color: GREEN, fontWeight: 700, alignSelf: 'flex-start', padding: '4px 0' }}>+ 다음 반</button>}
      <div style={{ fontSize: 12, color: draft.secret ? FAINT : WARN, lineHeight: 1.6 }}>
        {draft.secret ? '이 폰의 브라우저에만 저장됩니다. 반이 하나면 왼쪽 칸은 비워 두세요.'
          : phone ? '기기 연동으로 온라인에 저장됩니다. 비밀번호는 위에서 [비밀번호]를 골라 넣으세요.'
            : '기기 연동으로 온라인에 저장됩니다. 비밀번호는 여기 적지 말고 폰에서 넣으세요.'}
      </div>
      {err && <div role="alert" style={{ fontSize: 13, color: RED }}>{err}</div>}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <button type="submit" style={mainBtn}>저장</button>
        <button type="button" onClick={() => setDraft(null)} style={link}>취소</button>
        <div style={{ flex: 1 }} />
        {draft.id && <button type="button" onClick={remove} style={{ ...link, color: RED }}>지우기</button>}
      </div>
    </form>
  )

  const row = c => {
    const url = c.secret ? '' : linkOf(c.value)
    const main = { flex: 1, minWidth: 0, border: 'none', background: 'none', padding: '12px 0', textAlign: 'left', cursor: 'pointer', textDecoration: 'none', color: INK, display: 'block' }
    const isOpen = open === c.id
    const inner = (
      <>
        <span style={{ display: 'block', fontSize: 15, fontWeight: 700, overflowWrap: 'anywhere' }}>{c.name}</span>
        <span style={{ display: 'block', marginTop: 2, fontSize: 12.5, color: url ? GREEN : FAINT, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {c.group && (group == null || q.trim()) ? <b style={{ color: SUB, fontWeight: 600 }}>{c.group} · </b> : null}{c.secret ? (isOpen ? '접기' : '●●●●' + (c.rows.length > 1 ? ' ' + c.rows.length + '개' : '') + ' · 이 폰에만') : url ? url.replace(/^https?:\/\/(www\.)?/i, '') : c.value}
        </span>
      </>
    )
    return (
      <div key={c.id} style={{ borderBottom: '1px solid ' + LINE_SOFT }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" onClick={() => pin(c)} aria-pressed={c.pin} aria-label={c.name + ' 맨 위에 고정'} title="맨 위에 고정" style={{ border: 'none', background: 'none', padding: 0, width: 28, height: 40, flex: 'none', cursor: 'pointer', fontSize: 17, color: c.pin ? GREEN : '#C4CBD3' }}>{c.pin ? '★' : '☆'}</button>
          {c.secret ? <button type="button" aria-expanded={isOpen} onClick={() => { setOpen(isOpen ? null : c.id); setShown(null) }} style={main}>{inner}</button>
            : url ? <a href={url} target="_blank" rel="noopener noreferrer" style={main}>{inner}</a>
              : <button type="button" title="누르면 복사" onClick={() => copy(c.value, c.name + ' 내용을')} style={main}>{inner}</button>}
          {!c.secret && <button type="button" onClick={() => copy(url || c.value, url ? '링크를' : c.name + ' 내용을')} aria-label={c.name + ' 복사'} style={small}>복사</button>}
          <button type="button" onClick={() => edit(c)} aria-label={c.name + ' 고치기'} style={{ ...link, padding: '12px 0 12px 4px', flex: 'none' }}>고치기</button>
        </div>
        {isOpen && c.secret && (
          <div style={{ margin: '0 0 12px 36px', border: '1px solid ' + LINE, borderRadius: 10, background: '#FFFFFF', padding: '2px 12px' }}>
            {c.rows.map((r, i) => {
              const k = c.id + '|' + i, on = shown === k
              return (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '5px 0', borderTop: i ? '1px solid ' + LINE_SOFT : 'none' }}>
                  {r.label && <span style={{ fontSize: 13.5, fontWeight: 700, color: SUB, minWidth: 40, flex: 'none' }}>{r.label}</span>}
                  <button type="button" onClick={() => setShown(on ? null : k)} aria-label={(r.label || c.name) + ' 비밀번호 ' + (on ? '가리기' : '보기')} style={{ flex: 1, minWidth: 0, textAlign: 'left', border: 'none', background: 'none', padding: '8px 0', cursor: 'pointer', fontSize: on ? 17 : 14, fontWeight: on ? 700 : 400, color: on ? INK : FAINT, overflowWrap: 'anywhere' }}>{on ? r.value : '●●●●'}</button>
                  <button type="button" onClick={() => copy(r.value, '비밀번호를')} aria-label={(r.label || c.name) + ' 비밀번호 복사'} style={small}>복사</button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  return (
    <section aria-label="모음" style={{ width: '100%', maxWidth: 760, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        {total > 0 ? <input type="search" aria-label="모음에서 찾기" value={q} onChange={e => setQ(e.target.value)} placeholder="찾기" autoComplete="off" style={{ ...field, flex: 1 }} /> : <div style={{ ...SECTION_TITLE, flex: 1 }}>모음</div>}
        {!draft && <button type="button" onClick={() => edit(null)} style={{ ...mainBtn, flex: 'none' }}>+ 넣기</button>}
      </div>
      {named.length > 0 && !q.trim() && (
        <div role="group" aria-label="묶음" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
          {chip('전체 ' + total, group == null, () => setPickGroup(null), '전체 보기')}
          {groups.map(g => chip((g.name || '안 묶음') + ' ' + g.n, group === g.name, () => setPickGroup(g.name), (g.name || '안 묶은 것') + ' 보기'))}
        </div>
      )}
      {form}
      {list.map(row)}
      {!total && !draft && (
        <div style={{ border: '1px dashed ' + LINE, borderRadius: 12, padding: '28px 16px', textAlign: 'center', fontSize: 13.5, color: SUB, lineHeight: 1.7 }}>
          학교에서 자주 여는 링크나 자꾸 잊는 내용을 넣어 두세요.<br />링크는 누르면 열리고, 글은 누르면 복사됩니다.
        </div>
      )}
      {total > 0 && !list.length && <div style={{ fontSize: 13.5, color: SUB, padding: '14px 0' }}>찾는 항목이 없습니다.</div>}
      {!phone && <div style={{ marginTop: 14, fontSize: 12, color: FAINT }}>비밀번호는 넣어 둔 폰에서만 보입니다.</div>}
    </section>
  )
}
