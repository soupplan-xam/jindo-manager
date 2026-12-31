import React, { useEffect, useRef, useState } from 'react'
import { loadData, saveData } from '../storage.js'
import { toISO, DAYS, GREEN, INK, SUB, FAINT } from '../logic.js'
import { todosOn, carriedTo, toggleTodo } from '../todos.js'
import useTodayInfo from '../useTodayInfo.js'
import { applyTheme } from '../theme.js'
import { applyFont } from '../fonts.js'
import { RoundCheck } from './MonthCalendar.jsx'

// 바탕화면 캐릭터(시험판) — 윈도우 위젯 프로그램의 투명 창(#buddy)에 뜬다.
// 캐릭터와 말풍선만 보이고 나머지 빈 곳은 마우스가 바탕화면으로 통과한다(data-hit 인 곳만 받는다).
// 캐릭터를 끌면 창이 따라 움직이고, 누르면 말풍선을 접었다 편다.
// 할 일은 같은 프로그램의 위젯 창과 저장소를 같이 쓴다(온라인 맞추기는 위젯 창이 한다).
const desk = typeof window !== 'undefined' ? window.jindoDesktop : null

const LINES = {
  morning: ['좋은 아침! 오늘도 같이 힘내자', '아침은 먹었어?'],
  lunch: ['오늘 점심 메뉴 보고 가!', '배고프다… 점심 언제야?'],
  done: ['오늘 할 일 다 끝! 정말 수고했어', '다 해냈다! 대단해'],
  some: n => ['오늘 할 일 ' + n + '개 남았어!', '하나씩 해 보자, ' + n + '개 남았어'],
  none: ['오늘은 적어 둔 할 일이 없어', '여유로운 하루네'],
  poke: ['히힛', '간지러워!', '응? 불렀어?', '같이 힘내자!'],
}
const pick = a => a[Math.floor(Math.random() * a.length)]

export default function BuddyView() {
  const [data, setDataState] = useState(loadData)
  const setData = fn => setDataState(d => { const n = typeof fn === 'function' ? fn(d) : fn; saveData(n); return n })
  useEffect(() => {
    const on = e => { if (!e.key || e.key === 'jindo.data.v1') setDataState(loadData()) }
    window.addEventListener('storage', on)
    return () => window.removeEventListener('storage', on)
  }, [])
  useEffect(() => {
    document.documentElement.classList.add('widget-mode', 'widget-clear')
  }, [])
  useEffect(() => { applyTheme(data.cfg.theme) }, [data.cfg.theme])
  useEffect(() => { applyFont(data.cfg.font) }, [data.cfg.font])

  const { now, meal: mealRows, mealErr } = useTodayInfo(data, { weather: false })
  const meal = { rows: mealRows, err: mealErr }
  const today = toISO(now)
  const [tab, setTab] = useState(() => (now.getHours() < 13 ? 'meal' : 'todo'))
  const [open, setOpen] = useState(true)
  const [say, setSay] = useState('')
  const sayT = useRef(null)

  const todos = [...todosOn(data, today).map(t => ({ ...t, from: today })), ...carriedTo(data, today)]
  const left = todos.filter(t => !t.done).length
  const lunch = (meal.rows || []).find(r => r.meal === '중식') || (meal.rows || [])[0]

  const h = now.getHours()
  const line = say || (todos.length && !left ? pick(LINES.done)
    : h < 10 ? pick(LINES.morning)
      : h < 13 && lunch ? pick(LINES.lunch)
        : left ? pick(LINES.some(left)) : pick(LINES.none))
  // 대사는 10분마다 바뀌게(매번 그릴 때마다 바뀌지 않도록) 고정해 둔다
  const lineRef = useRef({ k: '', v: '' })
  const lineKey = (say || '') + '|' + Math.floor(now.getTime() / 600000) + '|' + left + '|' + todos.length
  if (lineRef.current.k !== lineKey) lineRef.current = { k: lineKey, v: line }

  const poke = () => {
    clearTimeout(sayT.current)
    setSay(pick(LINES.poke))
    sayT.current = setTimeout(() => setSay(''), 4000)
  }

  // ---- 빈 곳은 마우스 통과 ----
  useEffect(() => {
    if (!desk || !desk.setHit) return
    let last = null
    const on = e => {
      const hit = !!(e.target && e.target.closest && e.target.closest('[data-hit], button, input'))
      if (hit !== last) { last = hit; desk.setHit(hit) }
    }
    const out = () => { if (last !== false) { last = false; desk.setHit(false) } }
    document.addEventListener('mousemove', on)
    document.addEventListener('mouseleave', out)
    return () => { document.removeEventListener('mousemove', on); document.removeEventListener('mouseleave', out) }
  }, [])

  // ---- 캐릭터 끌기(창 옮기기) / 누르기 ----
  const drag = useRef(null)
  const down = e => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.screenX, y: e.screenY, moved: false }
  }
  const move = e => {
    const d = drag.current
    if (!d) return
    const dx = e.screenX - d.x, dy = e.screenY - d.y
    if (!d.moved && Math.abs(dx) + Math.abs(dy) < 4) return
    d.moved = true
    d.x = e.screenX; d.y = e.screenY
    if (desk && desk.moveBuddy) desk.moveBuddy(dx, dy)
  }
  const up = () => {
    const d = drag.current
    drag.current = null
    if (d && !d.moved) { if (!open) setOpen(true); else poke() }
  }

  const tabBtn = (k, label) => (
    <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
      style={{
        border: 'none', borderRadius: 9, padding: '4px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer',
        background: tab === k ? '#FFFFFF' : 'transparent', color: tab === k ? GREEN : FAINT,
        boxShadow: tab === k ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
      }}>{label}</button>
  )

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', padding: '8px 10px 6px', boxSizing: 'border-box', userSelect: 'none' }}>
      {open && (
        <div data-hit="" style={{ position: 'relative', width: '100%', maxWidth: 270, boxSizing: 'border-box', background: '#FFFFFF', borderRadius: 20, padding: '12px 14px 12px', boxShadow: '0 8px 24px rgba(0,0,0,0.16)', border: '1px solid var(--line)', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div role="tablist" style={{ display: 'flex', gap: 2, padding: 2, borderRadius: 11, background: 'var(--accent-soft)' }}>
              {tabBtn('meal', '급식')}
              {tabBtn('todo', '할 일')}
            </div>
            <div style={{ flex: 1 }} />
            <span style={{ fontSize: 11.5, color: FAINT }}>{now.getMonth() + 1}월 {now.getDate()}일 {DAYS[now.getDay()]}</span>
            <button type="button" onClick={() => setOpen(false)} title="말풍선 접기" aria-label="말풍선 접기"
              style={{ border: 'none', background: 'none', color: FAINT, cursor: 'pointer', fontSize: 15, lineHeight: 1, padding: '0 2px' }}>×</button>
          </div>
          <div style={{ marginTop: 9, fontSize: 14, fontWeight: 700, color: INK, lineHeight: 1.45 }}>{lineRef.current.v}</div>

          {tab === 'meal' ? (
            <div style={{ marginTop: 8, padding: '8px 10px', borderRadius: 12, background: 'var(--accent-soft)', fontSize: 12.5, color: SUB, lineHeight: 1.6 }}>
              {!data.school ? '진도계획표 설정에서 학교를 고르면 급식이 나와요.'
                : meal.err ? meal.err
                  : !meal.rows ? '급식을 불러오는 중…'
                    : !lunch ? '오늘은 급식이 없어요.'
                      : (
                        <>
                          {lunch.dishes.map(d => <div key={d.name}>{d.name}</div>)}
                          {lunch.cal && <div style={{ marginTop: 2, fontSize: 11, color: FAINT, textAlign: 'right' }}>{lunch.cal}</div>}
                        </>
                      )}
            </div>
          ) : (
            <div style={{ marginTop: 8 }}>
              {todos.length > 0 && (
                <>
                  <div style={{ fontSize: 11, color: FAINT }}>{todos.length}개 중 {todos.length - left}개 완료</div>
                  <div style={{ marginTop: 3, height: 5, borderRadius: 99, background: 'var(--accent-soft)', overflow: 'hidden' }}>
                    <div style={{ width: ((todos.length - left) / todos.length * 100) + '%', height: '100%', background: GREEN, borderRadius: 99 }} />
                  </div>
                </>
              )}
              <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 2, maxHeight: 210, overflow: 'auto' }}>
                {todos.length === 0 && <div style={{ fontSize: 12.5, color: FAINT, padding: '4px 0' }}>오늘 적어 둔 할 일이 없어요.</div>}
                {todos.map(t => (
                  <div key={t.from + t.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 2px' }}>
                    <RoundCheck size={17} checked={t.done} onChange={() => setData(d => toggleTodo(d, t.from, t.id))} label={t.text + (t.done ? ' 완료 취소' : ' 완료')} />
                    <span style={{ flex: 1, minWidth: 0, fontSize: 13, color: t.done ? FAINT : INK, textDecoration: t.done ? 'line-through' : 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.text}</span>
                    {t.from !== today && <span style={{ fontSize: 10.5, color: FAINT, flex: 'none' }}>{t.from.slice(5).replace('-', '.')}부터</span>}
                  </div>
                ))}
              </div>
            </div>
          )}
          {/* 꼬리 */}
          <span aria-hidden="true" style={{ position: 'absolute', left: '50%', bottom: -9, width: 16, height: 16, background: '#FFFFFF', borderRight: '1px solid var(--line)', borderBottom: '1px solid var(--line)', transform: 'translateX(-50%) rotate(45deg)', borderBottomRightRadius: 3 }} />
        </div>
      )}
      <div data-hit="" onPointerDown={down} onPointerMove={move} onPointerUp={up} title="끌어서 옮기기 · 누르면 반응해요"
        style={{ cursor: 'grab', touchAction: 'none', lineHeight: 0, filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.18))' }}>
        <Bori mood={todos.length && !left ? 'happy' : 'base'} />
      </div>
    </div>
  )
}

// 임시 캐릭터(시험판용) — 둥근 찹쌀떡. 다음 단계에서 직접 넣은 그림으로 바꿀 수 있게 한다.
function Bori({ mood }) {
  const happy = mood === 'happy'
  return (
    <svg width="120" height="112" viewBox="0 0 120 112" aria-label="캐릭터">
      <ellipse cx="60" cy="106" rx="34" ry="5" fill="rgba(0,0,0,0.12)" />
      <path d="M14 70 C14 34 34 16 60 16 C86 16 106 34 106 70 C106 94 88 104 60 104 C32 104 14 94 14 70 Z" fill="#FFFFFF" stroke="#3B3B46" strokeWidth="3" />
      <path d="M54 17 C52 9 57 4 64 3 C63 9 61 14 56 18" fill="var(--accent)" stroke="#3B3B46" strokeWidth="2.4" strokeLinejoin="round" />
      <ellipse cx="36" cy="72" rx="8" ry="5" fill="#FFB3C1" opacity="0.75" />
      <ellipse cx="84" cy="72" rx="8" ry="5" fill="#FFB3C1" opacity="0.75" />
      {happy ? (
        <>
          <path d="M40 62 Q46 55 52 62" fill="none" stroke="#3B3B46" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M68 62 Q74 55 80 62" fill="none" stroke="#3B3B46" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M53 72 Q60 81 67 72 Z" fill="#E86A7E" stroke="#3B3B46" strokeWidth="2.4" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <ellipse cx="46" cy="61" rx="4.2" ry="5.2" fill="#3B3B46" />
          <ellipse cx="74" cy="61" rx="4.2" ry="5.2" fill="#3B3B46" />
          <circle cx="47.4" cy="59.2" r="1.5" fill="#FFFFFF" />
          <circle cx="75.4" cy="59.2" r="1.5" fill="#FFFFFF" />
          <path d="M54 71 Q57 75 60 71 Q63 75 66 71" fill="none" stroke="#3B3B46" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  )
}
