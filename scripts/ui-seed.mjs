// 브라우저 시험용 지어낸 한 학기 — 실제 학교·사람과 관계없다
export function seedState() {
  return {
    setupDone: true, introSeen: true, schedIntroSeen: true, semStart: '2026-08-17', semEnd: '2027-02-05',
    classes: ['1-1', '1-2', '1-3', '2-4', '2-5'], subjects: ['수학', '기하'], clsSubject: { '2-4': '기하', '2-5': '기하' },
    pattern: { '1-1': '1-1', '1-3': '1-2', '2-2': '1-3', '2-5': '2-4', '3-1': '1-1', '3-2': '1-2', '3-6': '2-5', '4-4': '1-3', '4-5': '2-4', '5-2': '1-1', '5-3': '2-5', '5-6': '1-2' },
    fixed: { '3-7': '창체' }, colors: { '1-1': '#DCE8F8' }, subjectColors: { 기하: '#F6E09C' },
    events: [
      { id: 1, start: '2026-10-19', end: '2026-10-21', name: '1차 지필평가', type: '고사' },
      { id: 2, start: '2026-12-08', end: '2026-12-11', name: '2차 지필평가', type: '고사' },
      { id: 3, start: '2026-10-09', end: '2026-10-09', name: '한글날', type: '휴업일' },
      { id: 4, start: '2026-10-16', end: '2026-10-16', name: '체육대회', type: '행사' },
      { id: 5, start: '2026-10-14', end: '2026-10-14', name: '개인', type: '개인', period: 6 },
      { id: 6, start: '2026-12-31', end: '2027-02-02', name: '겨울방학', type: '휴업일' },
    ],
    cancels: { '2026-10-12|1': { reason: '출장' }, '2026-10-13|2': { kind: 'perf', reason: '' } },
    extras: { '2026-10-15|2': '1-1', '2026-10-14|1': '' }, extraKind: { '2026-10-15|2': 'swap', '2026-10-14|1': 'swap' },
    makeups: { '2026-10-15|6': { place: '과학실' } }, notes: { '2026-10-14|2': '3·15번 결시', '2026-10-15|7': '회의 준비' },
    secContents: { start: { 수학: { 1: '집합의 뜻', 2: '집합의 포함 관계', 10: '명제' }, 기하: { 1: '포물선' } } },
    todos: { '2026-10-13': [{ id: 't0', text: '가정통신문 걷기', done: false }], '2026-10-14': [{ id: 't1', text: '3시 교무회의', done: false }, { id: 't2', text: '생기부 점검', done: true }] },
    repeats: [{ id: 'r1', text: '주간 계획 내기', kind: 'weekly', dow: 5, start: '2026-09-04', done: {}, skip: {} }],
    dayColors: { '2026-10-23': '#D3EBC0' }, ddays: [{ id: 'd1', name: '수행평가 마감', date: '2026-10-30' }],
    perfs: [{ id: 'p1', title: '서술형 1회', absent: { '1-1': [{ no: 3, done: false }, { no: 15, done: true }] } }],
    homeroom: { school: '한빛고등학교', cls: '1학년 3반', teacher: '김선생' },
    clips: [{ id: 'c1', name: '수리 대장', value: 'https://example.com/repair', group: '학교', pin: true }, { id: 'c2', name: '복사기', value: '종이는 3번 칸', group: '', pin: false }],
    trips: [{ id: 'v1', date: '2026-10-15', kind: 'in', start: '13:30', end: '16:30', place: '교육청', purpose: '협의회', car: false }, { id: 'v2', date: '2026-10-22', endDate: '2026-10-23', kind: 'out', start: '09:00', end: '18:00', place: '부산', purpose: '연수' }],
    overtime: { cfg: { step: 8 }, plans: [{ id: 1, name: '방과후 수학', from: '16:50', to: '18:30', start: '2026-09-01', end: '2026-12-18', days: [2, 4], dates: [], skip: [] }], logs: { '2026-10-13': { end: '21:00' }, '2026-10-17': { start: '09:00', end: '13:00' } } },
    bellSets: [{ id: 'b1', name: '수업 40분', bells: [['09:00', '09:40'], ['09:50', '10:30'], ['10:40', '11:20'], ['11:30', '12:10']] }],
    school: { code: '0000001', region: 'I10', name: '한빛고등학교' },
    cfg: { examReset: true, examId: 'all' },
  }
}
export function seedData(state = seedState()) {
  const c = (id, no, name, phone, p1) => ({ id, no, name, phone, p1, rel1: '어머니', p2: '', rel2: '' })
  return {
    'jindo.data.v1': JSON.stringify(state),
    'jindo.contacts.v1': JSON.stringify([c('a', '1', '홍길동', '010-0000-1111', '010-0000-2222'), c('b', '2', '김보기', '', '010-0000-3333')]),
    'jindo.papers.v1': JSON.stringify([{ id: 'q1', cid: 'b', name: '김보기', start: '2026-10-08', end: '2026-10-08', reason: '질병', kind: '결석', docs: { 질병: true, 인정: false }, done: '' }]),
    'jindo.secrets.v1': JSON.stringify([{ id: 's1', name: '1-3 태블릿', rows: [{ label: '비밀번호', value: '0000' }], group: '태블릿', pin: false }]),
  }
}
