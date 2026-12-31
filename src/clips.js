// 모음 — 학교에서 자주 꺼내 쓰는 링크·짧은 글과 비밀번호.
// 링크·글은 data.clips 에 두어 기기 연동으로 폰과 컴퓨터에서 같이 본다.
// 비밀번호는 data 에 넣지 않고 폰 브라우저에만 따로 둔다(data 는 온라인에 올라가고 JSON 파일로 나간다).
const KEY = 'jindo.secrets.v1'
const str = v => (typeof v === 'string' ? v : '')

export const clipId = () => 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

// 링크·글 { id, name, value, group, pin } — group 은 묶음 이름, 안 묶으면 ''
export const cleanClips = list => (Array.isArray(list) ? list : [])
  .filter(c => c && c.id && str(c.name))
  .map(c => ({ id: c.id, name: c.name, value: str(c.value), group: str(c.group), pin: !!c.pin }))

// 비밀번호 { id, name, rows: [{ label, value }], group, pin }
export function loadSecrets() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || '[]')
    return (Array.isArray(d) ? d : []).filter(c => c && c.id && str(c.name))
      .map(c => ({ id: c.id, name: c.name, group: str(c.group), pin: !!c.pin, rows: (Array.isArray(c.rows) ? c.rows : []).map(r => ({ label: str(r && r.label), value: str(r && r.value) })) }))
  } catch { return [] }
}
// 저장 공간이 막혀 있으면 오류를 그대로 던진다 — 저장된 줄 알고 넘어가지 않게
export function saveSecrets(list) {
  if (list.length) localStorage.setItem(KEY, JSON.stringify(list))
  else localStorage.removeItem(KEY)
}
export function watchSecrets(cb) {
  const on = e => { if (e.key === KEY || e.key === null) cb(loadSecrets()) }
  window.addEventListener('storage', on)
  return () => window.removeEventListener('storage', on)
}

// 적은 글에서 열 주소를 찾는다. http(s) 만 연다. 앞의 https:// 를 빼고 적은 주소도 알아본다. 없으면 ''
export function linkOf(value) {
  const v = str(value).trim()
  const m = /https?:\/\/[^\s<>"]+/i.exec(v)
  if (m) return m[0]
  return /^([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?([/?#]\S*)?$/i.test(v) ? 'https://' + v : ''
}

const flat = s => s.toLowerCase().replace(/\s/g, '')
// 고정한 것 먼저, 그 안에서 이름순. 비밀번호 값은 찾기에 쓰지 않는다.
export function listOf(clips, secrets, q = '') {
  const w = flat(q)
  return [...clips.map(c => ({ ...c, secret: false })), ...secrets.map(c => ({ ...c, secret: true }))]
    .filter(c => !w || flat(c.name + ' ' + (c.group || '') + ' ' + (c.secret ? c.rows.map(r => r.label).join(' ') : c.value)).includes(w))
    .sort((a, b) => b.pin - a.pin || a.name.localeCompare(b.name, 'ko', { numeric: true }))
}

// 쓰고 있는 묶음 이름들 [{ name, n }] — 가나다순, 안 묶은 것('')은 맨 뒤
export function groupsOf(clips, secrets) {
  const n = {}
  for (const c of [...clips, ...secrets]) n[c.group || ''] = (n[c.group || ''] || 0) + 1
  return Object.keys(n).sort((a, b) => !a - !b || a.localeCompare(b, 'ko', { numeric: true })).map(name => ({ name, n: n[name] }))
}

// 줄을 더할 때 앞 줄 이름의 마지막 숫자를 하나 올려 채운다: 1반 → 2반, 1-3 → 1-4
export const nextLabel = s => (/\d/.test(s) ? s.replace(/(\d+)(\D*)$/, (_, n, t) => Number(n) + 1 + t) : '')
