import assert from 'node:assert/strict'
import { formatPhone, isPhone, smsHref, numbersOf, blankContact, findByName, parseTable, guessColumns, rowsToContacts, mergeContacts, contactsToTSV, messageFor, onPhone, isIOS } from '../src/contacts.js'
import { defaultHomeroom, docsFor } from '../src/homeroom.js'

// 번호는 모두 지어낸 것
assert.equal(formatPhone('01000001234'), '010-0000-1234')
assert.equal(formatPhone('1000001234'), '010-0000-1234') // 엑셀이 앞자리 0을 뺀 것
assert.equal(formatPhone('+82 10-0000-1234'), '010-0000-1234')
assert.equal(formatPhone('02-000-1234'), '02-000-1234')
assert.equal(formatPhone('0440001234'), '044-000-1234')
assert.equal(formatPhone('없음'), '없음')
assert.ok(isPhone('010 0000 1234') && !isPhone('010-000') && !isPhone(''))

assert.equal(smsHref('010-0000-1234', '가 나', false), 'sms:01000001234?body=' + encodeURIComponent('가 나'))
assert.ok(smsHref('010-0000-1234', '가', true).startsWith('sms:01000001234&body='))

const read = t => { const rows = parseTable(t); return rowsToContacts(rows, guessColumns(rows)) }
const pickF = c => [c.no, c.name, c.phone, c.rel1, c.p1, c.rel2, c.p2]

// 제목 줄 — 위에 표 제목이 있고, 칸 순서가 달라도, 제목 칸 안에 줄바꿈이 있어도
const a = read('1학년 0반 명렬표\t\t\t\t\t\n번호\t성명\t생년월일\t아버지\t"학생\n휴대폰"\t어머니\n1\t홍길동\t2010-01-01\t1000000001\t1000000002\t1000000003\n2\t김보기\t\t\t010-0000-0004\t\n')
assert.deepEqual(a.map(pickF), [['1', '홍길동', '010-0000-0002', '아버지', '010-0000-0001', '어머니', '010-0000-0003'], ['2', '김보기', '010-0000-0004', '', '', '', '']])
const b = read('번호\t이름\t보호자 성명\t관계\t보호자 연락처\n1\t홍길동\t홍보기\t모\t010-0000-0001')
assert.deepEqual(pickF(b[0]), ['1', '홍길동', '', '모', '010-0000-0001', '', ''])
// 제목 줄이 없을 때, 빈칸으로 나눈 글
assert.deepEqual(pickF(read('3 홍길동 010 0000 0001 010-0000-0002')[0]), ['3', '홍길동', '010-0000-0001', '', '010-0000-0002', '', ''])
assert.deepEqual(read(''), [])

// 합치기 — 빈칸은 덮지 않고, 번호가 다른 같은 이름은 다른 학생
const m = mergeContacts(a, [blankContact({ no: '1', name: '홍길동', p1: '010-0000-0009' }), blankContact({ no: '7', name: '홍길동' })])
assert.deepEqual([m.added, m.updated, m.list.length], [1, 1, 3])
assert.equal(m.list[0].p1, '010-0000-0009')
assert.equal(m.list[0].phone, '010-0000-0002')
assert.equal(a[0].p1, '010-0000-0001') // 원래 목록은 그대로
assert.equal(findByName(m.list, '홍 길동').length, 2)

assert.deepEqual(numbersOf(a[0]).map(x => x.label), ['아버지', '어머니', '학생'])
// 복사한 목록을 다시 붙여 넣으면 그대로
assert.deepEqual(read(contactsToTSV(a)).map(pickF), a.map(pickF))
// 폰 가리기
const nav = (userAgent, maxTouchPoints = 0) => ({ userAgent, maxTouchPoints })
assert.deepEqual([nav('Linux; Android 14', 5), nav('iPhone', 5), nav('Macintosh', 5), nav('Macintosh'), nav('Windows NT 10.0', 10)].map(n => [onPhone(n), isIOS(n)]),
  [[true, false], [true, true], [true, true], [false, false], [false, false]])

// 누른 학생 이름으로 글이 바뀌고, 다른 학생에게 쓴 손글은 넘기지 않는다
const hr = { ...defaultHomeroom(), teacher: '김선생' }
const form = { start: '2026-11-05', end: '2026-11-05', name: '홍길동', reason: '질병', kind: '조퇴', docs: docsFor('질병') }
const msg = messageFor(hr, form, null, '김보기')
assert.ok(msg.includes('김보기 학생 질병 조퇴') && !msg.includes('홍길동'))
assert.equal(messageFor(hr, form, '고친 글', '홍길동'), '고친 글')
assert.equal(messageFor(hr, form, '홍길동 고친 글', '김보기'), null)
assert.equal(messageFor(hr, { ...form, name: '' }, '김보기 고친 글', '김보기'), '김보기 고친 글')
assert.equal(messageFor(hr, { ...form, name: '' }, '홍길동 고친 글', '김보기'), null)
console.log('PASS: contacts phone format, sms links, roster paste, merge, round trip')
