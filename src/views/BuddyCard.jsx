import React, { useEffect, useMemo, useRef, useState } from 'react'
import { GREEN, INK, SUB, FAINT, RED, DAYS, fromISO, toISO, addDays, upcomingDdays } from '../logic.js'
import { fetchMeal, fetchForecast, weatherPlace, weatherText } from '../today.js'
import { addTodo, addRepeat, toggleTodo, removeTodo, editTodo, moveTodo, isRepeatId } from '../todos.js'
import {
  mealCfgOf, patchMealCfg, charFor, fillLine, pokeLines, burstWords, defaultMeal, dateLabel, nextWeekdays, nextPreview, nextEvent,
  weatherKind, weatherSituation, mealScene, tasteOf, toggleTaste, dayTodos, todoScene, calScene, memoScene, offCard, hhmm, dayDiff,
} from '../buddy.js'
import { TODO_COLORS } from './MonthCalendar.jsx'
import BuddySettings from './BuddySettings.jsx'
import BuddyWeek from './BuddyWeek.jsx'
import baseImg from '../assets/buddy/base.svg?inline'
import happyImg from '../assets/buddy/happy.svg?inline'
import sadImg from '../assets/buddy/sad.svg?inline'

// 급식 캐릭터 카드 — 윈도우용 급식알리미를 옮긴 것. [급식 | 할 일 | 달력 | 메모] 탭과 모서리에 걸터앉은 캐릭터.
// 본 화면의 [급식] 버튼(BuddyPanel)과 바탕화면 캐릭터 창(BuddyView)이 같이 쓴다.
// 기본 그림은 글자(data:)로 넣는다 — 밖으로 꺼낸 창에서는 파일 주소로 부르면 안 나온다
const DEFAULTS = { base: baseImg, happy: happyImg, sad: sadImg }
export function charImg(set, mood = 'base') {
  const im = set.images || {}
  const own = id => { const x = id && (set.lib || []).find(l => l.id === id); return x && x.src }
  return own(im[mood]) || own(im.base) || (Object.values(im).some(own) ? own(Object.values(im).find(own)) : DEFAULTS[mood])
}
const TABS = [['meal', '급식'], ['todo', '할 일'], ['cal', '달력'], ['memo', '메모']]
const TAB_KEY = 'jindo.buddy.tab'
const readTab = () => { try { const t = localStorage.getItem(TAB_KEY); return TABS.some(x => x[0] === t) ? t : 'meal' } catch { return 'meal' } }
const todoColor = k => (TODO_COLORS.find(x => x.k === (k || '')) || TODO_COLORS[0]).c
const pick = a => a[Math.floor(Math.random() * a.length)]

// 보고 있는 날들의 급식 — { iso: { rows, err } }
export function useMeals(school, isos, nonce = 0) {
  const [st, setSt] = useState({ key: '', map: {} })
  const key = school ? school.region + school.code : ''
  const list = isos.join()
  useEffect(() => {
    if (!key) return
    let alive = true
    const put = (iso, v) => alive && setSt(o => ({ key, map: { ...(o.key === key ? o.map : {}), [iso]: v } }))
    list.split(',').forEach(iso => fetchMeal(school, iso).then(rows => put(iso, { rows: rows || [] })).catch(() => put(iso, { err: true })))
    return () => { alive = false }
  }, [key, list, nonce])
  return st.key === key ? st.map : {}
}
function useForecast(place, on) {
  const [wx, setWx] = useState(null)
  const [tick, setTick] = useState(0)
  useEffect(() => { const t = setInterval(() => setTick(x => x + 1), 30 * 60000); return () => clearInterval(t) }, [])
  useEffect(() => {
    if (!on || !place) { setWx(null); return }
    let alive = true
    fetchForecast(place).then(w => alive && setWx(w)).catch(() => {}) // 날씨가 없어도 급식은 보인다
    return () => { alive = false }
  }, [on, place && place.lat, place && place.lon, tick])
  return wx
}

export default function BuddyCard({ data, setData, closeIcon = '×', closeLabel = '닫기', onClose, onPop, onDrag, onPickSchool, saveText = '', saving = false, collapsed = false, onExpand, maxHeight = '100%' }) {
  const cfg = mealCfgOf(data)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 20000); return () => clearInterval(t) }, [])
  const today = toISO(now)
  const [tab, setTabState] = useState(readTab)
  const [page, setPage] = useState('') // '' | settings | week
  const setTab = t => { setTabState(t); setPage(''); try { localStorage.setItem(TAB_KEY, t) } catch { /* 무시 */ } }
  const [off, setOff] = useState(0) // 급식: 오늘부터 며칠 뒤
  const [todoOff, setTodoOff] = useState(0)
  const [mealPick, setMealPick] = useState({}) // 날짜별로 고른 끼니
  const [nonce, setNonce] = useState(0)
  const [poke, setPoke] = useState(null) // { line, word, at }

  const iso = toISO(addDays(fromISO(today), off))
  const todoIso = toISO(addDays(fromISO(today), todoOff))
  const meals = useMeals(data.school, [...new Set([iso, today, ...nextWeekdays(today, 2)])], nonce)
  const wx = useForecast(weatherPlace(data), cfg.weather)
  const day = meals[iso]
  const rows = (day && day.rows) || []
  const idx = Math.min(mealPick[iso] ?? defaultMeal(rows, off === 0, now), Math.max(0, rows.length - 1))
  const row = rows[idx] || null
  const dayWx = wx && wx.days[iso]
  const rain = weatherSituation(dayWx) === 'rain'
  const set = charFor(cfg, tab, rain)

  const items = useMemo(() => dayTodos(data, tab === 'todo' ? todoIso : today, today), [data, tab, todoIso, today])
  const scene = tab === 'meal' ? mealScene({ data, cfg, set, iso, today, day, row, wx: dayWx })
    : tab === 'todo' ? todoScene({ cfg, items, iso: todoIso, today, now })
      : tab === 'cal' ? calScene(cfg, items) : memoScene(cfg)
  const mood = poke ? 'happy' : scene.mood
  const comment = page === 'settings' ? '원하는 대로 바꿔 보세요. 고치면 바로 저장돼요.' : page === 'week' ? '이번 주 급식을 한눈에!' : poke ? fillLine(poke.line, scene.vars || { meal: '점심' }) : scene.comment

  // 끌어서 옮기기 / 누르면 반응
  const pokeT = useRef(null)
  useEffect(() => () => clearTimeout(pokeT.current), [])
  const doPoke = () => {
    clearTimeout(pokeT.current)
    const opts = pokeLines(set, cfg.tone)
    setPoke(p => ({ line: pick(opts.length > 1 && p ? opts.filter(x => x !== p.line) : opts), word: pick(burstWords(set, cfg.tone)), at: Date.now() }))
    pokeT.current = setTimeout(() => setPoke(null), 3500)
  }
  const drag = useRef(null)
  const grip = onTap => ({
    onPointerDown: e => { if (e.target.closest('button, input, textarea')) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.screenX, y: e.screenY, moved: false } },
    onPointerMove: e => {
      const d = drag.current
      if (!d) return
      const dx = e.screenX - d.x, dy = e.screenY - d.y
      if (!d.moved && Math.abs(dx) + Math.abs(dy) < 5) return
      d.moved = true; d.x = e.screenX; d.y = e.screenY
      if (onDrag) onDrag(dx, dy)
    },
    onPointerUp: () => { const d = drag.current; drag.current = null; if (d && !d.moved && onTap) onTap() },
    onPointerCancel: () => { drag.current = null },
    style: onDrag ? { cursor: 'grab', touchAction: 'none' } : undefined,
  })
  const tapChar = () => { if (collapsed && onExpand) onExpand(); else doPoke() }
  const g = grip(tapChar)
  const bigChar = (
    <div data-hit="" role="button" tabIndex={0} aria-label={set.name + (collapsed ? ' 펼치기' : ' 누르기')} {...g}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapChar() } }}
      className={'bd-char' + (poke ? ' bd-hop' : '')}
      style={{ ...(g.style || { cursor: 'pointer' }), position: collapsed ? 'relative' : 'absolute' }}>
      {/* 그림과 말풍선의 key 가 같으면 누를 때마다 옛 그림이 지워지지 않고 쌓인다 */}
      <img key={'img' + (poke ? poke.at : 0)} src={charImg(set, mood)} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'contain', objectPosition: 'bottom', display: 'block', pointerEvents: 'none' }} />
      {poke && <Burst key={'burst' + poke.at} text={poke.word} />}
    </div>
  )
  if (collapsed) return <div style={{ display: 'flex', justifyContent: 'flex-end' }}>{bigChar}</div>

  return (
    <div data-hit="" className="bd-card" style={{ position: 'relative', display: 'flex', flexDirection: 'column', maxHeight, minHeight: 0, boxSizing: 'border-box' }}>
      <div {...grip()} className="bd-head">
        <img src={charImg(set, mood)} alt="" draggable={false} style={{ width: 46, height: 46, objectFit: 'contain', flex: 'none' }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 11.5, color: GREEN }}>{set.name}</div>
          <div aria-live="polite" style={{ fontSize: 13.5, fontWeight: 700, color: INK, lineHeight: 1.45, wordBreak: 'keep-all', overflowWrap: 'anywhere' }}>{comment}</div>
        </div>
        <div style={{ display: 'flex', gap: 5, flex: 'none', alignSelf: 'flex-start' }}>
          {onPop && <button type="button" className="bd-ic" aria-label="바탕화면으로 꺼내기" title="바탕화면으로 꺼내기 (다른 창 위에 늘 떠 있어요)" onClick={onPop}><Ic d={POP} /></button>}
          <button type="button" className="bd-ic" aria-label="급식 캐릭터 설정" title="급식 캐릭터 설정" aria-pressed={page === 'settings'} onClick={() => setPage(page === 'settings' ? '' : 'settings')}><Ic d={GEAR} /></button>
          {onClose && <button type="button" className="bd-ic" aria-label={closeLabel} title={closeLabel} onClick={onClose} style={{ fontSize: 18, lineHeight: 1 }}>{closeIcon}</button>}
        </div>
      </div>
      <div role="tablist" aria-label="급식 캐릭터 화면" className="bd-tabs">
        {TABS.map(([k, n]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k && page !== 'settings'} onClick={() => setTab(k)}><Ic d={TAB_ICON[k]} size={17} />{n}</button>
        ))}
      </div>
      <div className="bd-body soft-scroll">
        {page === 'settings' ? <BuddySettings data={data} setData={setData} onPickSchool={onPickSchool} onDone={() => setPage('')} />
          : page === 'week' ? <BuddyWeek data={data} cfg={cfg} today={today} onBack={() => setPage('')} />
            : tab === 'meal' ? <MealTab {...{ data, setData, cfg, iso, today, now, off, setOff, day, rows, idx, row, wx, dayWx, meals, onPickSchool }} pickMeal={i => setMealPick(p => ({ ...p, [iso]: i }))} retry={() => setNonce(n => n + 1)} onWeek={() => setPage('week')} />
              : tab === 'todo' ? <TodoTab {...{ data, setData, cfg, items, today, now }} iso={todoIso} off={todoOff} setOff={setTodoOff} />
                : tab === 'cal' ? <CalTab data={data} today={today} onDay={d => { setTodoOff(dayDiff(d, today)); setTab('todo') }} />
                  : <MemoTab data={data} setData={setData} />}
        <div className="bd-foot">{saveText && <><span style={{ width: 6, height: 6, borderRadius: '50%', background: saving ? '#F0A020' : '#37B24D' }} />{saveText}</>}</div>
      </div>
      {page !== 'settings' && bigChar}
    </div>
  )
}

// 눌렀을 때 옆에 뜨는 작은 말풍선 — 급식알리미(render.go burstBubble)의 모양 그대로.
// 둥근 네모(슈퍼타원)에 살짝 흔들림을 준 손그림 느낌이고, 글자마다 조금씩 다르게 생긴다
let measure = null
function burstLines(text) {
  measure = measure || document.createElement('canvas').getContext('2d')
  measure.font = '700 12.5px ' + getComputedStyle(document.body).fontFamily
  const w = s => measure.measureText(s).width, max = 84
  const out = []
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = out.length - 1
    if (last >= 0 && w(out[last] + ' ' + word) <= max) { out[last] += ' ' + word; continue }
    let cur = ''
    for (const ch of word) { if (cur && w(cur + ch) > max) { out.push(cur); cur = '' } cur += ch }
    out.push(cur)
  }
  const lines = out.length > 2 ? [out[0], out.slice(1).join(' ')] : out
  if (lines[1] && w(lines[1]) > max) { let s = lines[1]; while (s && w(s + '…') > max) s = s.slice(0, -1); lines[1] = s + '…' }
  return { lines, width: Math.max(0, ...lines.map(w)) }
}
function Burst({ text }) {
  const { lines, width } = useMemo(() => burstLines(text), [text])
  const contentH = lines.length * 16, a = Math.max(width / 2 + 15, 26), b = contentH / 2 + 10
  const seed = [...text].reduce((n, c) => n + c.codePointAt(0), 0)
  const shape = (ra, rb, dx = 0, dy = 0) => Array.from({ length: 72 }, (_, i) => {
    const th = i / 72 * 2 * Math.PI, co = Math.cos(th), si = Math.sin(th), e = 2 / 3.2
    const k = 1 + 0.018 * Math.sin(3 * th + seed) + 0.012 * Math.sin(5 * th + seed * 0.7)
    return (dx + Math.sign(co) * Math.abs(co) ** e * ra * k).toFixed(1) + ',' + (dy + Math.sign(si) * Math.abs(si) ** e * rb * k).toFixed(1)
  }).join(' ')
  return (
    <svg className="bd-burst" width="1" height="1" aria-hidden="true">
      <g className="bd-burst-in">
        <polygon points={shape(a + 1, b + 1, 1.5, 2.5)} fill="rgba(0,0,0,0.10)" />
        <polygon points={shape(a, b)} fill="#2E2A28" />
        <polygon points={shape(a - 2.3, b - 2.3)} fill="#FFFFFF" />
      </g>
      <g className="bd-burst-t">{lines.map((l, i) => <text key={i} x="0" y={-contentH / 2 + 12.5 + i * 16} textAnchor="middle" fill="#2E2A28" fontSize="12.5" fontWeight="700">{l}</text>)}</g>
    </svg>
  )
}

const Arrow = ({ dir, onClick, label }) => <button type="button" className="bd-arrow" aria-label={label} onClick={onClick}>{dir < 0 ? '‹' : '›'}</button>
const Pill = ({ children, ...p }) => <button type="button" className="bd-pill" {...p}>{children}</button>

function MealTab({ data, setData, cfg, iso, today, now, off, setOff, day, rows, idx, row, pickMeal, wx, dayWx, meals, retry, onWeek, onPickSchool }) {
  const [sel, setSel] = useState('')
  useEffect(() => setSel(''), [iso, idx])
  const shift = n => setOff(o => Math.max(-7, Math.min(14, o + n)))
  const ev = nextEvent(data, today)
  const next = off === 0 ? nextPreview(meals, today, now) : null
  const cur = off === 0 && wx && wx.now
  return (
    <>
      <div className="bd-row">
        <Arrow dir={-1} label="전날 급식" onClick={() => shift(-1)} />
        <b style={{ fontSize: 14 }}>{dateLabel(iso)}</b>
        <Arrow dir={1} label="다음 날 급식" onClick={() => shift(1)} />
        {off !== 0 && <Pill onClick={() => setOff(0)}>오늘로</Pill>}
        <span style={{ flex: 1 }} />
        {rows.map((r, i) => <button key={r.meal} type="button" aria-pressed={i === idx} onClick={() => pickMeal(i)} className="bd-kind">{r.meal}</button>)}
      </div>
      {dayWx && (
        <div className="bd-row" style={{ marginTop: 6, gap: 7, fontSize: 13 }}>
          <WxIcon kind={weatherKind(cur ? cur.code : dayWx.code)} />
          <b>{cur ? cur.temp + '° ' + weatherText(cur.code) : weatherText(dayWx.code)}</b>
          <span style={{ color: SUB, fontSize: 12 }}>{dayWx.max}° / {dayWx.min}°{dayWx.rain != null && ' · 비 ' + dayWx.rain + '%'}</span>
        </div>
      )}
      {ev && <div className="bd-event"><i />{ev.tag} · {ev.name}</div>}
      <div className="bd-menu">
        {!data.school ? <div className="bd-empty">학교를 고르면 급식이 나와요.{onPickSchool && <div style={{ marginTop: 8 }}><Pill onClick={onPickSchool}>학교 고르기</Pill></div>}</div>
          : !day ? <div className="bd-empty">급식 불러오는 중…</div>
            : day.err ? <div className="bd-empty">급식을 못 불러왔어요. <Pill onClick={retry}>다시 시도</Pill></div>
              : !row ? <div className="bd-empty">급식이 없는 날이에요.</div>
                : row.dishes.map((d, i) => {
                  const t = tasteOf(d, cfg)
                  const act = like => { setData(x => patchMealCfg(x, toggleTaste(mealCfgOf(x), d.name, like))); setSel('') }
                  return (
                    <div key={i} className={'bd-dish' + (sel === d.name ? ' on' : '')} onClick={() => setSel(sel === d.name ? '' : d.name)}>
                      <span style={{ flex: 1, minWidth: 0, fontWeight: t.liked || t.al ? 700 : 400, color: t.al ? RED : t.disliked ? FAINT : INK }}>
                        {t.liked && <span style={{ color: '#E8638C' }}>♥ </span>}{d.name}
                        {t.al && <span style={{ fontSize: 11, marginLeft: 5 }}>{t.al}</span>}
                      </span>
                      <span className="bd-acts" onClick={e => e.stopPropagation()}>
                        <button type="button" aria-label={d.name + ' 좋아하는 메뉴'} aria-pressed={t.liked} onClick={() => act(true)} style={{ color: '#E8638C' }}>♥</button>
                        <button type="button" aria-label={d.name + ' 싫어하는 메뉴'} aria-pressed={t.disliked} onClick={() => act(false)}>×</button>
                      </span>
                    </div>
                  )
                })}
      </div>
      {row && row.cal && <div style={{ textAlign: 'right', fontSize: 11.5, color: FAINT, marginTop: 4 }}>{row.cal.replace(/\s*Kcal/i, ' kcal')}</div>}
      {next && <div style={{ marginTop: 8, fontSize: 12, color: SUB, lineHeight: 1.5, wordBreak: 'keep-all' }}><b style={{ color: GREEN }}>{next.label}</b> {next.text}</div>}
      {data.school && <div style={{ marginTop: 8 }}><Pill onClick={onWeek}>이번 주 급식표</Pill></div>}
    </>
  )
}

function TodoTab({ data, setData, cfg, items, iso, today, now, off, setOff }) {
  const [sel, setSel] = useState('')
  const [edit, setEdit] = useState(null) // { key, text }
  const [ask, setAsk] = useState('') // 반복 지우기 묻는 줄
  const [draft, setDraft] = useState('')
  const [kind, setKind] = useState('')
  useEffect(() => { setSel(''); setEdit(null); setAsk('') }, [iso])
  const d = fromISO(iso)
  const done = items.filter(t => t.done).length
  const offc = off === 0 ? offCard(data, cfg, today, now) : null
  const cards = [...upcomingDdays(data, today).slice(0, offc ? 1 : 2).map(x => ({ small: x.name, big: x.days ? 'D-' + x.days : 'D-DAY' })), ...(offc ? [offc] : [])]
  const add = e => {
    e.preventDefault()
    const v = draft.trim()
    if (!v) return
    setData(x => (kind ? addRepeat(x, iso, v, kind) : addTodo(x, iso, v)))
    setDraft(''); setKind('')
  }
  const commit = t => { if (edit) { const v = edit.text; setData(x => editTodo(x, t.from, t.id, v)); setEdit(null) } }
  const remove = (t, mode) => { setData(x => removeTodo(x, t.from, t.id, mode)); setAsk(''); setSel('') }
  return (
    <>
      {cards.length > 0 && (
        <div style={{ display: 'flex', gap: 7, marginBottom: 10 }}>
          {cards.map((c, i) => <div key={i} className="bd-dcard"><div>{c.small}</div><b>{c.big}</b></div>)}
        </div>
      )}
      <div className="bd-row">
        <b style={{ fontSize: 14.5 }}>{d.getMonth() + 1}월 {d.getDate()}일 ({DAYS[d.getDay()]})</b>
        {off === 0 ? <span className="bd-pill" style={{ cursor: 'default' }}>오늘</span> : <Pill onClick={() => setOff(0)}>오늘로</Pill>}
        <span style={{ flex: 1 }} />
        <Arrow dir={-1} label="전날 할 일" onClick={() => setOff(o => o - 1)} />
        <Arrow dir={1} label="다음 날 할 일" onClick={() => setOff(o => o + 1)} />
      </div>
      {items.length > 0 && (
        <>
          <div style={{ fontSize: 11.5, color: FAINT, marginTop: 6 }}>{items.length}개 중 {done}개 완료</div>
          <div className="bd-bar"><div style={{ width: done / items.length * 100 + '%' }} /></div>
        </>
      )}
      <div style={{ margin: '6px -6px 0' }}>
        {!items.length && <div className="bd-empty" style={{ padding: '14px 6px' }}>적어 둔 할 일이 없어요.</div>}
        {items.map(t => {
          const key = t.from + '|' + t.id
          const rep = isRepeatId(t.id)
          return (
            <React.Fragment key={key}>
              <div className={'bd-todo' + (sel === key ? ' on' : '')}>
                <button type="button" role="checkbox" aria-checked={t.done} aria-label={t.text + (t.done ? ' 완료 취소' : ' 완료')} className="bd-check" onClick={() => setData(x => toggleTodo(x, t.from, t.id))}>{t.done && '★'}</button>
                {edit && edit.key === key ? (
                  <input autoFocus aria-label="할 일 고치기" value={edit.text} className="bd-input" style={{ flex: 1, padding: '3px 7px' }}
                    onChange={e => setEdit({ key, text: e.target.value })} onBlur={() => commit(t)}
                    onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); commit(t) } if (e.key === 'Escape') { e.stopPropagation(); setEdit(null) } }} />
                ) : (
                  <>
                    <span className="bd-text" onClick={() => setSel(sel === key ? '' : key)} onDoubleClick={() => setEdit({ key, text: t.text })}
                      style={{ color: t.done ? FAINT : todoColor(t.color), fontWeight: t.color && !t.done ? 700 : 400, textDecoration: t.done ? 'line-through' : 'none' }}>
                      {t.show}{rep && <small>반복</small>}{t.late && <small>{t.from.slice(5).replace('-', '.')}부터</small>}
                    </span>
                    {t.min != null && <span className="bd-time">{hhmm(t.min)}</span>}
                    <span className="bd-acts">
                      {!rep && !t.done && <button type="button" title={t.late ? '오늘로 옮기기' : '다음 날로 미루기'} aria-label={t.text + (t.late ? ' 오늘로 옮기기' : ' 다음 날로 미루기')} onClick={() => { setData(x => moveTodo(x, t.from, t.id, t.late ? today : toISO(addDays(d, 1)))); setSel('') }}>»</button>}
                      <button type="button" title="고치기" aria-label={t.text + ' 고치기'} onClick={() => setEdit({ key, text: t.text })}><Ic d={PEN} size={13} /></button>
                      <button type="button" title="지우기" aria-label={t.text + ' 지우기'} onClick={() => (rep ? setAsk(key) : remove(t))}><Ic d={TRASH} size={13} /></button>
                    </span>
                  </>
                )}
              </div>
              {ask === key && (
                <div className="bd-row" style={{ padding: '4px 8px 8px 34px', flexWrap: 'wrap' }}>
                  <Pill onClick={() => remove(t, 'one')}>이 날만 지우기</Pill><Pill onClick={() => remove(t, 'rest')}>이 날부터 끝내기</Pill><Pill onClick={() => setAsk('')}>취소</Pill>
                </div>
              )}
            </React.Fragment>
          )
        })}
      </div>
      <form onSubmit={add} style={{ display: 'flex', gap: 6, marginTop: 8 }}>
        <select aria-label="반복" value={kind} onChange={e => setKind(e.target.value)} className="bd-input" style={{ width: 74, flex: 'none', padding: '6px 4px' }}>
          <option value="">한 번</option><option value="daily">평일 매일</option><option value="weekly">매주 {DAYS[d.getDay()]}요일</option><option value="monthly">매달 {d.getDate()}일</option>
        </select>
        <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="할 일 적기" aria-label="할 일 적기" className="bd-input" style={{ flex: 1 }} />
        <button type="submit" className="bd-add">추가</button>
      </form>
    </>
  )
}

function CalTab({ data, today, onDay }) {
  const [off, setOff] = useState(0)
  const t = fromISO(today)
  const first = new Date(t.getFullYear(), t.getMonth() + off, 1)
  const days = useMemo(() => {
    const out = []
    for (let d = new Date(first); d.getMonth() === first.getMonth(); d = addDays(d, 1)) {
      const iso = toISO(d), list = dayTodos(data, iso, today)
      out.push({ iso, n: d.getDate(), dow: d.getDay(), total: list.length, left: list.filter(x => !x.done).length })
    }
    return out
  }, [data, today, off])
  return (
    <>
      <div className="bd-row">
        <b style={{ fontSize: 15 }}>{first.getFullYear()}년 {first.getMonth() + 1}월</b>
        <span style={{ flex: 1 }} />
        <Arrow dir={-1} label="이전 달" onClick={() => setOff(o => o - 1)} />
        <Pill onClick={() => setOff(0)}>이번 달</Pill>
        <Arrow dir={1} label="다음 달" onClick={() => setOff(o => o + 1)} />
      </div>
      <div className="bd-cal">
        {[...DAYS].map((w, i) => <span key={w} style={{ color: i ? (i === 6 ? GREEN : FAINT) : RED, fontSize: 11 }}>{w}</span>)}
        {Array.from({ length: first.getDay() }, (_, i) => <span key={'x' + i} />)}
        {days.map(c => (
          <button key={c.iso} type="button" className={c.iso === today ? 'on' : ''} onClick={() => onDay(c.iso)} aria-label={c.n + '일' + (c.total ? (c.left ? ' 남은 할 일 ' + c.left + '개' : ' 할 일 모두 완료') : '')}
            style={{ color: c.iso === today ? '#FFFFFF' : c.dow === 0 ? RED : c.dow === 6 ? GREEN : INK }}>
            {c.n}<small>{c.total ? (c.left ? '☆' + c.left : '★') : ''}</small>
          </button>
        ))}
      </div>
      <div style={{ textAlign: 'center', fontSize: 11, color: FAINT, marginTop: 6 }}>☆ 남은 할 일　★ 모두 완료</div>
    </>
  )
}

function MemoTab({ data, setData }) {
  const saved = data.memoPad || ''
  const [text, setText] = useState(saved)
  const ref = useRef({ text: saved, saved, timer: null })
  const flush = () => {
    const r = ref.current
    clearTimeout(r.timer); r.timer = null
    if (r.text !== r.saved) { const v = r.text; r.saved = v; setData(d => ({ ...d, memoPad: v })) }
  }
  // 다른 기기에서 고친 메모를 따라온다 — 여기서 적는 중이면 건드리지 않는다
  useEffect(() => {
    const r = ref.current
    if (r.timer || saved === r.saved) return
    r.saved = saved; r.text = saved; setText(saved)
  }, [saved])
  useEffect(() => () => flush(), [])
  const change = e => {
    const r = ref.current
    r.text = e.target.value; setText(r.text)
    clearTimeout(r.timer); r.timer = setTimeout(flush, 700)
  }
  return (
    <>
      <div className="bd-row"><b style={{ fontSize: 14.5 }}>메모장</b><span style={{ flex: 1 }} /><span style={{ fontSize: 11.5, color: FAINT }}>{[...text].length}자</span></div>
      <textarea value={text} onChange={change} onBlur={flush} aria-label="메모" placeholder="여기에 적어 두세요. 저절로 저장돼요." className="bd-input" style={{ marginTop: 8, width: '100%', height: 210, resize: 'vertical', lineHeight: 1.6, padding: '10px 12px' }} />
    </>
  )
}

// ---- 아이콘 ----
export function Ic({ d, size = 15 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}>{d}</svg>
}
const POP = <><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" /></>
const PEN = <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
const TRASH = <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
const GEAR = <><circle cx="12" cy="12" r="4.6" strokeWidth="3.2" />{[0, 1, 2, 3, 4, 5, 6, 7].map(k => <path key={k} d="M18.2 12h2.4" strokeWidth="3.2" transform={'rotate(' + k * 45 + ' 12 12)'} />)}</>
export const BOWL = <g transform="translate(12 12) scale(1.6)" fill="currentColor" stroke="none"><path opacity=".45" d="M-4.6-.2a4.6 4.2 0 0 1 9.2 0z" /><path d="M-6.6.6a6.6 5 0 0 0 13.2 0z" /><rect x="-2.4" y="5" width="4.8" height="1.6" rx=".8" /></g>
const TAB_ICON = {
  meal: BOWL,
  todo: <g transform="translate(12 12) scale(1.6)" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="-5.75" y="-5.75" width="11.5" height="11.5" rx="2.9" /><path d="M-2.8.2l2 2 3.6-4" strokeWidth="1.7" /></g>,
  cal: <g transform="translate(12 12) scale(1.6)" fill="currentColor" stroke="none"><path fillRule="evenodd" d="M-3.9-5.5h7.8a2.6 2.6 0 0 1 2.6 2.6v6.8a2.6 2.6 0 0 1-2.6 2.6h-7.8a2.6 2.6 0 0 1-2.6-2.6v-6.8a2.6 2.6 0 0 1 2.6-2.6zM-5-1.5v5.2a1.4 1.4 0 0 0 1.4 1.4h7.2a1.4 1.4 0 0 0 1.4-1.4v-5.2z" /><rect x="-3.8" y="-7.4" width="1.6" height="3.4" rx=".8" /><rect x="2.2" y="-7.4" width="1.6" height="3.4" rx=".8" /></g>,
  memo: <g transform="translate(12 12) scale(1.6)" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="-4.75" y="-6.25" width="9.5" height="12.5" rx="1.9" /><path d="M-2.2-2.6h4.4M-2.2 0h4.4M-2.2 2.6h2.6" strokeWidth="1.3" /></g>,
}
const CLOUD = 'M7 18a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17 9.6 4.2 4.2 0 0 1 17 18z'
function WxIcon({ kind }) {
  const sun = kind === 'sun' || kind === 'partly'
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none' }} strokeLinecap="round" strokeWidth="1.6">
      {sun && <g stroke="#F0A020" fill="#FFD15C" transform={kind === 'partly' ? 'translate(-3 -3) scale(.85)' : ''}><circle cx="12" cy="12" r="4.4" /><path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M18.4 5.6l-1.7 1.7M7.3 16.7l-1.7 1.7" /></g>}
      {kind !== 'sun' && <path d={CLOUD} transform={kind === 'partly' || kind === 'cloud' ? 'translate(1 2)' : 'translate(0 -3)'} fill="#EEF2F6" stroke="#8B95A1" />}
      {kind === 'rain' && <path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3" stroke="#3B8FD8" fill="none" />}
      {kind === 'snow' && <path d="M8 19.5h.01M12 21h.01M16 19.5h.01" stroke="#6BB2E8" strokeWidth="3" />}
      {kind === 'thunder' && <path d="M13 15l-3 4h4l-2 3.5" stroke="#F0A020" fill="none" />}
      {kind === 'fog' && <path d="M5 18.5h14M7 21.5h10" stroke="#8B95A1" />}
    </svg>
  )
}
