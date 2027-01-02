import React, { useState } from 'react'
import { GREEN, INK, SUB, FAINT, LINE, LINE_SOFT, WARN, RED } from '../logic.js'
import { nextTerm, removeArchive, restoreArchive, termLabel, termOf } from '../years.js'

const link = { border: 'none', background: 'none', padding: '6px 0', cursor: 'pointer', fontSize: 13, color: SUB, whiteSpace: 'nowrap' }
const dot = iso => (iso || '').replace(/-/g, '.')
const solid = bg => ({ border: 'none', borderRadius: 8, padding: '9px 16px', background: bg, color: '#FFFFFF', fontSize: 14, fontWeight: 700, cursor: 'pointer' })

// 설정 › 새 학기 · 지난 기록 — 지금 기록을 보관하고 새로 시작하거나, 보관한 기록을 꺼내 본다
export default function YearsPanel({ data, setData, today, setSnack, onPast, onBegin }) {
  const now = termOf(data, today)
  const next = nextTerm(now)
  const choices = [next, ...(next.sem === 2 ? [{ year: now.year + 1, sem: 1 }] : [])]
  const [to, setTo] = useState(null) // 시작하기 전에 한 번 더 묻는다
  const [del, setDel] = useState('') // 지울지 묻는 중인 기록
  const newYear = to && to.year !== now.year
  const list = [...(data.archives || [])].sort((a, b) => b.year - a.year || b.sem - a.sem || Number(b.id) - Number(a.id))

  const restore = a => {
    const prev = data
    try { setData(restoreArchive(data, a.id, today)) } catch (e) { console.warn(e); setSnack({ text: '보관한 기록을 열지 못했습니다.', kind: 'none' }); return }
    setSnack({ text: termLabel(a) + ' 기록으로 되돌렸습니다. 쓰던 것은 대신 보관했습니다.', kind: 'all', prev })
  }
  const remove = a => {
    const prev = data
    setData(d => removeArchive(d, a.id)); setDel('')
    setSnack({ text: termLabel(a) + ' 기록을 지웠습니다.', kind: 'all', prev })
  }

  return (
    <div style={{ padding: '0 0 16px', fontSize: 13.5, color: SUB, lineHeight: 1.65 }}>
      {!to ? (
        <>
          <div>지금: <b style={{ color: INK }}>{termLabel(now)}</b>{data.semStart && ' (' + dot(data.semStart) + ' ~ ' + dot(data.semEnd) + ')'}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
            {choices.map((c, i) => <button key={c.year + '-' + c.sem} type="button" onClick={() => setTo(c)} style={i ? { ...solid('#FFFFFF'), color: GREEN, border: '1px solid ' + GREEN, padding: '8px 15px' } : solid(GREEN)}>{termLabel(c)} 시작</button>)}
          </div>
        </>
      ) : (
        <div role="group" aria-label="새 학기 시작 확인" style={{ border: '1px solid ' + LINE, borderRadius: 12, padding: '14px 16px' }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: INK }}>{termLabel(to)}를 시작할까요?</div>
          <div style={{ marginTop: 6 }}>{termLabel(now)} 기록은 통째로 보관합니다. 언제든 꺼내 볼 수 있습니다.</div>
          <div style={{ marginTop: 8 }}><b style={{ color: INK }}>새로 시작</b> {newYear ? '반·시간표·학사일정, 차시별 내용, 수행평가, 지난 할 일, 초근, 여비' : '차시별 내용과 차시 번호, 수행평가'}</div>
          <div><b style={{ color: INK }}>그대로</b> {newYear ? '모음, 메모장, 메시지 문구, 급식 캐릭터, 반복 할 일, 이번 달부터의 할 일·초근·여비, 화면 설정' : '반·시간표, 학사일정, 할 일, 초근, 여비, 모음, 나머지 모두'}</div>
          {newYear && <div style={{ marginTop: 8, fontSize: 12.5 }}>폰의 담임 연락처와 출결 서류는 폰에만 있어 건드리지 않습니다. 반이 바뀌면 폰에서 [담임] › [연락처] › [모두 지우기]로 비우세요.</div>}
          {data.semEnd && today <= data.semEnd && <div style={{ marginTop: 8, color: WARN }}>지금 학기가 {dot(data.semEnd)}까지 남아 있습니다. 시작하면 남은 수업 시간표는 [지난 기록]에서만 보입니다.</div>}
          <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 12 }}>
            <button type="button" onClick={() => onBegin(to)} style={solid(GREEN)}>보관하고 시작</button>
            <button type="button" onClick={() => setTo(null)} style={{ ...link, fontSize: 14 }}>취소</button>
          </div>
        </div>
      )}

      <div style={{ marginTop: 16, fontWeight: 700, color: INK }}>지난 기록</div>
      {!list.length && <div style={{ color: FAINT, fontSize: 13 }}>아직 없습니다. 새 학기를 시작하면 여기에 쌓입니다.</div>}
      {list.map(a => (
        <div key={a.id} style={{ borderBottom: '1px solid ' + LINE_SOFT, padding: '6px 0' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0 14px' }}>
            <div style={{ flex: '1 1 150px' }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: INK }}>{termLabel(a)}</div>
              <div style={{ fontSize: 12, color: FAINT }}>{a.from ? dot(a.from) + ' ~ ' + dot(a.to) : dot(a.savedAt) + ' 보관'}</div>
            </div>
            <button type="button" onClick={() => onPast(a)} aria-label={termLabel(a) + ' 보기'} style={{ ...link, color: GREEN, fontWeight: 700 }}>보기</button>
            <button type="button" onClick={() => restore(a)} aria-label={termLabel(a) + ' 기록으로 되돌리기'} title="이 기록을 다시 쓰고, 지금 것은 대신 보관합니다" style={link}>되돌리기</button>
            <button type="button" onClick={() => setDel(del === a.id ? '' : a.id)} aria-label={termLabel(a) + ' 지우기'} style={link}>지우기</button>
          </div>
          {del === a.id && (
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0 14px', fontSize: 13 }}>
              <span>이 학기 기록이 모두 사라집니다.</span>
              <button type="button" onClick={() => remove(a)} style={{ ...link, color: RED, fontWeight: 700 }}>지우기</button>
              <button type="button" onClick={() => setDel('')} style={link}>취소</button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
