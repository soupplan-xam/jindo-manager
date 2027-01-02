import React, { useEffect, useRef, useState } from 'react'
import { applyTheme } from '../theme.js'
import { applyFont } from '../fonts.js'
import BuddyCard from './BuddyCard.jsx'

// [급식] 버튼을 누르면 본 화면 위에 뜨는 급식 캐릭터.
// PC는 오른쪽 아래에 떠서 뒤 화면을 그대로 쓸 수 있고(끌어서 옮김), 휴대폰은 화면 아래에서 크게 올라온다.
export default function BuddyPanel({ data, setData, sync, isMobile, zoom = 1, onClose, onPickSchool, onPop }) {
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const box = useRef(null)
  useEffect(() => {
    const on = e => { if (e.key === 'Escape' && !document.querySelector('[data-buddy] :focus:is(input, textarea)')) onClose() }
    document.addEventListener('keydown', on)
    return () => document.removeEventListener('keydown', on)
  }, [onClose])
  // 화면 밖으로 나가 다시 못 잡는 일이 없게 가장자리에서 멈춘다
  const move = (dx, dy) => {
    if (!box.current) return // 끄는 도중에 닫혔다
    const r = box.current.getBoundingClientRect()
    const cx = Math.min(Math.max(dx, 8 - r.left), window.innerWidth - 8 - r.right)
    const cy = Math.min(Math.max(dy, 8 - r.top), window.innerHeight - 8 - r.bottom)
    setPos(p => ({ x: p.x + cx / zoom, y: p.y + cy / zoom }))
  }
  // 탭을 바꿔 카드가 길어지거나 창 크기가 바뀌어도 화면 안에 있게
  useEffect(() => {
    if (isMobile || !box.current) return
    const fix = () => move(0, 0)
    const ro = new ResizeObserver(fix)
    ro.observe(box.current)
    window.addEventListener('resize', fix)
    return () => { ro.disconnect(); window.removeEventListener('resize', fix) }
  }, [isMobile, zoom])
  const card = <BuddyCard data={data} setData={setData} onClose={onClose} onDrag={isMobile ? undefined : move} onPop={onPop} onPickSchool={onPickSchool} {...saveState(sync)} />
  const vh = p => 'calc(' + p + 'dvh / ' + zoom + ')'
  if (isMobile) {
    return (
      <div data-print="hide" data-buddy="" role="dialog" aria-label="급식" onClick={e => { if (e.target === e.currentTarget) onClose() }}
        style={{ position: 'fixed', inset: 0, zIndex: 90, background: 'rgba(25,31,40,0.32)', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: '0 16px calc(56px + env(safe-area-inset-bottom))', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', flexDirection: 'column', maxHeight: vh(88), minHeight: 0 }}>{card}</div>
      </div>
    )
  }
  return (
    <div ref={box} data-print="hide" data-buddy="" role="dialog" aria-label="급식"
      style={{ position: 'fixed', right: 44, bottom: 62, width: 300, zIndex: 60, display: 'flex', flexDirection: 'column', maxHeight: 'calc(100vh / ' + zoom + ' - 72px)', transform: 'translate(' + pos.x + 'px,' + pos.y + 'px)' }}>
      {card}
    </div>
  )
}

// 맨 아래 저장 상태 글자
function saveState(sync) {
  if (!sync || !sync.user) return { saveText: '이 기기에 저장돼요', saving: false }
  const time = sync.lastSaved ? new Date(sync.lastSaved).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false }) : ''
  const saveText = { saving: '저장 중…', saved: '저장됨' + (time && ' · ' + time), offline: '인터넷이 끊겼어요', connecting: '연결 중…', loading: '연결 중…' }[sync.status] || '연동을 확인해 주세요'
  return { saveText, saving: sync.status !== 'saved' }
}

// 진도계획표 창 밖으로 꺼낸 급식 캐릭터 — 항상 위에 뜨는 작은 창(문서 PIP)을 가득 채운다. 옮기기·닫기는 창 제목줄로
export function BuddyPop({ data, setData, sync, onPickSchool }) {
  const ref = useRef(null)
  useEffect(() => { applyTheme(data.cfg.theme, ref.current.ownerDocument) }, [data.cfg.theme])
  useEffect(() => { applyFont(data.cfg.font, ref.current.ownerDocument) }, [data.cfg.font])
  return (
    <div ref={ref} className="bd-pop">
      <BuddyCard data={data} setData={setData} onPickSchool={onPickSchool} {...saveState(sync)} />
    </div>
  )
}
