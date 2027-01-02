// 화면 훑기 — 모든 탭을 폰·컴퓨터 크기와 여러 날짜에서 열고, 누를 수 있는 것을 하나씩 눌러 보며
// 화면이 죽지 않는지·글자가 깨지지 않는지·옆으로 넘치지 않는지 본다. 끝으로 아무거나 마구 눌러 본다.
//   npm run build && node scripts/ui-check.mjs [grid|calendar|… ] [--monkey=횟수] [--seed=숫자] [--quick] [--size=0~4] [--date=0~2] [--walk]
// Playwright 가 있어야 한다(package.json 에는 넣지 않았다). 바깥 인터넷은 전부 흉내 낸 답으로 막는다.
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { seedData, seedState } from './ui-seed.mjs'
import { startTerm } from '../src/years.js'
import { coerceData } from '../src/storage.js'
import { serveDist, mockNet, loadPlaywright } from './ui-kit.mjs'

const args = process.argv.slice(2)
const opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? Number(a.split('=')[1]) : d }
const only = args.filter(a => !a.startsWith('--'))
const quick = args.includes('--quick')
const MONKEY = opt('monkey', quick ? 40 : 150), SEED = opt('seed', 1), WORKERS = opt('workers', 6)

const SIZES = [
  { name: '폰 320', viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true },
  { name: '폰 390', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  { name: '태블릿 820', viewport: { width: 820, height: 1100 }, hasTouch: true },
  { name: 'PC 1440', viewport: { width: 1440, height: 900 } },
  { name: '폰 320 더 크게', viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, fontScale: 1.25 },
]
// 평일 학기 중 · 학기 말 고사 뒤(일요일) · 학년이 바뀌고 새 설정 전
const DATES = ['2026-10-14T10:20:00', '2026-12-20T21:00:00', '2027-03-02T08:10:00']
const VIEWS = ['진도표', '달력', '수행', '담임', '초근', '여비', '모음', '설정', '수정', '급식', '위젯', '캐릭터', '새학년', '지난']
// 새 학년을 막 시작한 상태(반·시간표가 비어 있고 지난 기록이 하나 있다)
const rolled = () => seedData(startTerm(coerceData(seedState()), { year: 2027, sem: 1 }, '2026-12-20'))

const problems = new Map()
const report = (where, what) => { const k = what; if (!problems.has(k)) { problems.set(k, where); console.log('✗ ' + what + '\n    ' + where) } }

const { chromium } = loadPlaywright(createRequire(import.meta.url), execSync)
const server = await serveDist()
const browser = await chromium.launch()

// 화면에서 눌러 볼 것들 — 버튼·입력칸·고르는 칸과, 손가락 모양 커서를 가진 칸
const TARGETS = () => {
  const seen = new Set(), out = []
  const vis = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && !el.disabled && !el.closest('.print-sheet') }
  for (const el of document.querySelectorAll('button, select, input, textarea, summary, label, a[href], [role=button], div, span, td')) {
    const native = /^(BUTTON|SELECT|INPUT|TEXTAREA|SUMMARY|A)$/.test(el.tagName)
    if (!native && (getComputedStyle(el).cursor !== 'pointer' || (el.parentElement && getComputedStyle(el.parentElement).cursor === 'pointer'))) continue
    if (!vis(el) || seen.has(el)) continue
    seen.add(el); out.push(el)
  }
  window.__t = out
  return out.map(el => (el.getAttribute('aria-label') || el.title || el.innerText || el.placeholder || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40))
}
const BAD = () => {
  const out = []
  const root = document.getElementById('root')
  if (!root || !root.innerText.trim()) { out.push('화면이 비었다(죽었다)'); return out }
  const t = root.innerText + ' ' + [...document.querySelectorAll('input, textarea')].map(e => e.value).join(' ')
  const m = /.{0,20}(\bNaN\b|undefined|Invalid Date|\[object|D--\d|\bnull\b|Infinity).{0,20}/.exec(t.replace(/\s+/g, ' '))
  if (m) out.push('깨진 글자: ' + m[0])
  const de = document.scrollingElement
  if (de.scrollWidth > innerWidth + 1) {
    const w = [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).pop()
    out.push('옆으로 넘침 ' + (de.scrollWidth - innerWidth) + 'px: ' + (w ? (w.innerText || w.className || w.tagName).toString().slice(0, 30).replace(/\s+/g, ' ') : ''))
  }
  for (const b of document.querySelectorAll('button')) {
    const r = b.getBoundingClientRect()
    if (r.width < 2 || (r.right <= innerWidth + 1 && r.left >= -1)) continue
    let p = b.parentElement, scroll = false
    while (p) { if (/(auto|scroll)/.test(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth) { scroll = true; break } p = p.parentElement }
    if (!scroll && getComputedStyle(b).visibility !== 'hidden') { out.push('화면 밖 버튼: ' + (b.innerText || b.title || b.getAttribute('aria-label'))); break }
  }
  return out
}

const big = (seed, fontScale) => { if (!fontScale) return seed; const d = JSON.parse(seed['jindo.data.v1']); d.cfg = { ...d.cfg, fontScale }; return { ...seed, 'jindo.data.v1': JSON.stringify(d) } }
async function openPage({ fontScale, ...size }, date, view) {
  const ctx = await browser.newContext({ ...size, name: undefined, timezoneId: 'Asia/Seoul', locale: 'ko-KR', acceptDownloads: true })
  ctx.setDefaultTimeout(4000)
  await mockNet(ctx, server.url)
  const where = { text: size.name + ' · ' + date.slice(0, 10) + ' · ' + view }
  await ctx.addInitScript(s => {
    window.print = () => {}
    if (!location.protocol.startsWith('http') || sessionStorage.getItem('keep')) return // 다시 열기 시험은 저장된 것 그대로
    localStorage.clear()
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v)
  }, big(view === '새학년' || view === '지난' ? rolled() : seedData(), fontScale))
  const page = await ctx.newPage()
  await page.clock.install({ time: new Date(date + '+09:00') })
  page.on('dialog', d => d.accept().catch(() => {}))
  page.on('pageerror', e => report(where.text, '오류: ' + e.message.split('\n')[0]))
  page.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load|frame-ancestors|fetching the script|net::|auth\/|Firestore|CORS/.test(m.text())) report(where.text, '콘솔 오류: ' + m.text().slice(0, 220)) })
  return { ctx, page, where }
}
let nth = 0
async function goView(page, view) {
  await page.goto(server.url + '?n=' + nth++ + (view === '위젯' ? '#widget' : view === '캐릭터' ? '#buddy' : ''))
  await page.waitForSelector('#root *')
  if (view === '위젯' || view === '캐릭터') { /* 그대로 */ }
  else if (view === '새학년') await page.getByRole('tab', { name: /^진도표/ }).click()
  else if (view === '지난') {
    await page.getByTitle('설정', { exact: true }).click()
    await page.getByRole('button', { name: '새 학기 · 지난 기록' }).click()
    await page.getByRole('button', { name: '2026학년도 2학기 보기' }).click()
  } else if (view === '설정') await page.getByTitle('설정', { exact: true }).click()
  else if (view === '수정') await page.getByTitle('학기·시간표·일정 수정').click()
  else if (view === '급식') await page.getByRole('button', { name: '급식' }).first().click()
  else await page.getByRole('tab', { name: new RegExp('^' + view) }).first().click()
  await page.waitForTimeout(60)
}
const check = async (page, where) => { for (const b of await page.evaluate(BAD).catch(() => [])) report(where, b) }
const press = async (page, i, rnd = () => 0.5) => page.evaluate(([i, r]) => {
  const el = window.__t && window.__t[i]
  if (!el || !el.isConnected) return
  const set = v => { const P = el.tagName === 'SELECT' ? HTMLSelectElement : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement : HTMLInputElement; Object.getOwnPropertyDescriptor(P.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })) }
  if (el.tagName === 'A') return
  el.scrollIntoView({ block: 'center' })
  if (el.tagName === 'SELECT') { const o = [...el.options].filter(x => !x.disabled); set(o[Math.floor(r * o.length)].value); return }
  if (el.tagName === 'INPUT' && el.type === 'file') return
  const o = { bubbles: true, cancelable: true, view: window, clientX: el.getBoundingClientRect().left + 3, clientY: el.getBoundingClientRect().top + 3 }
  for (const t of ['pointerdown', 'mousedown']) { try { el.dispatchEvent(new (t[0] === 'p' ? PointerEvent : MouseEvent)(t, { ...o, pointerId: 1 })) } catch { /* 끌기 손잡이 */ } }
  for (const t of ['pointerup', 'mouseup']) el.dispatchEvent(new (t[0] === 'p' ? PointerEvent : MouseEvent)(t, { ...o, pointerId: 1 }))
  el.focus && el.focus()
  el.click()
  if (/^(INPUT|TEXTAREA)$/.test(el.tagName) && !/^(checkbox|radio|color|range|file)$/.test(el.type)) {
    const v = { number: ['', '0', '7', '999'], time: ['', '00:00', '23:59', '08:40'], date: ['', '2026-02-30', '2027-01-05'] }[el.type] || ['', '3시 회의', '가나다라마바사아자차카타파하 아주 긴 글을 넣어도 괜찮은지', '12']
    set(v[Math.floor(r * v.length)])
  }
}, [i, rnd()])

// 하나씩 눌러 보기
async function walk({ size, date, view }) {
  const { ctx, page, where } = await openPage(size, date, view)
  const base = where.text
  try {
    await goView(page, view)
    await check(page, base)
    const names = await page.evaluate(TARGETS)
    // 모양이 같은 칸(달력 날짜 등)은 처음·가운데·끝만
    const groups = new Map()
    names.forEach((n, i) => { const k = n.replace(/\d+/g, '#').slice(0, 14); groups.set(k, [...(groups.get(k) || []), i]) })
    const picks = [...groups.values()].flatMap(l => (l.length <= 4 ? l : [l[0], l[l.length >> 1], l[l.length - 1]]))
    for (const i of picks) {
      where.text = base + ' › ' + names[i]
      // 한 번 누른 뒤에는 처음 상태로 되돌려 다음 것을 누른다
      await goView(page, view)
      await page.evaluate(TARGETS)
      await press(page, i)
      await page.waitForTimeout(60)
      await check(page, where.text)
      await page.clock.runFor(1500)
      await check(page, where.text + ' (잠시 뒤)')
    }
    return picks.length
  } catch (e) { report(where.text, '시험이 멈춤: ' + e.message.split('\n')[0]); return 0 } finally { await ctx.close() }
}
// 마구 누르기
function rng(a) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
async function monkey({ size, date, view, seed }) {
  const { ctx, page, where } = await openPage(size, date, view)
  const r = rng(seed), trail = []
  try {
    await goView(page, view)
    for (let n = 0; n < MONKEY; n++) {
      const names = await page.evaluate(TARGETS)
      if (!names.length) break
      const i = Math.floor(r() * names.length)
      trail.push(names[i])
      where.text = size.name + ' · ' + date.slice(0, 10) + ' · ' + view + ' 마구 누르기(seed ' + seed + ') ' + trail.slice(-6).join(' › ')
      await press(page, i, r)
      if (r() < 0.15) await page.keyboard.press('Escape')
      await page.clock.runFor(r() < 0.2 ? 1500 : 30)
      await check(page, where.text)
    }
    // 저장된 것을 다시 읽어도 그대로 열린다
    await page.evaluate(() => sessionStorage.setItem('keep', '1')); await page.reload(); await page.waitForTimeout(80); await check(page, where.text + ' › 다시 열기')
    return MONKEY
  } catch (e) { report(where.text, '시험이 멈춤: ' + e.message.split('\n')[0]); return 0 } finally { await ctx.close() }
}

// 글씨를 키워도 칸을 누르면 그 칸 바로 옆에 메뉴가 뜬다
async function menuSpot() {
  const { ctx, page, where } = await openPage({ ...SIZES[3], fontScale: 1.25 }, DATES[0], '진도표')
  try {
    await goView(page, '진도표')
    const cell = page.getByText('1-3', { exact: true }).locator('visible=true').last()
    await cell.click()
    const a = await cell.boundingBox(), b = await page.locator('.glass-strong').last().boundingBox()
    if (b.x - a.x > 20 || a.x - b.x > 300 || b.y - (a.y + a.height) > 150 || a.y - (b.y + b.height) > 150) report(where.text + ' 글씨 더 크게', '칸 메뉴가 칸에서 떨어져 뜬다')
    return 1
  } catch (e) { report(where.text, '시험이 멈춤: ' + e.message.split('\n')[0]); return 0 } finally { await ctx.close() }
}

const sizeOnly = opt('size', -1), dateOnly = opt('date', -1)
const shard = (size, date) => (sizeOnly < 0 || SIZES[sizeOnly] === size) && (dateOnly < 0 || DATES[dateOnly] === date)
const jobs = !only.length || only.includes('진도표') ? [menuSpot] : []
for (const view of VIEWS) {
  if (only.length && !only.includes(view)) continue
  for (const size of SIZES) for (const date of DATES) {
    if (view === '위젯' && size.isMobile) continue
    if (shard(size, date) && (!quick || (date === DATES[0] && (size === SIZES[1] || size === SIZES[3])))) jobs.push(() => walk({ size, date, view }))
  }
  SIZES.forEach((size, i) => { if (!args.includes('--walk') && shard(size, DATES[i % DATES.length]) && !(view === '위젯' && size.isMobile)) { const seed = SEED * 100 + jobs.length; jobs.push(() => monkey({ size, date: DATES[i % DATES.length], view, seed })) } })
}
const total = jobs.length; let n = 0, doneJobs = 0
const tick = setInterval(() => console.log('… ' + doneJobs + '/' + total), 60000)
await Promise.all(Array.from({ length: WORKERS }, async () => { for (let j; (j = jobs.shift());) { n += await j(); doneJobs++ } }))
clearInterval(tick)
await browser.close(); server.close()
console.log((problems.size ? 'FAIL: 문제 ' + problems.size + '가지' : 'PASS: 문제 없음') + ' — ' + n + '번 눌러 봄')
process.exit(problems.size ? 1 : 0)
