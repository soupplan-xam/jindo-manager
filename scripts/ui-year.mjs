// 새 학년 넘어가기 시험 — 겨울방학·3월·1학기 말이라고 치고 실제로 눌러 본다: 시작 → 비었는지 → 지난 기록 보기(고쳐지지 않는지) → 되돌리기 → 지우기
//   npm run build && node scripts/ui-year.mjs   (SHOT=폴더 를 주면 화면을 찍어 둔다)
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { seedData, seedState } from './ui-seed.mjs'
import { serveDist, mockNet, loadPlaywright } from './ui-kit.mjs'

const { chromium } = loadPlaywright(createRequire(import.meta.url), execSync)
const server = await serveDist()
const browser = await chromium.launch()
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, SMALL = { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true }, PC = { viewport: { width: 1440, height: 900 } }

async function open(size, now, state) {
  const ctx = await browser.newContext({ ...size, timezoneId: 'Asia/Seoul', locale: 'ko-KR' })
  ctx.setDefaultTimeout(5000)
  await mockNet(ctx, server.url)
  await ctx.addInitScript(s => { if (!location.protocol.startsWith('http') || localStorage.getItem('jindo.data.v1')) return; for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v) }, seedData(state))
  const page = await ctx.newPage(), errors = []
  await page.clock.install({ time: new Date(now + '+09:00') })
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(server.url)
  await page.waitForSelector('[role=tab]')
  const t = {
    ctx, page, errors,
    data: () => page.evaluate(() => JSON.parse(localStorage.getItem('jindo.data.v1'))),
    phone: () => page.evaluate(() => ['contacts', 'papers', 'secrets'].map(k => localStorage.getItem('jindo.' + k + '.v1'))),
    shot: async n => { if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/' + n + '.png' }) },
    fits: async where => assert.ok(await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1), where + ': 옆으로 넘침'),
    settings: async () => { await page.getByTitle('설정', { exact: true }).click(); await page.getByRole('button', { name: '새 학기 · 지난 기록' }).click() },
  }
  return t
}

async function newYear(size, name, now) {
  const t = await open(size, now), { page } = t
  const before = await t.data(), phone = await t.phone()
  await t.settings()
  await page.getByRole('button', { name: '2027학년도 1학기 시작' }).click()
  await t.shot(name + '-1-confirm'); await t.fits(name + ' 확인')
  await page.getByRole('button', { name: '보관하고 시작' }).click()
  await page.waitForTimeout(100)
  await t.shot(name + '-2-setup'); await t.fits(name + ' 수정 화면')
  let d = await t.data()
  assert.deepEqual([d.classes, d.pattern, d.perfs, d.semStart, d.archives.length], [[], {}, [], '2027-03-02', 1])
  assert.equal(d.clips.length, 2)
  assert.deepEqual(await t.phone(), phone, '폰에만 있는 것은 그대로')
  assert.ok(!/010-|홍길동|김보기/.test(JSON.stringify(d)), '연락처가 data 에 섞임')
  // 시간표가 나오기 전에도 나머지 화면을 쓸 수 있다
  await page.getByRole('button', { name: '완료', exact: true }).click()
  for (const tab of ['달력', '수행', '담임', '초근', '여비', '모음', '진도표']) { await page.getByRole('tab', { name: new RegExp('^' + tab) }).click(); await page.waitForTimeout(50); await t.fits(name + ' ' + tab) }
  await t.shot(name + '-3-grid')
  // 지난 기록 보기
  await t.settings()
  await page.getByRole('button', { name: '2026학년도 2학기 보기' }).click()
  await page.getByText('보관한 기록입니다').waitFor()
  const saved = JSON.stringify(await t.data())
  await t.shot(name + '-4-past')
  for (const tab of ['달력', '수행', '초근', '여비']) { await page.getByRole('tab', { name: tab }).click(); await page.waitForTimeout(50); await t.fits(name + ' 지난 ' + tab); await t.shot(name + '-5-past-' + tab) }
  await page.getByRole('tab', { name: '수행' }).click()
  assert.ok(await page.locator('text=서술형 1회').count() || await page.locator('input[value="서술형 1회"]').count())
  await page.getByLabel('새 수행평가 이름').fill('고치기'); await page.keyboard.press('Enter')
  await page.getByText('지난 기록은 보기만 할 수 있습니다').waitFor()
  assert.equal(JSON.stringify(await t.data()), saved, '지난 기록을 보는 동안 저장된 것이 바뀜')
  await page.getByRole('button', { name: '지금으로 돌아가기' }).click()
  // 새로 적고, 다시 열고, 되돌리기
  await page.getByRole('tab', { name: /^수행/ }).click()
  await page.getByLabel('새 수행평가 이름').fill('새 학년 평가'); await page.keyboard.press('Enter')
  await page.reload(); await page.waitForSelector('[role=tab]')
  await t.settings()
  await page.getByRole('button', { name: '2026학년도 2학기 기록으로 되돌리기' }).click()
  await page.waitForTimeout(50)
  d = await t.data()
  for (const k of ['classes', 'pattern', 'perfs', 'todos', 'trips', 'overtime', 'events', 'secContents', 'semStart', 'semEnd']) assert.deepEqual(d[k], before[k], '되돌린 뒤 ' + k)
  assert.deepEqual(d.archives.map(a => a.year), [2027])
  // 지우기는 한 번 더 묻고, 실행 취소가 된다
  await page.getByRole('button', { name: '2027학년도 1학기 지우기' }).click()
  await page.getByRole('button', { name: '지우기', exact: true }).first().click()
  await page.waitForTimeout(50)
  assert.equal((await t.data()).archives.length, 0)
  await t.shot(name + '-6-settings')
  assert.deepEqual(t.errors, [])
  await t.ctx.close()
}

async function newTerm() {
  const s = { ...seedState(), semStart: '2026-03-02', semEnd: '2026-07-17' }
  const t = await open(PC, '2026-07-20T10:00:00', s), { page } = t
  await t.shot('term-banner')
  await page.getByRole('button', { name: '새 학기 시작' }).click()
  await page.getByRole('button', { name: '2026학년도 2학기 시작' }).click()
  await page.getByRole('button', { name: '보관하고 시작' }).click()
  await page.waitForTimeout(50)
  let d = await t.data()
  assert.deepEqual([d.classes.length, d.secContents, d.archives[0].sem], [5, {}, 1])
  await page.getByRole('button', { name: '완료', exact: true }).click()
  await page.waitForTimeout(50); await t.shot('term-grid')
  // 방학에 미리 준비해도 학기 첫 주가 보인다
  const head = (await page.locator('body').innerText()).includes('8.17 – 8.21')
  assert.ok(head, '학기 첫 주가 보이지 않음')
  await page.reload(); await page.waitForSelector('[role=tab]')
  assert.ok((await page.locator('body').innerText()).includes('8.17 – 8.21'))
  assert.equal(await page.getByRole('button', { name: '새 학기 시작' }).count(), 0)
  assert.deepEqual(t.errors, [])
  await t.ctx.close()
}

const jobs = { 'pc': () => newYear(PC, 'pc', '2027-03-02T08:10:00'), 'phone': () => newYear(PHONE, 'phone', '2027-01-04T09:00:00'), 'small': () => newYear(SMALL, 'small', '2027-03-02T08:10:00'), '2학기': newTerm }
const r = await Promise.allSettled(Object.values(jobs).map(f => f()))
await browser.close(); server.close()
r.forEach((x, i) => { if (x.status === 'rejected') console.log('✗ ' + Object.keys(jobs)[i] + ': ' + x.reason.message.slice(0, 700)) })
const bad = r.some(x => x.status === 'rejected')
console.log(bad ? 'FAIL: 새 학년 넘어가기' : 'PASS: 새 학년·새 학기 시작, 지난 기록 보기·되돌리기·지우기')
process.exit(bad ? 1 : 0)
