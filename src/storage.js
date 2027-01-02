import { compute, subjectOf, sectionsOf, toISO } from './logic.js'
import { defaultHomeroom, DEFAULT_DOCS } from './homeroom.js'
import { cleanClips } from './clips.js'
import { defaultOvertime, DEFAULT_OT } from './overtime.js'

const KEY = 'jindo.data.v1'

export const defaultData = () => ({
  setupDone: false,
  semStart: '',
  semEnd: '',
  classes: [],
  pattern: {}, // {'dow-period': '2-1'}  dow: 1(월)~5(금), period: 1~7
  colors: {}, // {'2-1': '#D5E7DC'} 반별 색 (없으면 과목 색 → 순번 기본색)
  subjectColors: {}, // {'수학': '#D5E7DC'} 과목 색 — 그 과목 반들이 함께 쓴다
  subjects: ['수학'], // 차시별 내용 과목 탭
  clsSubject: {}, // {'2-1': '수학'} 반→과목 (없으면 첫 과목)
  contents: {}, // 구버전 차시 내용 {'수학': {'1': ...}} — 로드 시 secContents로 옮긴다
  secContents: {}, // {'start' | 'after:<고사 id>': {'수학': {'1': '집합의 뜻'}}} 구간별 차시 내용
  events: [], // {id, start, end, name, type: '휴업일'|'행사'|'고사'|'개인', period?, cls?}
  cancels: {}, // {'iso|p': {reason}}
  extras: {}, // {'iso|p': '2-1'} 그 날 그 교시에 실제로 한 수업 — 빈 칸이면 보강, 있던 칸이면 교체
  extraKind: {}, // {'iso|p': 'swap'} 교환 수업(진도 셈, 표시만 따로)
  homeroom: defaultHomeroom(), // 담임 출결 안내: 학교·반·담임 이름과 문구 틀(학생 정보는 저장하지 않음)
  clips: [], // 모음의 링크·글 [{id, name, value, group, pin}] — 비밀번호는 여기 넣지 않는다(clips.js)
  trips: [], // 출장 [{id, date, kind: in|out, start, end, place, purpose, car, unpaid, ...}]
  travelCfg: {}, // 여비 기준 금액 고친 값(없으면 기본)
  overtime: defaultOvertime(), // 초과근무: 계산 기준·방과후 계획·날짜별 기록
  school: null, // {code, region, name} 급식·날씨용 우리 학교(나이스)
  weatherLoc: null, // {name, lat, lon} 날씨 위치 — 없으면 학교의 시·도
  ddays: [], // 직접 넣은 D-day [{id, name, date}]
  repeats: [], // 반복 할 일 [{id, text, kind: weekly|monthly|daily, dow?, dom?, start, end?, done:{iso}, skip:{iso}}] — todos.js
  perf: {}, // (예전) 날짜별 수행평가 기록 — 불러올 때 perfs 로 옮긴다
  perfs: [], // 수행평가 [{id, title, absent: {'반': [{no, done}]}}] — 평가 이름별로 반마다 결시 번호만(이름은 저장하지 않음)
  bellSets: [], // 단축 시각표 [{id, name, bells}] (예: 수업 40분)
  bellByDate: {}, // {'iso': 시각표 id | 'normal'} 그 날 쓸 시각표
  todos: {}, // {'iso': [{id, text, done}]} 달력의 날짜별 할 일
  dayColors: {}, // {'iso': '#D3EBC0'} 달력 기간 색칠
  notes: {}, // {'iso|p': '3·15번 결시'} 그 날 그 칸에만 붙는 메모 — 차시별 내용과 달리 다른 반에 퍼지지 않는다
  fixed: {}, // {'요일-교시': '창체'} 매주 고정 시간 — 반이 아니고 진도를 세지 않는다(창체·동아리 등). 칸 메모만 붙인다
  makeups: {}, // {'iso|p': {place}} 보강 — 반이 아니라 장소로 적고, 진도를 세지 않는다
  // mealCfg(급식 캐릭터 설정)·memoPad(메모장 글)는 쓸 때 생긴다 — buddy.js
  // archives(지난 학기 기록)·semGuess(어림잡은 학기 기간)도 새 학기를 시작할 때 생긴다 — years.js
  memos: {}, // 구버전 칸별 메모 — 로드 시 contents로 이관됨
  cfg: {
    examReset: false,
    examId: null, // 차시 초기화 기준
    targetExamId: null, // 자동: 초기화 이후 다음 고사, semester: 학기 말
    anim: true,
    dash: { today: true, progress: true, exam: true, meal: true }, // 대시보드에 띄울 항목
    bells: null, // 교시 시각 [['09:00','09:50'], ...] — 없으면 기본 시각
    printScale: 'l', // 인쇄 크기: s(A4의 1/4) · m(1/2) · l(1)
    printWeeks: 1, // 인쇄 범위: 1(이번 주) · 2(2주치 — 다음 주까지, 크게는 못 고른다)
    fontScale: 1, // 화면 글씨 크기 배율
    minimal: false, // 미니멀 모드: 제목·설명을 걷어내고 필요한 것만
    theme: 'sky', // 화면 색 테마(theme.js) — glass 는 예전 유리 느낌
  },
  ui: {
    dashOpen: true,
    contentsOpen: true,
    splitPct: 62,
    dashW: { today: 22, progress: 46, exam: 12, meal: 20 }, // 대시보드 카드 너비 비율(%)
    schedView: null, // 일정: list | cal (null이면 미니멀은 달력, 일반은 목록)
    contentsView: 'list', // 차시별 내용: list | cal
  },
  introSeen: false,
  schedIntroSeen: false, // 학사일정 검색 안내 모달 — 처음 한 번만 뜬다
})

// 저장본에 없는 필드는 기본값으로 채운다 — 예전 버전 파일도 그대로 열린다.
function normalize(d, today = toISO(new Date())) {
  const base = defaultData()
  const out = {
    ...base,
    ...d,
    cfg: { ...base.cfg, ...(d.cfg || {}), dash: { ...base.cfg.dash, ...((d.cfg || {}).dash || {}) } },
    ui: { ...base.ui, ...(d.ui || {}), dashW: { ...base.ui.dashW, ...((d.ui || {}).dashW || {}) } },
  }
  if (!Array.isArray(out.subjects) || !out.subjects.length) out.subjects = ['수학']
  for (const k of ['extras', 'extraKind', 'makeups', 'fixed', 'notes', 'todos', 'dayColors', 'cancels', 'colors', 'contents', 'secContents']) if (!out[k] || typeof out[k] !== 'object') out[k] = {}
  migrateMakeups(out)
  out.homeroom = { ...base.homeroom, ...(d.homeroom || {}) }
  out.clips = cleanClips(d.clips)
  out.trips = Array.isArray(d.trips) ? d.trips : []
  out.ddays = Array.isArray(d.ddays) ? d.ddays : []
  out.repeats = Array.isArray(d.repeats) ? d.repeats.filter(r => r && r.id && r.text && r.start) : []
  out.perf = d.perf && typeof d.perf === 'object' ? d.perf : {}
  out.perfs = Array.isArray(d.perfs) ? d.perfs.filter(x => x && x.id) : []
  out.bellSets = Array.isArray(d.bellSets) ? d.bellSets.filter(x => x && x.id && Array.isArray(x.bells)) : []
  out.bellByDate = d.bellByDate && typeof d.bellByDate === 'object' ? d.bellByDate : {}
  out.travelCfg = d.travelCfg && typeof d.travelCfg === 'object' ? d.travelCfg : {}
  if (d.archives !== undefined) out.archives = (Array.isArray(d.archives) ? d.archives : []).filter(a => a && a.id && typeof a.z === 'string') // 지난 학기 기록 — years.js
  const ot = d.overtime || {}
  out.overtime = { plans: Array.isArray(ot.plans) ? ot.plans : [], logs: ot.logs && typeof ot.logs === 'object' ? ot.logs : {}, workDays: ot.workDays && typeof ot.workDays === 'object' ? ot.workDays : {}, cfg: { ...DEFAULT_OT, ...(ot.cfg || {}) } }
  out.homeroom.docs = { ...DEFAULT_DOCS, ...((d.homeroom || {}).docs || {}) }
  return migratePerf(migrateContents(migrateMemos(out), today))
}

// 예전 방식 보강(반으로 넣고 extraKind=makeup)을 장소 보강으로 옮긴다.
// 보강 때문에만 생긴 반은 반 목록과 반 색에서 뺀다.
// 예전 날짜별 수행평가 기록(perf['날짜|교시'])을 평가 이름별(perfs)로 옮긴다 — 같은 이름은 하나로, 반은 그 칸의 반
function migratePerf(d) {
  const keys = Object.keys(d.perf || {})
  if (!keys.length) return d
  let sessions = {}
  try { if (d.semStart && d.semEnd) sessions = compute(d).sessions } catch { /* 반을 못 찾으면 '기타'로 */ }
  const perfs = [...(d.perfs || [])]
  keys.sort().forEach((k, i) => {
    const r = d.perf[k] || {}
    const title = (r.title || '').trim() || '수행평가'
    const cls = (sessions[k] && sessions[k].cls) || '기타'
    let item = perfs.find(x => x.title === title)
    if (!item) { item = { id: 'p' + Date.now().toString(36) + i, title, absent: {} }; perfs.push(item) }
    const cur = item.absent[cls] || []
    for (const a of r.absent || []) if (!cur.some(x => x.no === a.no)) cur.push({ no: a.no, done: !!a.done })
    if (cur.length) item.absent[cls] = cur.sort((a, b) => a.no - b.no)
  })
  return { ...d, perf: {}, perfs }
}

function migrateMakeups(d) {
  const old = Object.keys(d.extraKind).filter(k => d.extraKind[k] === 'makeup')
  if (!old.length) return
  d.extras = { ...d.extras }
  d.extraKind = { ...d.extraKind }
  d.makeups = { ...d.makeups }
  const moved = new Set()
  for (const k of old) {
    const cls = d.extras[k]
    if (cls) { d.makeups[k] = { place: cls }; moved.add(cls) }
    delete d.extras[k]
    delete d.extraKind[k]
  }
  const used = new Set([...Object.values(d.pattern), ...Object.values(d.extras)])
  const drop = [...moved].filter(c => !used.has(c))
  if (drop.length) {
    d.classes = d.classes.filter(c => !drop.includes(c))
    d.colors = { ...d.colors }
    drop.forEach(c => delete d.colors[c])
  }
}

// 구간 없이 하나로 적던 차시 내용을 구간별로 옮긴다.
// 어느 구간 내용이었는지 알 수 없으므로, 이미 시작된 구간(오늘 이전에 시작)마다 같은 내용을 복사해 두고
// 앞으로 올 구간은 비워 둔다. 구간에 이미 적힌 내용이 있으면 그것을 남긴다.
function migrateContents(d, today) {
  const subjs = Object.keys(d.contents || {})
  if (!subjs.length) return d
  const secs = sectionsOf(d).filter((s, i) => i === 0 || s.start <= today)
  const all = { ...(d.secContents || {}) }
  for (const s of secs) {
    const bySubj = { ...(all[s.key] || {}) }
    for (const subj of subjs) bySubj[subj] = { ...(d.contents[subj] || {}), ...(bySubj[subj] || {}) }
    all[s.key] = bySubj
  }
  return { ...d, secContents: all, contents: {} }
}

// 구버전 칸별 메모(iso|p)를 (반의 과목, 차시번호)의 차시별 내용으로 이관.
function migrateMemos(d) {
  const keys = Object.keys(d.memos || {})
  if (!keys.length) return d
  if (d.semStart && d.semEnd) {
    const { sessions } = compute(d)
    const contents = JSON.parse(JSON.stringify(d.contents || {}))
    for (const k of keys) {
      const s = sessions[k]
      if (!s || s.canceled || !s.num) continue
      const subj = subjectOf(d, s.cls)
      if (!subj) continue
      contents[subj] = contents[subj] || {}
      if (!contents[subj][s.num]) contents[subj][s.num] = d.memos[k]
    }
    return { ...d, contents, memos: {} }
  }
  return { ...d, memos: {} }
}

export function loadData() {
  let raw = null
  try {
    raw = localStorage.getItem(KEY)
    if (!raw) return defaultData()
    return normalize(JSON.parse(raw))
  } catch (e) {
    // 읽지 못한 원본을 빈 내용으로 덮어쓰기 전에 한 벌 남겨 둔다
    console.warn('저장된 내용을 읽지 못했습니다', e)
    try { if (raw) localStorage.setItem('jindo.data.broken', raw) } catch { /* 무시 */ }
    return defaultData()
  }
}

export function saveData(data) {
  localStorage.setItem(KEY, JSON.stringify(data))
}
// 위젯·캐릭터 창 — 저장 공간이 꽉 차도 창이 죽지 않게(알림은 본 창이 한다)
export function saveQuiet(data) {
  try { saveData(data) } catch (e) { console.warn(e) }
}

// 전체 데이터를 파일로 내보낸다. API 키는 담지 않는다 — 파일을 주고받아도 키가 새지 않도록.
export function exportJSON(data, today) {
  const payload = { app: 'jindo-manager', version: 1, savedAt: today, data }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }))
  a.download = '진도계획표-' + today + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000) // 즉시 해제하면 다운로드가 취소될 수 있다
}

// 내보낸 파일({app,version,data})과 data 객체만 담긴 파일 둘 다 받는다
export function coerceData(parsed, today) {
  const d = parsed && parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed
  if (!d || typeof d !== 'object' || !Array.isArray(d.classes) || typeof d.pattern !== 'object') {
    throw new Error('진도매니저 데이터 파일이 아닙니다.')
  }
  return normalize(d, today)
}

export async function importJSON(file) {
  let parsed
  try {
    parsed = JSON.parse(await file.text())
  } catch {
    throw new Error('JSON 파일을 읽을 수 없습니다.')
  }
  return coerceData(parsed)
}

export const getApiKey = () => localStorage.getItem('jindo.apiKey') || ''
export const setApiKey = v => localStorage.setItem('jindo.apiKey', v)
export const getModel = () => localStorage.getItem('jindo.model') || 'google/gemini-2.5-flash'
export const setModel = v => localStorage.setItem('jindo.model', v)
