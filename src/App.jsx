import React, { useEffect, useMemo, useRef, useState } from 'react'
import { loadData, saveData } from './storage.js'
import { compute, toISO, fromISO, DAYS, GREEN, SUB, CHIP_BTN } from './logic.js'
import GridView from './views/GridView.jsx'
import ImportView from './views/ImportView.jsx'
import SettingsModal from './views/SettingsModal.jsx'
import SchoolCalendarModal from './views/SchoolCalendarModal.jsx'
import ScheduleGuideModal from './views/ScheduleGuideModal.jsx'
import SetupGuideModal from './views/SetupGuideModal.jsx'
import SetupView from './views/SetupView.jsx'
import HomeroomView from './views/HomeroomView.jsx'
import MonthCalendar from './views/MonthCalendar.jsx'
import OvertimeView from './views/OvertimeView.jsx'
import TravelView from './views/TravelView.jsx'
import { loadPapers, urgentCount, watchPapers } from './papers.js'
import ClipsView from './views/ClipsView.jsx'
import PerfView from './views/PerfView.jsx'
import useNotifier from './useNotifier.js'
import { applyFont, weightClass } from './fonts.js'
import { applyTheme } from './theme.js'
import WidgetView from './views/WidgetView.jsx'
import BuddyPanel, { BuddyPop } from './views/BuddyPanel.jsx'
import { Ic, BOWL } from './views/BuddyCard.jsx'
import { createRoot } from 'react-dom/client'
import Snackbar from './views/Snackbar.jsx'
import useWindowWidth from './useWindowWidth.js'
import useToday from './useToday.js'
import useCloudSync from './useCloudSync.js'
import PastView from './views/PastView.jsx'
import { openArchive, startTerm, termGuessed, termLabel, termOf, nextTerm } from './years.js'
import { SyncButton, SyncModal, SyncConflictModal } from './views/SyncPanel.jsx'

export default function App() {
  const [data, setData] = useState(loadData)
  const saveFailed = useRef(false)
  useEffect(() => {
    try { saveData(data); saveFailed.current = false } catch (e) {
      console.warn(e)
      if (saveFailed.current) return // 글자마다 알리지 않는다
      saveFailed.current = true
      setSnack({ text: '이 브라우저에 저장하지 못했습니다(저장 공간이 꽉 찼을 수 있습니다). 설정 › 데이터에서 파일로 저장해 두세요.', kind: 'none', ms: 15000 })
    }
  }, [data])
  const sync = useCloudSync(data, setData)
  useNotifier(data)
  const [papers, setPapers] = useState(loadPapers)
  useEffect(() => watchPapers(setPapers), [])
  useEffect(() => { applyFont(data.cfg.font) }, [data.cfg.font])
  useEffect(() => { applyTheme(data.cfg.theme) }, [data.cfg.theme])
  // 위젯 창 등 다른 창에서 고친 내용을 따라온다(같은 브라우저 저장소)
  useEffect(() => {
    const on = e => { if (e.key === 'jindo.data.v1' && e.newValue) setData(loadData()) }
    window.addEventListener('storage', on)
    return () => window.removeEventListener('storage', on)
  }, [])
  const [syncOpen, setSyncOpen] = useState(false)
  const [mealOpen, setMealOpen] = useState(false) // [급식] 캐릭터

  // 위젯 — 크롬·엣지의 「항상 위 작은 창」(문서 PIP)으로 띄운다. 설치 없이 이 창의 데이터를 그대로 쓴다.
  // 지원하지 않는 브라우저는 #widget 을 작은 새 창으로 연다(항상 위는 아님).
  // 급식 캐릭터도 같은 방법으로 진도계획표 창 밖에 꺼낸다. 브라우저가 한 번에 하나만 허락하므로 새로 열면 앞의 것은 닫힌다.
  const pipRef = useRef(null) // { win, root, kind: 'widget' | 'buddy' }
  const [pipKind, setPipKind] = useState('')
  const pipFail = useRef(false)
  const openPip = async (kind, size, title) => {
    if (pipRef.current && pipRef.current.kind === kind) { try { pipRef.current.win.focus() } catch { /* 무시 */ } return true }
    // 위젯 프로그램 안에서는 이 기능이 이름만 있고 창이 안 열린다 — 그런 곳에서는 보통 작은 새 창으로 연다(항상 위는 아님)
    const popup = () => {
      const w = window.open(location.pathname + '#' + kind, 'jindo-' + kind, 'popup,width=' + size.width + ',height=' + size.height)
      if (w) w.focus()
      else setSnack({ text: '창이 막혔습니다. 주소창의 팝업 차단을 풀고 한 번 더 눌러 주세요.', kind: 'none' })
      return !!w
    }
    if (window.jindoDesktop || pipFail.current || !('documentPictureInPicture' in window)) return popup()
    let win
    try { win = await window.documentPictureInPicture.requestWindow(size) } catch (e) {
      console.error(e)
      pipFail.current = true // 다음부터는 바로 새 창으로
      return popup()
    }
    try {
      // 이 창의 스타일을 옮긴다
      for (const ss of [...document.styleSheets]) {
        try {
          const st = win.document.createElement('style')
          st.textContent = [...ss.cssRules].map(r => r.cssText).join('\n')
          win.document.head.appendChild(st)
        } catch {
          if (ss.href) { const l = win.document.createElement('link'); l.rel = 'stylesheet'; l.href = ss.href; win.document.head.appendChild(l) }
        }
      }
      win.document.title = title
      win.document.body.style.margin = '0'
      const host = win.document.createElement('div')
      win.document.body.appendChild(host)
      const me = { win, root: createRoot(host), kind }
      pipRef.current = me
      setPipKind(kind)
      win.addEventListener('pagehide', () => {
        if (pipRef.current === me) { pipRef.current = null; setPipKind('') }
        setTimeout(() => me.root.unmount(), 0)
      })
      return true
    } catch (e) {
      console.error(e)
      try { win.close() } catch { /* 무시 */ }
      setSnack({ text: '창을 꺼내지 못했습니다. (' + (e && e.name) + ')', kind: 'none' })
      return false
    }
  }
  const openWidget = () => openPip('widget', { width: 920, height: 640 }, '진도계획표 위젯')
  const popBuddy = async () => { if (await openPip('buddy', { width: 330, height: 640 }, '급식')) setMealOpen(false) }
  // 이 창의 데이터가 바뀔 때마다 꺼낸 창도 다시 그린다
  useEffect(() => {
    const p = pipRef.current
    if (!p) return
    p.root.render(p.kind === 'buddy'
      ? <BuddyPop data={data} setData={setData} sync={sync} onPickSchool={() => { window.focus(); setSettingsOpen(true) }} />
      : <WidgetView shared={{ data, setData, onOpenMain: () => window.focus() }} />)
  }, [data, pipKind, sync.status, sync.lastSaved, sync.user])
  // 인쇄 배율은 CSS가 body 속성을 보고 정한다
  useEffect(() => {
    document.body.dataset.printScale = data.cfg.printScale || 'l'
  }, [data.cfg.printScale])

  const { isMobile, isCompact, width: winW, height: winH } = useWindowWidth()
  const [view, setView] = useState(() => (loadData().setupDone ? 'grid' : 'setup'))
  // 방학에 다음 학기를 미리 준비해 두었으면 학기 첫 주부터 보여 준다
  const firstWeek = d => { const t = new Date(), s = d.semStart && fromISO(d.semStart); const mon = x => new Date(x.getFullYear(), x.getMonth(), x.getDate() - ((x.getDay() + 6) % 7) + (x.getDay() % 6 ? 0 : 7)); return s && s > t && Object.keys(d.pattern).length ? Math.max(0, Math.round((mon(s) - mon(t)) / 604800000)) : 0 }
  const [weekOffset, setWeekOffset] = useState(() => firstWeek(data))
  const [importKind, setImportKind] = useState('timetable')
  const [stagger, setStagger] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false) // false | true | 처음 펼칠 칸 이름
  const [past, setPast] = useState(null) // 보고 있는 지난 학기 기록 { title, data }
  const [schoolOpen, setSchoolOpen] = useState(false)
  // 처음 시작할 때 학사일정 넣는 길을 먼저 안내한다.
  // 이미 일정이 있거나 한 번 본 뒤라면 뜨지 않는다.
  const [schedGuideOpen, setSchedGuideOpen] = useState(
    () => !data.setupDone && !data.schedIntroSeen && !data.events.length
  )
  const [setupGuideOpen, setSetupGuideOpen] = useState(false) // 학기 확인 + 시간표 데모 안내
  const [printing, setPrinting] = useState(false)

  useEffect(() => {
    const on = () => setPrinting(true)
    const off = () => setPrinting(false)
    window.addEventListener('beforeprint', on)
    window.addEventListener('afterprint', off)
    return () => {
      window.removeEventListener('beforeprint', on)
      window.removeEventListener('afterprint', off)
    }
  }, [])
  const [snack, setSnackState] = useState(null)
  const snackT = useRef()

  const today = useToday()
  const todayD = fromISO(today)
  const todayLabel = todayD.getMonth() + 1 + '.' + todayD.getDate() + ' ' + DAYS[todayD.getDay()] + '요일'
  const computed = useMemo(() => compute(data, today), [data, today])

  const patch = p => setData(d => ({ ...d, ...p }))
  const setSnack = sn => {
    clearTimeout(snackT.current)
    // 달력을 연달아 칠할 때처럼 자주 뜨는 알림은 짧게 (sn.ms)
    if (sn) snackT.current = setTimeout(() => setSnackState(null), sn.ms || 9000)
    setSnackState(sn)
  }

  const go = v => setView(v)
  const goImport = kind => {
    setImportKind(kind)
    setView('import')
  }

  const openSchools = () => setSchoolOpen(true)

  // 안내는 한 번이면 된다 — 닫든 검색으로 넘어가든 다시 뜨지 않게 표시해 둔다
  const closeSchedGuide = () => {
    setSchedGuideOpen(false)
    setData(d => ({ ...d, schedIntroSeen: true }))
  }

  // 화면 전환: 진도표 · 달력 · 담임
  const urgent = urgentCount(papers, data, today) // 기한이 다 된 출결 서류 — 폰에서만 생긴다
  const roomW = winW / (data.cfg.fontScale || 1) // 글씨를 키우면 들어갈 자리가 그만큼 줄어든다
  const tight = roomW < 320
  const navBelow = roomW < 1000 // 좁은 창에서는 메뉴가 위쪽 줄에 다 안 들어가 아래 줄로 내린다
  const NAV = [['grid', '진도표'], ['calendar', '달력'], ['perf', '수행'], ['homeroom', '담임'], ['overtime', '초근'], ['travel', '여비'], ['clips', '모음']]
  const nav = view !== 'setup' && data.setupDone ? (
    <div role="tablist" aria-label="화면" style={{ display: 'flex', background: '#E8EBEF', borderRadius: 10, padding: 3, gap: 2, flex: isMobile ? 1 : 'none', flexWrap: tight ? 'wrap' : 'nowrap', minWidth: 0 }}>
      {NAV.map(([v, label]) => {
        const on = view === v || (v === 'grid' && view === 'import')
        return (
          <button
            key={v}
            role="tab"
            aria-selected={on}
            onClick={() => go(v)}
            style={{
              flex: isMobile ? '1 1 auto' : 'none', border: 'none', borderRadius: 8, padding: isMobile ? (roomW < 360 ? '6px 1px' : '6px 4px') : '6px 14px', cursor: 'pointer', fontSize: 13, fontWeight: on ? 700 : 500, whiteSpace: 'nowrap',
              background: on ? '#FFFFFF' : 'transparent', color: on ? GREEN : SUB, boxShadow: on ? '0 1px 2px rgba(26,26,26,0.12)' : 'none',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5,
            }}
          >
            {roomW >= 1200 && <NavIcon v={v} />}
            {label}
            {v === 'homeroom' && urgent > 0 && <span role="img" aria-label={'기한이 다 된 출결 서류 ' + urgent + '건'} style={{ width: 6, height: 6, borderRadius: '50%', background: '#E03131', flex: 'none', marginLeft: -3, alignSelf: 'flex-start' }} />}
          </button>
        )
      })}
    </div>
  ) : null

  // 윈도우 위젯 프로그램 안이면 바탕화면 캐릭터를 바로 띄우고, 이미 밖으로 꺼냈으면 그 창을 앞으로
  const toggleMeal = () => {
    const desk = window.jindoDesktop
    if (desk && desk.showBuddy) desk.showBuddy()
    else if (pipKind === 'buddy') popBuddy()
    else setMealOpen(o => !o)
  }
  // [급식] — PC는 위쪽 버튼 줄, 휴대폰은 화면 탭 옆(위쪽 줄은 좁아서 연동·설정이 밀려난다)
  const mealBtn = view !== 'setup' && data.setupDone ? (
    <button onClick={toggleMeal} aria-expanded={mealOpen || pipKind === 'buddy'} title="오늘 급식·할 일·메모를 알려 주는 캐릭터" className="hov"
      style={{ ...iconBtn, alignItems: 'center', gap: isMobile ? 3 : 4, fontSize: isMobile ? 13 : 12.5, fontWeight: 700, whiteSpace: 'nowrap', color: isMobile || mealOpen || pipKind === 'buddy' ? GREEN : SUB }}>
      <Ic d={BOWL} size={isMobile ? 15 : 17} />
      급식
    </button>
  ) : null

  // 지난 기록 보기 · 새 학기 시작(years.js)
  const viewPast = a => {
    try { setPast({ title: termLabel(a), data: openArchive(data, a.id) }); setSettingsOpen(false); setMealOpen(false); window.scrollTo(0, 0) } catch (e) {
      console.warn(e)
      setSnack({ text: '보관한 기록을 열지 못했습니다.', kind: 'none' })
    }
  }
  const beginTerm = to => {
    const prev = data
    setData(d => startTerm(d, to, today))
    setSettingsOpen(false)
    setWeekOffset(0)
    setView('setup')
    setSnack({ text: termLabel(termOf(data, today)) + ' 기록을 보관했습니다. ' + termLabel(to) + ' 기간과 시간표를 확인해 주세요.', kind: 'all', prev, ms: 15000 })
  }
  const termOver = data.setupDone && data.semEnd && today > data.semEnd && data.ui.termHide !== data.semEnd

  const ctx = { data, patch, setData, computed, today, snack, setSnack, go, goImport, openSchools, weekOffset, setWeekOffset, stagger }

  const setupReady = d => !!(d.semStart && d.semEnd && d.semStart < d.semEnd && (d.setupDone || Object.keys(d.pattern).length)) // 새 학년은 시간표가 나오기 전에도 쓴다

  const finishSetup = () => {
    patch({ setupDone: true })
    setWeekOffset(firstWeek(data))
    setStagger(true)
    setView('grid')
    setTimeout(() => setStagger(false), 1600)
  }

  // 진도표와 최초 설정은 데스크톱·모바일 모두 한 화면에 담는다(모바일은 탭으로 나뉜다).
  // 나머지 화면은 자연스럽게 스크롤한다.
  // 한 화면 고정(표가 남은 높이를 꽉 채움)은 창이 넉넉할 때만. 창을 줄여 쓰면 칸이 눌려 글이 잘리므로
  // 그때는 칸 높이를 지키고 페이지를 스크롤한다(휴대폰은 예전 그대로)
  const fs0 = data.cfg.fontScale || 1
  const fit = view === 'setup' || (view === 'grid' && (isMobile || (!isCompact && winH / fs0 >= 900)))

  // 글씨 크기는 화면 전체 배율로 조절한다. 높이는 배율로 나눠 한 화면 기준을 유지한다.
  // 인쇄할 때는 배율을 1로 돌려 인쇄 크기 설정과 겹치지 않게 한다.
  const fs = printing ? 1 : data.cfg.fontScale || 1
  const vh = fs === 1 ? '100vh' : 'calc(100vh / ' + fs + ')'

  if (past) return <PastView past={past} today={today} zoom={fs} onClose={() => setPast(null)} />

  return (
    <div
      data-font-zoom
      className={'app-glass' + weightClass(data.cfg.fontWeight)}
      style={{
        zoom: fs === 1 ? undefined : fs,
        height: fit ? vh : undefined,
        minHeight: fit ? undefined : vh,
        overflow: fit ? 'hidden' : undefined,
        display: 'flex', flexDirection: 'column',
        padding: isMobile ? '14px 14px 80px' : isCompact ? (fit ? '14px 20px 20px' : '14px 20px 48px') : fit ? '18px 52px 40px' : '22px 40px 90px', // 한 화면 고정(진도표)일 때 가장자리에 숨 쉴 틈을 둔다
        boxSizing: 'border-box',
      }}
    >
      <div
        data-print="hide"
        style={{
          width: '100%', maxWidth: 1320, margin: '0 auto ' + (isMobile ? 10 : fit ? 8 : 20) + 'px',
          display: 'flex', alignItems: 'center', flexWrap: tight ? 'wrap' : 'nowrap', gap: isMobile ? 8 : 14, borderBottom: '1px solid #E1E5EA',
          paddingBottom: fit ? 8 : 12, flex: 'none', boxSizing: 'border-box', minWidth: 0,
        }}
      >
        <div
          onClick={() => data.setupDone && go('grid')}
          style={{
            display: 'flex', alignItems: 'center', gap: isMobile ? 7 : 10, flex: 'none',
            fontSize: isMobile ? 17 : 23, fontWeight: 800, letterSpacing: '-0.035em',
            cursor: data.setupDone ? 'pointer' : 'default',
          }}
        >
          <span style={{ display: 'inline-block', width: 5, height: isMobile ? 16 : 22, borderRadius: 2, background: GREEN, flex: 'none' }} />
          진도계획표
        </div>
        {view === 'setup' || tight ? null : (
          <div style={{ fontSize: isMobile ? 12 : 13, fontWeight: 500, color: SUB, whiteSpace: 'nowrap', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{todayLabel}</div>
        )}
        <div style={{ flex: 1 }} />
        {/* 미니멀 모드 스위치 — 어디서든 바로 켜고 끈다(아주 좁은 폰의 수정 화면에서는 [완료]가 밀려나지 않게 뺀다) */}
        {!(view === 'setup' && roomW < 360) && <button
          onClick={() => setData(d => ({ ...d, cfg: { ...d.cfg, minimal: !d.cfg.minimal } }))}
          title={data.cfg.minimal ? '미니멀 모드 끄기' : '미니멀 모드 켜기'}
          style={{
            width: 34, height: 19, border: '1px solid ' + (data.cfg.minimal ? GREEN : '#C5CCD3'), borderRadius: 999,
            background: data.cfg.minimal ? GREEN : '#FFFFFF', position: 'relative', cursor: 'pointer', padding: 0, flex: 'none',
          }}
        >
          <span
            style={{
              position: 'absolute', top: 2.5, left: data.cfg.minimal ? 17 : 2.5,
              width: 12, height: 12, borderRadius: '50%',
              background: data.cfg.minimal ? '#FFFFFF' : '#B0B8C1', transition: 'left 150ms',
            }}
          />
        </button>}
        {!navBelow && nav}
        {view !== 'setup' && (
          <button
            onClick={() => go('setup')}
            title="학기·시간표·일정 수정"
            style={{ ...CHIP_BTN, padding: data.cfg.minimal ? '6px 8px' : '6px 12px' }}
          >
            <PencilIcon />
            {!data.cfg.minimal && '수정'}
          </button>
        )}
        {view === 'setup' && (
          <button onClick={() => setSetupGuideOpen(true)} title="사용 안내" className="hov" style={iconBtn}>
            <GuideIcon />
          </button>
        )}
        {!isMobile && mealBtn}
        {!isMobile && view !== 'setup' && data.setupDone && (
          <button onClick={openWidget} title="항상 위에 뜨는 작은 위젯 창 띄우기 (설치 필요 없음)" className="hov" style={{ ...iconBtn, gap: 4, fontSize: 12.5, fontWeight: 600, color: pipKind === 'widget' ? GREEN : SUB }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="14" rx="2" /><rect x="12" y="10" width="7" height="6" rx="1" /></svg>
            위젯
          </button>
        )}
        <SyncButton sync={sync} onClick={() => setSyncOpen(true)} compact={isMobile} />
        <button
          onClick={() => setSettingsOpen(true)}
          title="설정"
          className="hov"
          style={iconBtn}
        >
          <GearIcon />
        </button>
        {view === 'setup' && (
          <button
            data-intro-start
            onClick={() => setupReady(data) && finishSetup()}
            style={{
              border: 'none', borderRadius: 8, padding: isMobile ? '6px 12px' : '7px 18px', fontSize: 14, fontWeight: 700, flex: 'none',
              background: setupReady(data) ? GREEN : '#D1D6DB', color: '#FFFFFF',
              cursor: setupReady(data) ? 'pointer' : 'default',
            }}
          >
            {data.setupDone ? '완료' : '시작'}
          </button>
        )}
      </div>

      {navBelow && nav && <div data-print="hide" style={{ display: 'flex', marginBottom: 10, flex: 'none', gap: 4 }}>{nav}{isMobile && mealBtn}</div>}
      {termOver && view !== 'setup' && (
        <div data-print="hide" style={{ width: '100%', maxWidth: 1320, margin: '0 auto 10px', boxSizing: 'border-box', flex: 'none', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px 14px', background: 'var(--accent-soft)', borderRadius: 10, padding: '9px 14px', fontSize: 13 }}>
          <span style={{ flex: '1 1 180px' }}>{termLabel(termOf(data, today))}가 끝났습니다. 기록을 보관하고 {termLabel(nextTerm(termOf(data, today)))}를 시작할 수 있습니다.</span>
          <button onClick={() => setSettingsOpen('years')} style={{ border: 'none', background: 'none', padding: '4px 0', cursor: 'pointer', fontSize: 13, fontWeight: 700, color: GREEN }}>새 학기 시작</button>
          <button onClick={() => setData(d => ({ ...d, ui: { ...d.ui, termHide: d.semEnd } }))} style={{ border: 'none', background: 'none', padding: '4px 0', cursor: 'pointer', fontSize: 13, color: SUB }}>나중에</button>
        </div>
      )}
      <div style={{ flex: fit ? 1 : undefined, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: fit ? 'auto' : undefined }}>
        {view === 'grid' && <GridView {...ctx} fit={fit} />}
        {view === 'import' && <ImportView {...ctx} kind={importKind} />}
        {view === 'setup' && <SetupView {...ctx} fit={fit} onStart={finishSetup} />}
        {view === 'homeroom' && <HomeroomView data={data} setData={setData} setSnack={setSnack} />}
        {view === 'calendar' && <MonthCalendar data={data} setData={setData} setSnack={setSnack} />}
        {view === 'overtime' && <OvertimeView data={data} setData={setData} setSnack={setSnack} />}
        {view === 'travel' && <TravelView data={data} setData={setData} setSnack={setSnack} />}
        {view === 'clips' && <ClipsView data={data} setData={setData} setSnack={setSnack} />}
        {view === 'perf' && <PerfView data={data} setData={setData} />}
      </div>

      {mealOpen && (
        <BuddyPanel data={data} setData={setData} sync={sync} isMobile={isMobile} zoom={fs} onClose={() => setMealOpen(false)} onPop={isMobile ? undefined : popBuddy}
          onPickSchool={() => { if (isMobile) setMealOpen(false); setSettingsOpen(true) }} />
      )}
      {syncOpen && <SyncModal sync={sync} onClose={() => setSyncOpen(false)} />}
      <SyncConflictModal sync={sync} data={data} />
      {settingsOpen && (
        <SettingsModal
          data={data}
          setData={setData}
          computed={computed}
          today={today}
          setSnack={setSnack}
          onClose={() => setSettingsOpen(false)}
          onResetSetup={() => go('setup')}
          onImport={goImport}
          openSec={typeof settingsOpen === 'string' ? settingsOpen : ''}
          onPast={viewPast}
          onBeginTerm={beginTerm}
          onSchools={() => { setSettingsOpen(false); openSchools() }}
        />
      )}
      {schedGuideOpen && (
        <ScheduleGuideModal
          onSearch={() => { closeSchedGuide(); openSchools() }}
          onClose={closeSchedGuide}
        />
      )}
      {schoolOpen && (
        <SchoolCalendarModal
          data={data}
          setData={setData}
          setSnack={setSnack}
          onClose={() => setSchoolOpen(false)}
          onApplied={() => { if (!data.setupDone || termGuessed(data)) setSetupGuideOpen(true) }}
        />
      )}
      {setupGuideOpen && (
        <SetupGuideModal data={data} patch={patch} onClose={() => setSetupGuideOpen(false)} />
      )}

      <Snackbar snack={snack} setSnack={setSnack} data={data} setData={setData} />
    </div>
  )
}

const iconBtn = { border: 'none', background: 'none', padding: 5, borderRadius: 8, cursor: 'pointer', display: 'flex', color: SUB, flex: 'none' }

function GuideIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 4.5A2.5 2.5 0 0 1 4.5 2H12v17H4.5A2.5 2.5 0 0 0 2 21.5z" />
      <path d="M22 4.5A2.5 2.5 0 0 0 19.5 2H12v17h7.5a2.5 2.5 0 0 1 2.5 2.5z" />
    </svg>
  )
}

function PencilIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
    </svg>
  )
}

function GearIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19.4 15a1.6 1.6 0 0 0 .32 1.77l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.6 1.6 0 0 0-1.77-.32 1.6 1.6 0 0 0-.97 1.47V21a2 2 0 1 1-4 0v-.09a1.6 1.6 0 0 0-1.05-1.47 1.6 1.6 0 0 0-1.77.32l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.6 1.6 0 0 0 .32-1.77 1.6 1.6 0 0 0-1.47-.97H3a2 2 0 1 1 0-4h.09a1.6 1.6 0 0 0 1.47-1.05 1.6 1.6 0 0 0-.32-1.77l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.6 1.6 0 0 0 1.77.32h.09a1.6 1.6 0 0 0 .97-1.47V3a2 2 0 1 1 4 0v.09a1.6 1.6 0 0 0 .97 1.47 1.6 1.6 0 0 0 1.77-.32l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.6 1.6 0 0 0-.32 1.77v.09a1.6 1.6 0 0 0 1.47.97H21a2 2 0 1 1 0 4h-.09a1.6 1.6 0 0 0-1.47.97z" />
    </svg>
  )
}

// 위쪽 화면 탭 아이콘(선 아이콘, 글자 색을 따른다)
const NAV_PATHS = {
  grid: <><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><path d="M3.5 9.5h17M9 9.5v10" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  perf: <><rect x="5" y="3.5" width="14" height="17" rx="2.5" /><path d="M8.5 9l1.6 1.6L13 7.7M8.5 15h7" /></>,
  homeroom: <><circle cx="9" cy="9" r="3" /><path d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6" /><circle cx="17" cy="9.5" r="2.3" /><path d="M16 14.6c2.3 0 4 1.3 4.5 3.9" /></>,
  overtime: <><circle cx="12" cy="12.5" r="8" /><path d="M12 8v4.8l3 1.8" /></>,
  clips: <path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z" />,
  travel: <><path d="M4 18.5l16-6.5L4 5.5l2.5 6.5z" /><path d="M6.5 12H12" /></>,
}
function NavIcon({ v }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}>
      {NAV_PATHS[v]}
    </svg>
  )
}
