import React, { useMemo, useRef, useState } from 'react'
import { GREEN, INK, SUB, compute, fromISO } from '../logic.js'
import { weightClass } from '../fonts.js'
import useWindowWidth from '../useWindowWidth.js'
import GridView from './GridView.jsx'
import MonthCalendar from './MonthCalendar.jsx'
import PerfView from './PerfView.jsx'
import OvertimeView from './OvertimeView.jsx'
import TravelView from './TravelView.jsx'
import Snackbar from './Snackbar.jsx'

const NAV = [['grid', '진도표'], ['calendar', '달력'], ['perf', '수행'], ['overtime', '초근'], ['travel', '여비']]
const none = () => {}

// 지난 학기 기록 보기 — 쓰던 화면 그대로 보여 주되 고친 것은 받지 않는다(칸 너비 같은 화면 배치만 잠깐 바뀐다)
export default function PastView({ past, today, zoom, onClose }) {
  const [data, setLocal] = useState(() => ({ ...past.data, cfg: { ...past.data.cfg, dash: { today: false, progress: true, exam: true, meal: false } } }))
  const [view, setView] = useState('grid')
  const [weekOffset, setWeekOffset] = useState(0)
  const [snack, setSnack] = useState(null)
  const timer = useRef()
  const { isMobile, isCompact } = useWindowWidth()
  // 그 학기의 마지막 날에 서서 본다
  const day = data.semEnd && data.semEnd < today ? data.semEnd : today
  const at = useMemo(() => fromISO(day), [day])
  const computed = useMemo(() => compute(data, day), [data, day])

  const refuse = () => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setSnack(null), 4000)
    setSnack({ text: '지난 기록은 보기만 할 수 있습니다.', kind: 'none' })
  }
  const setData = fn => {
    const next = typeof fn === 'function' ? fn(data) : fn
    if (Object.keys(next).every(k => k === 'ui' || k === 'cfg' || next[k] === data[k])) setLocal(next)
    else refuse()
  }
  const ctx = { data, setData, setSnack: none }

  return (
    <div data-font-zoom className={'app-glass' + weightClass(data.cfg.fontWeight)}
      style={{ zoom: zoom === 1 ? undefined : zoom, minHeight: zoom === 1 ? '100vh' : 'calc(100vh / ' + zoom + ')', padding: isMobile ? '14px 14px 80px' : isCompact ? '14px 20px 48px' : '22px 40px 90px', boxSizing: 'border-box' }}>
      <div data-print="hide" style={{ maxWidth: 1320, margin: '0 auto 14px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 14px' }}>
        <div style={{ flex: '1 1 160px' }}>
          <div style={{ fontSize: isMobile ? 17 : 20, fontWeight: 800, color: INK, letterSpacing: '-0.03em' }}>{past.title}</div>
          <div style={{ fontSize: 12.5, color: SUB }}>보관한 기록입니다. 보기만 할 수 있습니다.</div>
        </div>
        <button type="button" onClick={onClose} style={{ border: 'none', borderRadius: 8, padding: '9px 16px', background: GREEN, color: '#FFFFFF', fontSize: 14, fontWeight: 700, cursor: 'pointer', flex: 'none' }}>지금으로 돌아가기</button>
        <div role="tablist" aria-label="지난 기록 화면" style={{ display: 'flex', flex: isMobile ? '1 0 100%' : 'none', background: '#E8EBEF', borderRadius: 10, padding: 3, gap: 2, boxSizing: 'border-box' }}>
          {NAV.map(([v, label]) => (
            <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)}
              style={{ flex: isMobile ? 1 : 'none', border: 'none', borderRadius: 8, padding: isMobile ? '7px 2px' : '7px 14px', cursor: 'pointer', fontSize: 13, fontWeight: view === v ? 700 : 500, background: view === v ? '#FFFFFF' : 'transparent', color: view === v ? GREEN : SUB, whiteSpace: 'nowrap' }}>{label}</button>
          ))}
        </div>
      </div>
      {view === 'grid' && <GridView {...ctx} computed={computed} today={day} go={none} goImport={none} weekOffset={weekOffset} setWeekOffset={setWeekOffset} stagger={false} fit={false} />}
      {view === 'calendar' && <MonthCalendar {...ctx} at={at} />}
      {view === 'perf' && <PerfView {...ctx} />}
      {view === 'overtime' && <OvertimeView {...ctx} at={at} />}
      {view === 'travel' && <TravelView {...ctx} at={at} />}
      <Snackbar snack={snack} setSnack={setSnack} data={data} setData={setData} />
    </div>
  )
}
