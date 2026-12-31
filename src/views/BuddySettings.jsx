import React, { useEffect, useRef, useState } from 'react'
import { SUB, FAINT, WARN } from '../logic.js'
import { ALLERGY } from '../today.js'
import { mealCfgOf, patchMealCfg, toKo } from '../buddy.js'
import { TONES, SITUATIONS, MEAL_LINES, BURSTS } from '../buddyLines.js'
import { shrinkImage, readOldFolder, newId, fits, FULL_MSG } from '../buddyImage.js'
import { charImg } from './BuddyCard.jsx'

// 급식 캐릭터 설정 — 카드 안에서 바로 고친다. 진도계획표 데이터에 저장되어 다른 기기에도 같이 바뀐다
const MOODS = [['base', '기본'], ['happy', '기쁨'], ['sad', '슬픔']]
const lines = (s, n, len) => [...new Set(s.split('\n').map(x => x.trim()).filter(Boolean))].slice(0, n).map(x => [...x].slice(0, len).join(''))

export default function BuddySettings({ data, setData, onPickSchool, onDone }) {
  const cfg = mealCfgOf(data)
  const patch = p => setData(d => patchMealCfg(d, typeof p === 'function' ? p(mealCfgOf(d)) : p))
  const [sel, setSel] = useState(cfg.activeSet)
  const set = cfg.sets.find(s => s.id === sel) || cfg.sets[0]
  const patchSet = fn => patch(c => ({ sets: c.sets.map(s => (s.id === set.id ? { ...s, ...fn(s) } : s)) }))
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [del, setDel] = useState(false)
  const dirRef = useRef(null)
  useEffect(() => setDel(false), [sel])

  const addImages = async files => {
    setMsg(''); setBusy(true)
    try {
      for (const f of files) {
        const img = { id: newId(), src: await shrinkImage(f) }
        const id = set.id
        const next = d => patchMealCfg(d, { sets: mealCfgOf(d).sets.map(s => (s.id === id ? { ...s, lib: [...(s.lib || []), img], images: (s.images || {}).base ? s.images : { ...s.images, base: img.id } } : s)) })
        let full = false
        await new Promise(r => setData(d => { const n = next(d); full = !fits(n); setTimeout(r, 0); return full ? d : n }))
        if (full) { setMsg(FULL_MSG); break }
      }
    } catch (e) { setMsg(e.message) }
    setBusy(false)
  }
  const importOld = async files => {
    setMsg(''); setBusy(true)
    try {
      const r = await readOldFolder(files)
      let full = false
      await new Promise(done => setData(d => { const n = r.apply(d); full = !fits(n); setTimeout(done, 0); return full ? d : n }))
      setMsg(full ? '진도계획표 데이터가 커서 다 옮기지 못했어요.' : '예전 설정을 옮겼어요.' + (r.skipped ? ' 자리가 모자라거나 없는 그림 ' + r.skipped + '장은 뺐어요.' : ''))
    } catch (e) { setMsg(e.message) }
    setBusy(false)
  }
  const setOptions = none => [<option key="" value="">{none}</option>, ...cfg.sets.map(s => <option key={s.id} value={s.id}>{s.name}</option>)]
  const check = (k, label) => <label className="bd-row" style={{ cursor: 'pointer', marginTop: 8, fontSize: 13 }}><input type="checkbox" checked={!!cfg[k]} onChange={e => patch({ [k]: e.target.checked })} style={{ accentColor: 'var(--accent)', margin: 0 }} />{label}</label>

  return (
    <div className="bd-set">
      <div className="bd-row"><button type="button" className="bd-pill" onClick={onDone}>← 돌아가기</button></div>
      {msg && <div role="status" style={{ marginTop: 8, fontSize: 12.5, color: /옮겼어요/.test(msg) ? SUB : WARN }}>{msg}</div>}

      <h3>캐릭터</h3>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {cfg.sets.map(s => (
          <button key={s.id} type="button" className="bd-setbtn" aria-pressed={s.id === set.id} onClick={() => setSel(s.id)}>
            <img src={charImg(s)} alt="" /><span>{s.name}</span>{s.id === cfg.activeSet && <small>쓰는 중</small>}
          </button>
        ))}
        <button type="button" className="bd-setbtn" onClick={() => { const id = newId(); patch(c => ({ sets: [...c.sets, { id, name: '새 캐릭터', images: {}, lib: [] }] })); setSel(id) }}><span style={{ fontSize: 22, lineHeight: '36px' }}>+</span><span>추가</span></button>
      </div>
      <div className="bd-row" style={{ marginTop: 8 }}>
        <Text key={set.id + 'n'} value={set.name} label="캐릭터 이름" onSave={v => v.trim() && patchSet(() => ({ name: v.trim().slice(0, 20) }))} />
        {set.id !== cfg.activeSet && <button type="button" className="bd-add" onClick={() => patch({ activeSet: set.id })}>이 캐릭터 쓰기</button>}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
        {(set.lib || []).map(x => (
          <div key={x.id} className="bd-lib">
            <img src={x.src} alt="" />
            {MOODS.map(([k, n]) => <button key={k} type="button" aria-pressed={(set.images || {})[k] === x.id} onClick={() => patchSet(s => ({ images: { ...s.images, [k]: (s.images || {})[k] === x.id ? undefined : x.id } }))}>{n}</button>)}
            <button type="button" aria-label="그림 지우기" onClick={() => patchSet(s => ({ lib: s.lib.filter(l => l.id !== x.id), images: Object.fromEntries(Object.entries(s.images || {}).filter(([, v]) => v !== x.id)) }))}>지우기</button>
          </div>
        ))}
      </div>
      <label className="bd-pill" style={{ marginTop: 8, display: 'inline-block' }}>
        {busy ? '넣는 중…' : '그림 넣기'}
        <input type="file" accept="image/*" multiple disabled={busy} onChange={e => { const f = [...e.target.files]; e.target.value = ''; addImages(f) }} className="bd-file" />
      </label>
      <p>배경이 투명한 PNG가 가장 자연스러워요. 그림 아래 단추로 표정을 정해 주세요.</p>
      {check('moodByMenu', '메뉴에 따라 표정 바꾸기')}
      <details>
        <summary>이 캐릭터가 하는 말</summary>
        <p>한 줄에 하나씩 적어요. 비워 두면 말투에 맞는 기본 문장이 나와요.</p>
        <Area key={set.id + 'b'} label="눌렀을 때 옆에 뜨는 짧은 말" value={set.burst} hint={(BURSTS[cfg.tone] || []).join('\n')} onSave={v => patchSet(() => ({ burst: lines(v, 10, 12) }))} />
        <Area key={set.id + 'p'} label="눌렀을 때 맨 위 한마디" value={set.poke} hint={MEAL_LINES[cfg.tone].poke.map(toKo).join('\n')} onSave={v => patchSet(() => ({ poke: lines(v, 20, 60) }))} />
        {SITUATIONS.map(([k, n, h]) => (
          <Area key={set.id + k} label={n} help={h} value={(set.lines || {})[k]} hint={(MEAL_LINES[cfg.tone][k] || MEAL_LINES.friend[k]).map(toKo).join('\n')}
            onSave={v => patchSet(s => ({ lines: { ...s.lines, [k]: lines(v, 20, 80) } }))} />
        ))}
      </details>
      {set.id !== 'default' && (del
        ? <div className="bd-row" style={{ marginTop: 8 }}><span style={{ fontSize: 12.5 }}>「{set.name}」을 지울까요?</span>
          <button type="button" className="bd-pill" onClick={() => { const id = set.id; patch(c => ({ sets: c.sets.filter(s => s.id !== id), ...Object.fromEntries(['todoSet', 'rainSet'].filter(k => c[k] === id).map(k => [k, ''])), ...(c.activeSet === id ? { activeSet: 'default' } : null) })); setSel('default') }}>지우기</button>
          <button type="button" className="bd-pill" onClick={() => setDel(false)}>취소</button></div>
        : <button type="button" className="bd-pill" style={{ marginTop: 8 }} onClick={() => setDel(true)}>이 캐릭터 지우기</button>)}
      <Sel label="할 일·달력·메모 탭 캐릭터" value={cfg.todoSet} onChange={v => patch({ todoSet: v })}>{setOptions('급식 탭과 같게')}</Sel>
      <Sel label="비 오는 날 캐릭터" value={cfg.rainSet} onChange={v => patch({ rainSet: v })}>{setOptions('늘 쓰던 캐릭터')}</Sel>

      <h3>말투</h3>
      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>{TONES.map(([k, n]) => <button key={k} type="button" className="bd-chip" aria-pressed={cfg.tone === k} onClick={() => patch({ tone: k })}>{n}</button>)}</div>

      <h3>메뉴 취향</h3>
      <Area label="좋아하는 메뉴" value={cfg.likes} hint={'돈까스\n떡볶이'} onSave={v => patch({ likes: lines(v, 100, 20) })} />
      <Area label="싫어하는 메뉴" value={cfg.dislikes} hint="가지" onSave={v => patch({ dislikes: lines(v, 100, 20) })} />
      <p>한 줄에 하나씩. 급식 탭에서 메뉴를 누르면 나오는 ♥ × 로도 넣을 수 있어요.</p>

      <h3>알레르기</h3>
      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
        {ALLERGY.map((n, i) => i > 0 && <button key={n} type="button" className="bd-chip" aria-pressed={cfg.allergies.includes(i)} onClick={() => patch(c => ({ allergies: c.allergies.includes(i) ? c.allergies.filter(x => x !== i) : [...c.allergies, i] }))}>{n}</button>)}
      </div>

      <h3>보이는 것</h3>
      {check('weather', '급식 탭에 날씨')}
      {check('offShow', '할 일 탭에 퇴근까지 남은 시간')}
      <p>학교·날씨 위치·색은 진도계획표 설정을 그대로 따라가고, 퇴근 시각은 [초근]의 퇴근 시각을 써요.</p>
      {onPickSchool && <button type="button" className="bd-pill" onClick={onPickSchool}>진도계획표 설정 열기</button>}

      <h3>예전 급식알리미에서 옮기기</h3>
      <p>급식알리미를 쓰던 PC에서 한 번만 하면 돼요. 누른 뒤 폴더 이름 칸에 <b>%APPDATA%\GupsikAlimi</b> 를 넣어 폴더를 고르세요. 캐릭터 그림·하는 말·취향을 가져오고, 지금 이 설정은 가져온 것으로 바뀌어요. 연결 코드는 읽지 않아요.</p>
      <button type="button" className="bd-pill" disabled={busy} onClick={() => dirRef.current.click()}>{busy ? '옮기는 중…' : '폴더 고르기'}</button>
      <input ref={el => { dirRef.current = el; if (el) el.webkitdirectory = true }} type="file" multiple hidden data-old-folder="" onChange={e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) importOld(f) }} />
      <div style={{ fontSize: 11, color: FAINT, height: 8 }} />
    </div>
  )
}

// 적는 동안은 여기 두고, 칸을 벗어나거나 화면을 닫을 때 저장한다
function useDraft(value, onSave) {
  const [v, setV] = useState(value)
  const r = useRef({})
  r.current.v = v; r.current.save = onSave
  const [base, setBase] = useState(value)
  if (value !== base) { setBase(value); setV(value) } // 다른 곳에서 바뀌면 따라온다
  r.current.base = value
  const flush = () => { if (r.current.v !== r.current.base) r.current.save(r.current.v) }
  useEffect(() => () => flush(), [])
  return [v, setV, flush]
}
function Area({ label, help, value, hint, onSave }) {
  const [v, setV, flush] = useDraft((value || []).join('\n'), onSave)
  return (
    <label style={{ display: 'block', marginTop: 8, fontSize: 12.5, color: SUB }}>{label}{help && <span style={{ color: FAINT, marginLeft: 5, fontSize: 11 }}>{help}</span>}
      <textarea className="bd-input" rows={Math.min(5, Math.max(2, v.split('\n').length))} value={v} placeholder={hint} onChange={e => setV(e.target.value)} onBlur={flush} style={{ display: 'block', width: '100%', marginTop: 4, resize: 'vertical', lineHeight: 1.5 }} />
    </label>
  )
}
function Text({ value, label, onSave }) {
  const [v, setV, flush] = useDraft(value, onSave)
  return <input className="bd-input" aria-label={label} value={v} onChange={e => setV(e.target.value)} onBlur={flush} style={{ flex: 1 }} />
}
function Sel({ label, value, onChange, children }) {
  return <label style={{ display: 'block', marginTop: 10, fontSize: 12.5, color: SUB }}>{label}<select className="bd-input" value={value} onChange={e => onChange(e.target.value)} style={{ display: 'block', width: '100%', marginTop: 4 }}>{children}</select></label>
}
