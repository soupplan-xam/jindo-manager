import assert from 'node:assert/strict'
import { cleanClips, groupsOf, linkOf, listOf, loadSecrets, nextLabel, saveSecrets } from '../src/clips.js'
import { coerceData, defaultData } from '../src/storage.js'
import { syncJSON } from '../src/sync.js'

assert.equal(linkOf('https://example.com/a?b=1'), 'https://example.com/a?b=1')
assert.equal(linkOf('수리대장 https://example.com/a'), 'https://example.com/a')
assert.equal(linkOf('docs.example.com/x'), 'https://docs.example.com/x')
for (const v of ['javascript:alert(1)', '내선 1234', '1.5', 'a@example.com', '', undefined]) assert.equal(linkOf(v), '')

assert.deepEqual(['1반', '9반', '1-3', '교무실', ''].map(nextLabel), ['2반', '10반', '1-4', '', ''])

const clips = [{ id: 'a', name: '수리대장', value: 'https://example.com', pin: false }, { id: 'b', name: '내선', value: '1234', pin: false }]
const secrets = [{ id: 'c', name: '태블릿', group: '', pin: true, rows: [{ label: '1반', value: 'pw-zz' }] }]
assert.deepEqual(listOf(clips, secrets).map(c => c.id), ['c', 'b', 'a'])
assert.deepEqual(listOf(clips, secrets, '수 리').map(c => c.id), ['a'])
assert.deepEqual(listOf(clips, secrets, '1반').map(c => c.id), ['c'])
assert.deepEqual(listOf(clips, secrets, 'zz'), []) // 비밀번호 값으로는 찾지 않는다

// 링크는 저장·연동에 실리고 비밀번호는 실리지 않는다. 예전 파일도 열린다
const mem = {}
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v) }, removeItem: k => { delete mem[k] } }
saveSecrets(secrets)
assert.deepEqual(loadSecrets(), secrets)
const json = syncJSON(coerceData({ ...defaultData(), clips }))
assert.ok(json.includes('https://example.com') && !json.includes('pw-zz'))
const old = defaultData(); delete old.clips
assert.deepEqual(coerceData(old).clips, [])
assert.deepEqual(cleanClips([null, { id: 'x' }, { id: 'y', name: '가' }]), [{ id: 'y', name: '가', value: '', group: '', pin: false }]) // 묶음이 없던 때 넣은 것도 그대로
assert.deepEqual(groupsOf([{ group: '평가' }, {}, { group: '행정' }], [{ group: '평가' }]), [{ name: '평가', n: 2 }, { name: '행정', n: 1 }, { name: '', n: 1 }])
assert.deepEqual(listOf([{ id: 'a', name: '가', value: '', group: '행정' }], [], '행정').map(c => c.id), ['a'])
saveSecrets([])
assert.deepEqual(Object.keys(mem), [])
console.log('PASS: clips links, search, class labels, passwords stay out of synced data')
