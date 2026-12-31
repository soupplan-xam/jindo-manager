// 담임 — 우리 반 연락처(학생·학부모 전화번호).
// 폰 브라우저에만 둔다(컴퓨터에서는 새로 넣지 못한다): 전체 데이터(data)와 따로 저장하므로 기기 연동·JSON 저장 파일에 들어가지 않는다.
import { buildMessage } from './homeroom.js'

const KEY = 'jindo.contacts.v1'

// { id, no, name, phone(학생), p1, rel1, p2, rel2 } — rel 은 어머니·아버지 같은 관계(비어 있으면 '학부모')
export const FIELDS = [
  ['', '넣지 않음'], ['no', '번호'], ['name', '이름'], ['phone', '학생 전화'],
  ['p1', '학부모1 전화'], ['rel1', '학부모1 관계'], ['p2', '학부모2 전화'], ['rel2', '학부모2 관계'],
]
const KEYS = FIELDS.map(f => f[0]).filter(Boolean)

export const newId = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
export const blankContact = p => ({ id: newId(), ...Object.fromEntries(KEYS.map(k => [k, ''])), ...p })
export const sortContacts = list => [...list].sort((a, b) => (parseInt(a.no, 10) || 1e6) - (parseInt(b.no, 10) || 1e6))
const clean = c => blankContact({ id: c.id || newId(), ...Object.fromEntries(KEYS.map(k => [k, String(c[k] ?? '')])) })

export function loadContacts() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(d) ? sortContacts(d.filter(c => c && typeof c === 'object').map(clean)) : []
  } catch { return [] }
}
export function saveContacts(list) {
  if (list.length) localStorage.setItem(KEY, JSON.stringify(list))
  else localStorage.removeItem(KEY)
}
// 다른 창에서 고치면 알려 준다
export function watchContacts(cb) {
  const on = e => { if (e.key === KEY || e.key === null) cb(loadContacts()) }
  window.addEventListener('storage', on)
  return () => window.removeEventListener('storage', on)
}

// 전화번호 다듬기 — 엑셀에서 앞자리 0이 빠진 번호와 +82 도 되돌린다. 전화번호 같지 않으면 적은 그대로 둔다.
export function formatPhone(v) {
  const raw = String(v ?? '').trim()
  if (!/^[+\d\s().-]+$/.test(raw)) return raw
  let d = raw.replace(/\D/g, '')
  if (/^82\d{8,10}$/.test(d)) d = '0' + d.slice(2).replace(/^0/, '')
  else if (/^1[016789]\d{7,8}$/.test(d)) d = '0' + d
  if (/^02\d{7,8}$/.test(d)) return '02-' + d.slice(2, -4) + '-' + d.slice(-4)
  if (/^0\d{9,10}$/.test(d)) return d.slice(0, 3) + '-' + d.slice(3, -4) + '-' + d.slice(-4)
  if (/^0\d{11}$/.test(d)) return d.slice(0, 4) + '-' + d.slice(4, 8) + '-' + d.slice(8)
  return raw
}
export const isPhone = v => /^0\d{1,3}-\d{3,4}-\d{4}$/.test(formatPhone(v))

// 폰·태블릿인지. 아이패드는 자기를 맥이라고 알리므로 터치가 되는지로 가린다
export const isIOS = (nav = navigator) => /iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1)
export const onPhone = (nav = navigator) => /Android/.test(nav.userAgent) || isIOS(nav)

// 목록에서 이름을 눌렀을 때 그 학생에게 보낼 글. 손으로 고친 글은 이름을 바꿔 끼울 수 없으므로,
// 다른 학생에게 쓴 글이면 null — 남의 출결이 엉뚱한 집으로 가지 않게 한다.
export function messageFor(hr, form, edited, name) {
  if (edited == null) return buildMessage(hr, { ...form, name })
  const cur = form.name.replace(/\s/g, '')
  return cur === name.replace(/\s/g, '') || (!cur && edited.includes(name)) ? edited : null
}

// 문자 앱 열기 — 받는 번호와 글을 채운다. 아이폰은 글 앞 구분자가 다르다.
export const smsHref = (phone, body, ios) =>
  'sms:' + formatPhone(phone).replace(/\D/g, '') + (body ? (ios ? '&' : '?') + 'body=' + encodeURIComponent(body) : '')
export const telHref = phone => 'tel:' + formatPhone(phone).replace(/\D/g, '')

// 그 학생에게 저장된 번호들 [{ label, phone }] — 학부모 먼저
export const numbersOf = c => [
  { label: c.rel1.trim() || '학부모', phone: c.p1 },
  { label: c.rel2.trim() || (c.p1 ? '학부모2' : '학부모'), phone: c.p2 },
  { label: '학생', phone: c.phone },
].filter(x => x.phone.trim())

export const findByName = (list, name) => {
  const n = String(name || '').replace(/\s/g, '')
  return n ? list.filter(c => c.name.replace(/\s/g, '') === n) : []
}

// ── 명렬표 붙여 넣기 ──
// 엑셀에서 복사한 글(탭 구분, 줄바꿈이 든 칸은 따옴표)이나 쉼표·빈칸으로 나눈 글을 칸으로 나눈다
export function parseTable(text) {
  let src = String(text || '').replace(/\r\n?/g, '\n')
  let rows
  if (/[\t,]/.test(src)) {
    const sep = src.includes('\t') ? '\t' : ','
    rows = [[]]
    let cell = '', quoted = false
    const end = () => { rows[rows.length - 1].push(cell.replace(/\s+/g, ' ').trim()); cell = '' }
    for (let i = 0; i < src.length; i++) {
      const ch = src[i]
      if (quoted) {
        if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++ }
        else if (ch === '"') quoted = false
        else cell += ch
      } else if (ch === '"' && !cell) quoted = true
      else if (ch === sep) end()
      else if (ch === '\n') { end(); rows.push([]) }
      else cell += ch
    }
    end()
  } else {
    src = src.replace(/(\d{2,3}) (\d{3,4}) (\d{4})(?!\d)/g, '$1-$2-$3')
    rows = src.split('\n').map(l => l.trim().split(/\s+/))
  }
  rows = rows.filter(r => r.some(Boolean))
  const w = Math.max(0, ...rows.map(r => r.length))
  return rows.map(r => [...r, ...Array(w - r.length).fill('')])
}

// 제목 한 칸이 무엇인지. 못 알아보면 ''
function headerKind(h) {
  const t = h.replace(/\s/g, '')
  if (/주소|생년|생일|메일|직업|성별|비고/.test(t)) return ''
  const mom = /어머니|엄마|모친|^모(?!바일)|\(모\)/.test(t), dad = /아버지|아빠|부친|^부(?!모)|\(부\)/.test(t)
  const parent = mom || dad || /보호자|학부모|부모/.test(t)
  if (/관계/.test(t)) return 'rel'
  if (/이름|성명|학생명/.test(t)) return parent ? '' : 'name'
  if (mom) return 'mom'
  if (dad) return 'dad'
  if (parent) return 'parent'
  if (/^(번호|번|출석번호|연번|순번|No\.?)$/i.test(t)) return 'no'
  if (/집|자택/.test(t)) return ''
  if (/전화|연락처|휴대|핸드폰|모바일|학생/.test(t)) return 'phone'
  return ''
}

// 어느 칸이 무엇인지 짐작한다 — 화면에서 사람이 고칠 수 있다.
// { start: 학생이 시작되는 줄, map: ['no','name',…], rels: { p1: '어머니' } }
export function guessColumns(rows) {
  const w = rows.length ? rows[0].length : 0
  const map = Array(w).fill('')
  const rels = {}
  const put = (i, k) => { if (!map.includes(k)) { map[i] = k; return true } return false }
  const parent = (i, rel) => { const k = ['p1', 'p2'].find(x => !map.includes(x)); if (k) { map[i] = k; if (rel) rels[k] = rel } }
  const hi = rows.slice(0, 10).findIndex(r => r.some(c => headerKind(c) === 'name') && !r.some(isPhone))
  if (hi >= 0) {
    rows[hi].forEach((h, i) => {
      const k = headerKind(h)
      if (k === 'mom' || k === 'dad') parent(i, k === 'mom' ? '어머니' : '아버지')
      else if (k === 'parent') parent(i)
      else if (k === 'rel') { if (!put(i, 'rel1')) put(i, 'rel2') }
      else if (k) put(i, k)
    })
    return { start: hi + 1, map, rels }
  }
  // 제목 줄이 없으면: 번호 = 이름 앞 숫자 칸, 전화번호 칸은 학생 → 학부모1 → 학부모2 순서로
  const col = i => rows.map(r => r[i]).filter(Boolean)
  const most = (i, f) => { const c = col(i); return c.length > 0 && c.filter(f).length * 2 > c.length }
  const name = map.findIndex((_, i) => most(i, v => /^[가-힣]{2,5}$/.test(v)))
  if (name >= 0) map[name] = 'name'
  for (let i = 0; i < name; i++) if (most(i, v => /^\d{1,3}$/.test(v))) put(i, 'no')
  for (let i = 0; i < w; i++) if (!map[i] && most(i, isPhone)) for (const k of ['phone', 'p1', 'p2']) if (put(i, k)) break
  return { start: 0, map, rels }
}

export function rowsToContacts(rows, { start, map, rels = {} }) {
  return rows.slice(start).map(r => {
    const c = blankContact()
    map.forEach((k, i) => { if (k) c[k] = k === 'phone' || k === 'p1' || k === 'p2' ? formatPhone(r[i]) : r[i] })
    if (c.p1 && !c.rel1) c.rel1 = rels.p1 || ''
    if (c.p2 && !c.rel2) c.rel2 = rels.p2 || ''
    return c
  }).filter(c => c.name)
}

// 이미 있는 학생(이름이 같고 번호가 어긋나지 않음)은 새로 적힌 칸만 고치고, 없는 학생은 더한다
export function mergeContacts(list, incoming) {
  const out = list.map(c => ({ ...c }))
  const used = new Set()
  let added = 0, updated = 0
  for (const n of incoming) {
    const same = findByName(out, n.name).filter(c => !used.has(c.id))
    const hit = same.find(c => c.no && c.no === n.no) || same.find(c => !c.no || !n.no)
    if (hit) {
      for (const k of KEYS) if (n[k]) hit[k] = n[k]
      used.add(hit.id)
      updated++
    } else { out.push(n); used.add(n.id); added++ }
  }
  return { list: sortContacts(out), added, updated }
}

// 다른 기기로 옮길 때 — 그대로 다시 붙여 넣을 수 있는 표
export const contactsToTSV = list =>
  [['번호', '이름', '학생 전화', '학부모1 전화', '학부모1 관계', '학부모2 전화', '학부모2 관계'],
    ...list.map(c => ['no', 'name', 'phone', 'p1', 'rel1', 'p2', 'rel2'].map(k => c[k].replace(/[\t\n"]/g, ' ')))]
    .map(r => r.join('\t')).join('\n')
