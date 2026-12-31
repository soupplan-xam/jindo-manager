import React, { useEffect, useState } from 'react'
import { loadData, saveData } from '../storage.js'
import { applyTheme } from '../theme.js'
import { applyFont } from '../fonts.js'
import BuddyCard from './BuddyCard.jsx'

// 바탕화면 캐릭터 — 윈도우 위젯 프로그램의 투명 창(#buddy)에 뜬다.
// 카드와 캐릭터만 보이고 나머지 빈 곳은 마우스가 바탕화면으로 통과한다(data-hit 인 곳만 받는다).
// 머리줄이나 캐릭터를 끌면 창이 따라 움직이고, − 를 누르면 캐릭터만 남는다.
// 할 일은 같은 프로그램의 위젯 창과 저장소를 같이 쓴다(온라인 맞추기는 위젯 창이 한다).
const desk = typeof window !== 'undefined' ? window.jindoDesktop : null
const FOLD = 'jindo.buddy.fold'

export default function BuddyView() {
  const [data, setDataState] = useState(loadData)
  const setData = fn => setDataState(d => { const n = typeof fn === 'function' ? fn(d) : fn; if (n !== d) saveData(n); return n })
  useEffect(() => {
    const on = e => { if (!e.key || e.key === 'jindo.data.v1') setDataState(loadData()) }
    window.addEventListener('storage', on)
    return () => window.removeEventListener('storage', on)
  }, [])
  useEffect(() => { document.documentElement.classList.add('widget-mode', 'widget-clear') }, [])
  useEffect(() => { applyTheme(data.cfg.theme) }, [data.cfg.theme])
  useEffect(() => { applyFont(data.cfg.font) }, [data.cfg.font])
  const [fold, setFoldState] = useState(() => { try { return localStorage.getItem(FOLD) === '1' } catch { return false } })
  const setFold = v => { setFoldState(v); try { localStorage.setItem(FOLD, v ? '1' : '') } catch { /* 무시 */ } }

  // 빈 곳은 마우스 통과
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

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: '8px 14px 16px 8px', boxSizing: 'border-box', userSelect: 'none' }}>
      <BuddyCard data={data} setData={setData} collapsed={fold} onExpand={() => setFold(false)} onClose={() => setFold(true)} closeIcon="−" closeLabel="접기"
        onDrag={(dx, dy) => { if (desk && desk.moveBuddy) desk.moveBuddy(dx, dy) }} onPickSchool={desk ? () => desk.openMain() : undefined} />
    </div>
  )
}
