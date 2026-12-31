import React, { useState } from 'react'
import { GREEN, FAINT, RED, fromISO, toISO, addDays } from '../logic.js'
import { dateLabel, offName, tasteOf } from '../buddy.js'
import { useMeals } from './BuddyCard.jsx'

// 이번 주 급식표(월~금) — 토·일에는 다음 주를 보여 준다. 인쇄하면 표 한 장으로 나온다
function monday(iso) {
  const d = fromISO(iso), w = d.getDay()
  return toISO(addDays(d, w === 6 ? 2 : 1 - w))
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

export default function BuddyWeek({ data, cfg, today, onBack }) {
  const [w, setW] = useState(0)
  const mon = fromISO(monday(today))
  const days = [0, 1, 2, 3, 4].map(i => toISO(addDays(mon, w * 7 + i)))
  const meals = useMeals(data.school, days)
  const ready = days.every(d => meals[d])
  const emptyText = iso => { const m = meals[iso]; return !m ? '불러오는 중…' : m.err ? '급식을 못 불러왔어요' : offName(data, iso) || '급식 정보가 없어요' }
  const print = () => {
    const kinds = ['조식', '중식', '석식'].filter(k => days.some(d => ((meals[d] || {}).rows || []).some(r => r.meal === k)))
    const cell = (iso, k) => { const r = ((meals[iso] || {}).rows || []).find(x => x.meal === k); return r ? r.dishes.map(x => esc(x.name)).join('<br>') + '<p>' + esc(r.cal || '') + '</p>' : esc(offName(data, iso)) }
    const html = '<!doctype html><meta charset="utf-8"><title>급식표</title><style>@page{size:A4 landscape;margin:12mm}body{font:12pt/1.55 sans-serif}h1{font-size:16pt}table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #888;padding:8px;vertical-align:top}th:first-child{width:3.2em}p{margin:6px 0 0;font-size:9pt;color:#666}</style>'
      + '<h1>' + esc((data.school && data.school.name) || '') + ' 급식표 ' + esc(dateLabel(days[0]) + ' ~ ' + dateLabel(days[4])) + '</h1><table><tr><th></th>' + days.map(d => '<th>' + dateLabel(d) + '</th>').join('') + '</tr>'
      + (kinds.length ? kinds : ['중식']).map(k => '<tr><th>' + k + '</th>' + days.map(d => '<td>' + cell(d, k) + '</td>').join('') + '</tr>').join('') + '</table>'
    const f = document.createElement('iframe')
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
    f.onload = () => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000) }
    f.srcdoc = html
    document.body.appendChild(f)
  }
  return (
    <>
      <div className="bd-row">
        <button type="button" className="bd-pill" onClick={onBack}>← 돌아가기</button>
        <span style={{ flex: 1 }} />
        <button type="button" className="bd-arrow" aria-label="지난주" onClick={() => setW(x => Math.max(-4, x - 1))}>‹</button>
        <button type="button" className="bd-arrow" aria-label="다음 주" onClick={() => setW(x => Math.min(4, x + 1))}>›</button>
        <button type="button" className="bd-pill" disabled={!ready} onClick={print}>인쇄</button>
      </div>
      {days.map(iso => {
        const rows = (meals[iso] || {}).rows || []
        return (
          <div key={iso} style={{ marginTop: 10 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: iso === today ? GREEN : undefined }}>{dateLabel(iso)}{iso === today && ' 오늘'}</div>
            <div className="bd-menu" style={{ marginTop: 4, padding: '8px 12px', fontSize: 12.5, lineHeight: 1.6 }}>
              {!rows.length && <span style={{ color: FAINT }}>{emptyText(iso)}</span>}
              {rows.map(r => (
                <div key={r.meal}>
                  {rows.length > 1 && <b style={{ marginRight: 6 }}>{r.meal}</b>}
                  {r.dishes.map((d, i) => { const t = tasteOf(d, cfg); return <span key={i} style={{ color: t.al ? RED : t.disliked ? FAINT : undefined, fontWeight: t.liked || t.al ? 700 : 400 }}>{i > 0 && ', '}{t.liked && '♥'}{d.name}</span> })}
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </>
  )
}
