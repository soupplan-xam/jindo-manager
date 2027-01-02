import React, { useMemo, useRef, useState } from 'react'
import { BellDayPicker } from './TodaySettings.jsx'
import { todosOn, carriedTo, toggleTodo, removeTodo, addRepeat, moveTodo, editTodo, isRepeatId, dayMarks, REPEAT_KINDS } from '../todos.js'
import { GREEN, INK, SUB, FAINT, LINE, LINE_SOFT, RED, WARN, SECTION_TITLE, fromISO, toISO, DAYS } from '../logic.js'
import { holidayOn, solarTermOn } from '../kcal.js'
import { TYPE_COLOR } from './ScheduleCalendar.jsx'
import useWindowWidth from '../useWindowWidth.js'

// 월간 달력 — 학사일정 · 내 할 일 · 기간 색칠 · 공휴일 · 절기.
// 날짜를 누르면 오른쪽(휴대폰은 아래) 칸에서 그 날 할 일을 적고 체크한다.
// [칠하기]를 켜면 날짜를 누르거나 끌어서 색을 칠한다.
export const PAINTS = [
  { c: '#D3EBC0', n: '연두' }, { c: '#D3E3F7', n: '하늘' }, { c: '#FBEFC4', n: '노랑' },
  { c: '#F6DCE3', n: '분홍' }, { c: '#E3E1DC', n: '회색' }, { c: '#FFFFFF', n: '흰색' },
]
const SAT = '#185FA5'
// 할 일 글씨 색 — 중요도 표시
export const TODO_COLORS = [
  { k: '', c: '#191F28', n: '기본' }, { k: 'red', c: '#E03131', n: '빨강' },
  { k: 'blue', c: '#1C6FD6', n: '파랑' }, { k: 'green', c: '#2B8A3E', n: '초록' },
]
const todoColor = k => (TODO_COLORS.find(x => x.k === (k || '')) || TODO_COLORS[0]).c
const TERM = '#2B8A3E' // 절기 — 하늘색 강조·토요일 파랑과 구분되는 초록

// 출근 안 하는 날 — 주말·공휴일·휴업일(일정 유형 휴업일, 또는 이름에 휴업·방학·휴일)·학기 밖(방학). 위젯 달력도 같이 쓴다
export const OFF_BG = '#D3E3F7'
export function offReasonOf(data, iso, dow) {
  if (dow === 0 || dow === 6) return '주말'
  if (holidayOn(iso)) return '공휴일'
  // 학기 기간 밖 = 방학 (학기 시작일 전, 종료일 뒤)
  if (data.semStart && data.semEnd && (iso < data.semStart || iso > data.semEnd)) return '방학'
  // 방학식·개학식 날은 출근하는 날이라 뺀다
  const ev = (data.events || []).filter(e => e.start <= iso && iso <= e.end)
    .find(e => !e.period && !e.cls && !/방학식|개학|종업식|시업식/.test(e.name) && (e.type === '휴업일' || /휴업|방학|휴일/.test(e.name)))
  return ev ? (/방학/.test(ev.name) ? '방학' : '휴업일') : null
}

export default function MonthCalendar({ data, setData, setSnack, at }) {
  const { isMobile } = useWindowWidth()
  const now = () => at || new Date() // at: 지난 기록을 볼 때 처음 펼칠 날
  const today = toISO(now())
  const [ym, setYm] = useState(() => { const d = now(); return { y: d.getFullYear(), m: d.getMonth() } })
  const [sel, setSel] = useState(today)
  const [draft, setDraft] = useState('')
  const [draftColor, setDraftColor] = useState('')
  const [itemEdit, setItemEdit] = useState(null) // 더블클릭해 고치는 할 일 { from, id, text }
  const commitItem = () => { if (itemEdit) { setData(d => editTodo(d, itemEdit.from, itemEdit.id, itemEdit.text)); setItemEdit(null) } }
  const [draftRepeat, setDraftRepeat] = useState('') // '' | weekly | monthly | daily
  const [paint, setPaint] = useState(null) // null | 색 | 'erase'
  const drag = useRef(null)
  const todos = data.todos || {}
  const colors = data.dayColors || {}

  const weeks = useMemo(() => {
    const first = new Date(ym.y, ym.m, 1)
    const start = new Date(ym.y, ym.m, 1 - first.getDay())
    const out = []
    for (let w = 0; w < 6; w++) {
      const row = []
      for (let i = 0; i < 7; i++) row.push(new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + i))
      if (w >= 4 && row[0].getMonth() !== ym.m) break
      out.push(row)
    }
    return out
  }, [ym])

  const move = n => setYm(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() } })
  const goToday = () => { const d = now(); setYm({ y: d.getFullYear(), m: d.getMonth() }); setSel(today) }

  const eventsOn = iso => data.events.filter(e => e.start <= iso && iso <= e.end)
  // 출근 안 하는 날 — 주말·공휴일·휴업일(일정 유형 휴업일, 또는 이름에 휴업·방학·휴일). 직접 칠한 색이 우선한다
  const autoOff = data.cfg.autoOff !== false
  const offReason = (iso, dow) => offReasonOf(data, iso, dow)

  // ---- 할 일 ----
  const setTodos = (iso, list) => setData(d => {
    const t = { ...(d.todos || {}) }
    if (list.length) t[iso] = list
    else delete t[iso]
    return { ...d, todos: t }
  })
  const addTodo = () => {
    const v = draft.trim()
    if (!v) return
    if (draftRepeat) setData(d => addRepeat(d, sel, v, draftRepeat, draftColor))
    else setTodos(sel, [...(todos[sel] || []), { id: Date.now(), text: v, done: false, ...(draftColor ? { color: draftColor } : null) }])
    setDraft('')
    setDraftRepeat('')
  }
  // 색 점을 누르면 기본 → 빨강 → 파랑 → 초록 차례로 바뀐다
  const cycleColor = id => setTodos(sel, (todos[sel] || []).map(t => {
    if (t.id !== id) return t
    const i = TODO_COLORS.findIndex(x => x.k === (t.color || ''))
    const next = TODO_COLORS[(i + 1) % TODO_COLORS.length].k
    const { color, ...rest } = t
    return next ? { ...rest, color: next } : rest
  }))
  // from: 그 할 일이 실제로 있는 날(오늘로 넘어온 지난 할 일은 원래 날짜)
  const toggle = (id, from = sel) => setData(d => toggleTodo(d, from, id))
  const remove = (id, from = sel, mode = 'one') => {
    const prev = { todos: data.todos || {}, repeats: data.repeats || [] }
    setData(d => removeTodo(d, from, id, mode))
    setSnack({ text: mode === 'rest' ? '이 날부터 반복을 끝냈습니다.' : '할 일을 지웠습니다.', kind: 'todosAll', prev, ms: 4000 })
  }

  // ---- 칠하기: 누른 날부터 손을 뗀 날까지 날짜 순서대로 칠한다(터치도 같다) ----
  const rangeOf = (x, y) => {
    const [lo, hi] = x <= y ? [x, y] : [y, x]
    const out = []
    for (let d = fromISO(lo); toISO(d) <= hi; d.setDate(d.getDate() + 1)) out.push(toISO(d))
    return out
  }
  const paintTo = iso => {
    if (!iso || !drag.current || drag.current.last === iso) return
    drag.current.last = iso
    const days = rangeOf(drag.current.anchor, iso)
    drag.current.count = days.length
    const c = { ...drag.current.prev }
    days.forEach(k => { if (paint === 'erase') delete c[k]; else c[k] = paint })
    setData(d => ({ ...d, dayColors: c }))
  }
  const isoAt = (x, y) => {
    const el = document.elementFromPoint(x, y)
    const cell = el && el.closest && el.closest('[data-iso]')
    return cell ? cell.getAttribute('data-iso') : null
  }
  const onDown = e => {
    if (!paint) return
    const iso = isoAt(e.clientX, e.clientY)
    if (!iso) return
    e.preventDefault()
    drag.current = { anchor: iso, last: null, count: 0, prev: data.dayColors || {} }
    paintTo(iso)
  }
  const onMove = e => { if (paint && drag.current) paintTo(isoAt(e.clientX, e.clientY)) }
  const onUp = () => {
    if (drag.current && drag.current.count) {
      setSnack({ text: drag.current.count + '일을 ' + (paint === 'erase' ? '지웠습니다.' : '칠했습니다.'), kind: 'dayColors', prev: drag.current.prev, ms: 3000 })
    }
    drag.current = null
  }

  const selD = fromISO(sel)
  const selEvents = eventsOn(sel)
  const selHoliday = holidayOn(sel)
  const selTerm = solarTermOn(sel)
  const selTodos = todosOn(data, sel)
  const selLate = sel === today ? carriedTo(data, today) : []
  const selMarks = dayMarks(data, sel, today)

  const cellH = isMobile ? 62 : 104
  const grid = (
    <div
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
            onPointerCancel={onUp}
      className="glass-card"
      style={{ border: '1px solid ' + LINE, borderRadius: 16, overflow: 'hidden', background: '#FFFFFF', touchAction: paint ? 'none' : 'auto', userSelect: paint ? 'none' : 'auto' }}
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', background: '#F2F4F6', borderBottom: '1px solid ' + LINE }}>
        {DAYS.split('').map((w, i) => (
          <div key={w} style={{ textAlign: 'center', fontSize: 12, fontWeight: 700, padding: '6px 0', color: i === 0 ? RED : i === 6 ? SAT : SUB }}>{w}</div>
        ))}
      </div>
      {weeks.map((row, wi) => (
        <div key={wi} style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
          {row.map((d, i) => {
            const iso = toISO(d)
            const out = d.getMonth() !== ym.m
            const hol = holidayOn(iso)
            const term = solarTermOn(iso)
            const evs = eventsOn(iso)
            const tds = [...todosOn(data, iso), ...(iso === today ? carriedTo(data, today) : [])]
            const marks = dayMarks(data, iso, today).filter(mk => mk.k === 'trip') // 초근·방과후는 칸에서 뺀다(할 일을 가려서) — 고른 날 칸에는 보인다
            const isSel = iso === sel
            const isToday = iso === today
            const numColor = out ? LINE : i === 0 || hol ? RED : i === 6 ? SAT : INK
            const items = [
              ...evs.map(e => ({ k: 'e' + e.id, t: e.name, c: TYPE_COLOR[e.type] || SUB })),
              ...marks.map(mk => ({ k: 'm' + mk.k + mk.t, t: mk.t, c: mk.k === 'trip' ? '#BA7517' : mk.k === 'ot' ? SAT : FAINT })),
              ...tds.map(t => ({ k: 't' + (t.from || '') + t.id, t: t.text, c: t.done ? FAINT : todoColor(t.color), done: t.done, todo: true, mark: t.from ? '↩ ' : t.repeat ? '↻ ' : '· ' })),
            ]
            const max = isMobile ? 0 : 3
            return (
              <div
                key={iso}
                data-iso={iso}
                onClick={() => { if (!paint) setSel(iso) }}
                role="button"
                tabIndex={0}
                aria-label={(d.getMonth() + 1) + '월 ' + d.getDate() + '일' + (hol ? ' ' + hol : '') + (tds.length ? ' 할 일 ' + tds.length + '개' : '')}
                aria-pressed={isSel}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(iso) } }}
                style={{
                  minHeight: cellH, minWidth: 0, padding: isMobile ? '4px 4px' : '6px 7px', boxSizing: 'border-box', cursor: paint ? 'crosshair' : 'pointer',
                  borderTop: wi ? '1px solid ' + LINE_SOFT : 'none', borderLeft: i ? '1px solid ' + LINE_SOFT : 'none',
                  background: colors[iso] || (autoOff && offReason(iso, i) ? 'var(--off-bg, ' + OFF_BG + ')' : out ? '#F9FAFB' : '#FFFFFF'),
                  boxShadow: isSel ? 'inset 0 0 0 2px ' + GREEN : 'none',
                  opacity: out ? 0.6 : 1, overflow: 'hidden',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, minWidth: 0 }}>
                  <span
                    style={{
                      fontSize: isMobile ? 12 : 13.5, fontWeight: 700, color: isToday ? '#FFFFFF' : numColor, flex: 'none',
                      background: isToday ? GREEN : 'transparent', borderRadius: 999, padding: isToday ? '0 6px' : 0, fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {d.getDate()}
                  </span>
                  {tds.length > 0 && <DayStar left={tds.filter(t => !t.done).length} small={isMobile} />}
                  {!isMobile && (hol || term) && (
                    <span style={{ fontSize: 11, fontWeight: 700, color: hol ? RED : TERM, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {[hol, term].filter(Boolean).join(' · ')}
                    </span>
                  )}
                </div>
                {isMobile ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 2, marginTop: 4 }}>
                    {(hol || term) && <span style={{ fontSize: 9, fontWeight: 700, color: hol ? RED : TERM, width: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{hol || term}</span>}
                    {items.slice(0, 4).map(it => (
                      <span key={it.k} style={{ width: 6, height: 6, borderRadius: '50%', background: it.todo && it.done ? LINE : it.c }} />
                    ))}
                  </div>
                ) : (
                  <div style={{ marginTop: 3, display: 'flex', flexDirection: 'column', gap: 1 }}>
                    {items.slice(0, max).map(it => (
                      <div key={it.k} title={it.t} style={{ fontSize: 11.5, lineHeight: 1.35, color: it.c, textDecoration: it.done ? 'line-through' : 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {it.todo ? (it.done ? '✓ ' : it.mark) : ''}{it.t}
                      </div>
                    ))}
                    {items.length > max && <div style={{ fontSize: 11, color: FAINT }}>+{items.length - max}</div>}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )

  const field = { border: '1px solid ' + LINE, borderRadius: 8, background: '#FFFFFF', fontSize: 14, padding: '7px 10px', boxSizing: 'border-box' }

  const detail = (
    <section aria-label="고른 날" style={{ minWidth: 0 }}>
      <div style={{ ...SECTION_TITLE, fontSize: 16 }}>
        {selD.getMonth() + 1}월 {selD.getDate()}일 <span style={{ color: selD.getDay() === 0 || selHoliday ? RED : selD.getDay() === 6 ? SAT : SUB, fontWeight: 600 }}>{DAYS[selD.getDay()]}요일</span>
      </div>
      {autoOff && !selHoliday && offReason(sel, selD.getDay()) && offReason(sel, selD.getDay()) !== '주말' && (
        <div style={{ marginTop: 4, fontSize: 13, fontWeight: 700, color: SUB }}>{offReason(sel, selD.getDay())}</div>
      )}
      {selD.getDay() !== 0 && selD.getDay() !== 6 && (data.bellSets || []).length > 0 && (
        <div style={{ marginTop: 6 }}><BellDayPicker data={data} setData={setData} iso={sel} /></div>
      )}
      {(selHoliday || selTerm) && (
        <div style={{ marginTop: 4, fontSize: 13, fontWeight: 700 }}>
          {selHoliday && <span style={{ color: RED }}>{selHoliday}</span>}
          {selHoliday && selTerm && <span style={{ color: FAINT }}> · </span>}
          {selTerm && <span style={{ color: TERM }}>{selTerm}</span>}
        </div>
      )}
      {selEvents.length > 0 && (
        <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {selEvents.map(e => (
            <div key={e.id} style={{ fontSize: 13, color: INK, display: 'flex', gap: 6, alignItems: 'center' }}>
              <span style={{ width: 8, height: 8, borderRadius: 2, background: TYPE_COLOR[e.type] || SUB, flex: 'none' }} />
              {e.name}
              <span style={{ fontSize: 11.5, color: FAINT }}>{e.type === '휴업일' ? '휴업' : e.type}</span>
            </div>
          ))}
        </div>
      )}
      {selMarks.length > 0 && (
        <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: '2px 12px', fontSize: 13, fontWeight: 600 }}>
          {selMarks.map(mk => <span key={mk.k + mk.t} style={{ color: mk.k === 'trip' ? '#BA7517' : mk.k === 'ot' ? SAT : SUB }}>{mk.t}</span>)}
        </div>
      )}
      <div style={{ marginTop: 14, fontSize: 12.5, fontWeight: 700, color: SUB }}>할 일</div>
      {(() => {
        const all = [...selTodos, ...selLate]
        if (!all.length) return null
        const done = all.filter(t => t.done).length
        return (
          <div style={{ marginTop: 6 }}>
            <div style={{ fontSize: 11.5, color: FAINT }}>{all.length}개 중 {done}개 완료</div>
            <div role="progressbar" aria-valuemin={0} aria-valuemax={all.length} aria-valuenow={done} aria-label="할 일 완료"
              style={{ marginTop: 4, height: 5, borderRadius: 99, background: 'var(--accent-soft)', overflow: 'hidden' }}>
              <div style={{ width: (done / all.length * 100) + '%', height: '100%', borderRadius: 99, background: GREEN, transition: 'width 250ms' }} />
            </div>
          </div>
        )
      })()}
      <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column' }}>
        {selTodos.length === 0 && selLate.length === 0 && <div style={{ fontSize: 13, color: FAINT, padding: '4px 0' }}>아직 없습니다.</div>}
        {[...selTodos.map(t => ({ t, from: sel })), ...selLate.map(t => ({ t, from: t.from }))].map(({ t, from }) => (
          <div key={from + t.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px solid ' + LINE_SOFT }}>
            <RoundCheck checked={t.done} onChange={() => toggle(t.id, from)} label={t.text + (t.done ? ' 완료 취소' : ' 완료')} />
            {itemEdit && itemEdit.id === t.id && itemEdit.from === from ? (
              <input autoFocus aria-label="할 일 고치기" value={itemEdit.text} onChange={e => setItemEdit({ ...itemEdit, text: e.target.value })} onFocus={e => e.target.select()}
                onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); commitItem() } if (e.key === 'Escape') setItemEdit(null) }}
                onBlur={commitItem} style={{ flex: 1, minWidth: 0, border: '1px solid ' + GREEN, borderRadius: 6, background: '#FFFFFF', fontSize: 14, padding: '3px 6px' }} />
            ) : (
            <span onDoubleClick={() => setItemEdit({ from, id: t.id, text: t.text })} title="더블클릭해 고치기" style={{ cursor: 'text', flex: 1, minWidth: 0, fontSize: 14, fontWeight: t.color ? 600 : 400, color: t.done ? FAINT : todoColor(t.color), textDecoration: t.done ? 'line-through' : 'none', wordBreak: 'break-all' }}>
              {t.text}
              {t.repeat && <span style={{ marginLeft: 6, fontSize: 11.5, fontWeight: 500, color: FAINT, textDecoration: 'none', display: 'inline-block' }}>↻ {t.label}</span>}
              {from !== sel && <span style={{ marginLeft: 6, fontSize: 11.5, fontWeight: 500, color: WARN, textDecoration: 'none', display: 'inline-block' }}>↩ {from.slice(5).replace('-', '.')}에 못 끝낸 일</span>}
            </span>
            )}
            {from !== sel && <button type="button" onClick={() => setData(d => moveTodo(d, from, t.id, sel))} title="오늘 할 일로 옮기기" style={{ border: '1px solid ' + LINE, borderRadius: 6, background: '#FFFFFF', color: SUB, fontSize: 11.5, padding: '2px 6px', cursor: 'pointer', flex: 'none' }}>오늘로</button>}
            {t.repeat && <button type="button" onClick={() => remove(t.id, from, 'rest')} title="이 날부터 반복을 끝냅니다(앞선 날의 기록은 남습니다)" style={{ border: '1px solid ' + LINE, borderRadius: 6, background: '#FFFFFF', color: SUB, fontSize: 11.5, padding: '2px 6px', cursor: 'pointer', flex: 'none' }}>반복 끝</button>}
            {!isRepeatId(t.id) && from === sel && <button
              type="button"
              onClick={() => cycleColor(t.id)}
              aria-label={t.text + ' 글씨 색 바꾸기 (지금 ' + (TODO_COLORS.find(x => x.k === (t.color || '')) || TODO_COLORS[0]).n + ')'}
              title="글씨 색 바꾸기"
              style={{ width: 22, height: 22, border: 'none', background: 'none', padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}
            >
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: todoColor(t.color), boxShadow: '0 0 0 2px #FFFFFF, 0 0 0 3px ' + LINE }} />
            </button>}
            <button type="button" onClick={() => remove(t.id, from)} title={t.repeat ? '이 날만 지우기' : '지우기'} aria-label={t.text + ' 지우기'} style={{ border: 'none', background: 'none', padding: '0 4px', cursor: 'pointer', color: FAINT, fontSize: 16, lineHeight: 1 }}>×</button>
          </div>
        ))}
      </div>
      <div role="radiogroup" aria-label="새 할 일 글씨 색" style={{ display: 'flex', gap: 6, marginTop: 12, alignItems: 'center' }}>
        <span style={{ fontSize: 12, color: FAINT, marginRight: 2 }}>글씨 색</span>
        {TODO_COLORS.map(x => {
          const on = draftColor === x.k
          return (
            <button
              key={x.n}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setDraftColor(x.k)}
              style={{
                border: '1px solid ' + (on ? x.c : LINE), borderRadius: 999, padding: '3px 10px', cursor: 'pointer',
                background: on ? '#FFFFFF' : 'transparent', color: x.c, fontSize: 12, fontWeight: on ? 700 : 500,
                boxShadow: on ? '0 0 0 1px ' + x.c : 'none',
              }}
            >
              {x.n}
            </button>
          )
        })}
      </div>
      <div role="radiogroup" aria-label="반복" style={{ display: 'flex', gap: 6, marginTop: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12, color: FAINT, marginRight: 2 }}>반복</span>
        {[['', '안 함'], ...REPEAT_KINDS].map(([k, n]) => {
          const on = draftRepeat === k
          const label = k === 'weekly' ? '매주 ' + DAYS[selD.getDay()] : k === 'monthly' ? '매달 ' + selD.getDate() + '일' : n
          return (
            <button key={k} type="button" role="radio" aria-checked={on} onClick={() => setDraftRepeat(k)}
              style={{ border: '1px solid ' + (on ? GREEN : LINE), borderRadius: 999, padding: '3px 10px', cursor: 'pointer', background: on ? 'var(--accent-soft)' : 'transparent', color: on ? GREEN : SUB, fontSize: 12, fontWeight: on ? 700 : 500 }}>{label}</button>
          )
        })}
      </div>
      <form onSubmit={e => { e.preventDefault(); addTodo() }} style={{ display: 'flex', gap: 6, marginTop: 8 }}>
        <input
          id="todo-input"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          placeholder="할 일 추가 (예: 자기소개서 채점)"
          style={{ ...field, flex: 1, minWidth: 0, color: todoColor(draftColor), fontWeight: draftColor ? 600 : 400 }}
        />
        <button type="submit" style={{ border: 'none', borderRadius: 8, background: draft.trim() ? GREEN : '#D1D6DB', color: '#FFFFFF', padding: '0 14px', fontSize: 14, fontWeight: 700, cursor: draft.trim() ? 'pointer' : 'default', flex: 'none' }}>추가</button>
      </form>
      <div style={{ marginTop: 14, fontSize: 11.5, color: FAINT, lineHeight: 1.6 }}>
        학사일정은 [수정] 화면의 일정에서 넣은 것이 함께 보입니다. 공휴일은 참고용이며 학교 학사일정이 우선입니다.
      </div>
    </section>
  )

  return (
    <div style={{ width: '100%', maxWidth: 1240, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
        <button type="button" onClick={() => move(-1)} aria-label="이전 달" className="hov" style={navBtn}>‹</button>
        <div style={{ fontSize: isMobile ? 17 : 19, fontWeight: 800, minWidth: isMobile ? 110 : 130, textAlign: 'center', letterSpacing: '-0.02em' }}>{ym.y}년 {ym.m + 1}월</div>
        <button type="button" onClick={() => move(1)} aria-label="다음 달" className="hov" style={navBtn}>›</button>
        <button type="button" onClick={goToday} style={{ border: '1px solid ' + LINE, borderRadius: 8, background: '#FFFFFF', color: SUB, padding: '5px 10px', fontSize: 13, cursor: 'pointer', marginLeft: 4 }}>오늘</button>
        <div style={{ flex: 1 }} />
        <div role="group" aria-label="기간 색칠" style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12.5, color: paint ? GREEN : FAINT, fontWeight: 700 }}>{paint ? '칠하는 중' : '칠하기'}</span>
          {PAINTS.map(p => (
            <button
              key={p.c}
              type="button"
              aria-label={p.n + '으로 칠하기'}
              aria-pressed={paint === p.c}
              title={p.n}
              onClick={() => setPaint(paint === p.c ? null : p.c)}
              style={{ width: 24, height: 24, borderRadius: 5, background: p.c, cursor: 'pointer', padding: 0, boxSizing: 'border-box', border: paint === p.c ? '2px solid ' + GREEN : '1px solid rgba(26,26,26,0.15)' }}
            />
          ))}
          <button
            type="button"
            aria-pressed={paint === 'erase'}
            onClick={() => setPaint(paint === 'erase' ? null : 'erase')}
            style={{ border: '1px solid ' + (paint === 'erase' ? GREEN : LINE), borderRadius: 5, background: paint === 'erase' ? 'var(--accent-soft)' : '#FFFFFF', color: paint === 'erase' ? GREEN : SUB, fontSize: 12, padding: '4px 8px', cursor: 'pointer' }}
          >
            지우개
          </button>
          <label title="주말·공휴일·휴업일·방학(학기 기간 밖)을 하늘색으로 칠해 둡니다" style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12.5, color: SUB, marginLeft: 6, cursor: 'pointer' }}>
            <input type="checkbox" checked={autoOff} onChange={() => setData(d => ({ ...d, cfg: { ...d.cfg, autoOff: !autoOff } }))} style={{ accentColor: GREEN, margin: 0 }} />
            쉬는 날 자동 색
          </label>
          {paint && (
            <button type="button" onClick={() => setPaint(null)} style={{ border: 'none', background: GREEN, color: '#FFFFFF', borderRadius: 5, fontSize: 12, fontWeight: 700, padding: '5px 10px', cursor: 'pointer' }}>다 칠함</button>
          )}
        </div>
      </div>
      {paint && <div style={{ fontSize: 12, color: WARN, marginBottom: 8 }}>시작하는 날을 누른 채 끝나는 날까지 끌면 그 사이가 모두 칠해집니다. 하루만 칠하려면 누르기만 하세요. 쉬는 날 자동 색을 빼려면 흰색으로 칠하세요. 다 칠했으면 [다 칠함]을 누르세요.</div>}
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'minmax(0, 1fr) 300px', gap: isMobile ? 16 : 24, alignItems: 'start' }}>
        <div style={{ minWidth: 0 }}>{grid}</div>
        {detail}
      </div>
    </div>
  )
}

const navBtn = { border: 'none', background: 'none', width: 32, height: 32, borderRadius: 8, cursor: 'pointer', fontSize: 22, color: SUB, lineHeight: 1 }

// 달력 칸의 할 일 표시 — 남은 게 있으면 ☆개수, 다 끝냈으면 ★
function DayStar({ left, small }) {
  const sz = small ? 9 : 11
  return (
    <span title={left ? '남은 할 일 ' + left + '개' : '할 일 모두 완료'}
      style={{ marginLeft: 'auto', order: 9, flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 1, color: GREEN, fontSize: small ? 9 : 10.5, fontWeight: 700, lineHeight: 1, alignSelf: 'center' }}>
      <svg width={sz} height={sz} viewBox="0 0 24 24" aria-hidden="true" fill={left ? 'none' : 'currentColor'} stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round">
        <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" />
      </svg>
      {left > 0 && left}
    </span>
  )
}

// 동그란 체크 칸 — 끝내면 테마 색으로 채워진다
export function RoundCheck({ checked, onChange, label, size = 18 }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} aria-label={label} onClick={onChange}
      style={{
        width: size, height: size, borderRadius: '50%', flex: 'none', padding: 0, cursor: 'pointer', boxSizing: 'border-box',
        border: '1.8px solid ' + GREEN, background: checked ? GREEN : '#FFFFFF', color: '#FFFFFF',
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', transition: 'background 150ms',
      }}>
      {checked && (
        <svg width={size - 7} height={size - 7} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      )}
    </button>
  )
}
