// 브라우저 시험이 같이 쓰는 것 — 빌드한 화면 내보내기, 바깥 인터넷 흉내, Playwright 찾기
import http from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

export function loadPlaywright(require, execSync) {
  try { return require('playwright') } catch { /* 전역 설치를 찾는다 */ }
  return require(path.join(execSync('npm root -g').toString().trim(), 'playwright'))
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' }
export function serveDist(dir = process.env.DIST || new URL('../dist/', import.meta.url).pathname) {
  return new Promise(done => {
    const s = http.createServer(async (q, r) => {
      const p = decodeURIComponent(new URL(q.url, 'http://x').pathname)
      const f = path.join(dir, p === '/' ? 'index.html' : path.normalize(p))
      try { const b = await readFile(f); r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b) } catch { r.writeHead(404); r.end() }
    }).listen(0, '127.0.0.1', () => done({ url: 'http://127.0.0.1:' + s.address().port + '/', close: () => s.close() }))
  })
}

const json = (r, b) => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(b) })
export async function mockNet(ctx, url) {
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url())
    if (r.request().url().startsWith(url)) return u.pathname === '/sw.js' ? r.abort() : r.continue()
    if (/^(data|blob|about):/.test(u.protocol)) return r.continue()
    if (u.hostname === 'open.neis.go.kr') {
      const what = u.pathname.split('/').pop()
      if (what === 'mealServiceDietInfo') return json(r, { [what]: [{ head: [] }, { row: [
        { MMEAL_SC_NM: '중식', DDISH_NM: '쌀밥 <br/>된장찌개 (5.6)<br/>돈까스 (1.2.5.6.10)<br/>배추김치 (9)<br/>아주아주긴이름의특별한메뉴샐러드 (1.5)', CAL_INFO: '812.3 Kcal' },
        { MMEAL_SC_NM: '석식', DDISH_NM: '비빔밥 (5.6)<br/>미역국', CAL_INFO: '700 Kcal' }] }] })
      if (what === 'schoolInfo') return json(r, { [what]: [{ head: [] }, { row: [{ SD_SCHUL_CODE: '0000001', SCHUL_NM: '한빛고등학교', SCHUL_KND_SC_NM: '고등학교', ATPT_OFCDC_SC_CODE: 'I10', ATPT_OFCDC_SC_NM: '세종특별자치시교육청', ORG_RDNMA: '세종특별자치시 어느로 1' }] }] })
      const y = Number(u.searchParams.get('AA_FROM_YMD').slice(0, 4))
      const ev = (d, n, s = '') => ({ AA_YMD: d, EVENT_NM: n, SBTR_DD_SC_NM: s, ONE_GRADE_EVENT_YN: 'Y', TW_GRADE_EVENT_YN: 'Y', THREE_GRADE_EVENT_YN: 'Y', SCHUL_CRSE_SC_NM: '고등학교' })
      return json(r, { [what]: [{ head: [] }, { row: [ev(y + '0302', '입학식'), ev(y + '0427', '1차 지필평가'), ev(y + '0428', '1차 지필평가'), ev(y + '0629', '2차 지필평가'), ev(y + '0716', '여름방학식'), ev(y + '0817', '개학식'), ev(y + '1019', '1차 지필평가'), ev(y + '1210', '2차 지필평가'), ev(y + '1231', '겨울방학식'), ev(y + 1 + '0203', '개학식'), ev(y + 1 + '0205', '졸업식')] }] })
    }
    if (u.hostname === 'api.open-meteo.com') {
      const t0 = Date.now(), time = Array.from({ length: 1200 }, (_, i) => new Date(t0 + (i - 600) * 864e5).toISOString().slice(0, 10))
      return json(r, { current: { temperature_2m: 12.4, weather_code: 61 }, daily: { time, weather_code: time.map(() => 61), temperature_2m_max: time.map(() => 18), temperature_2m_min: time.map(() => 7), precipitation_probability_max: time.map(() => 80) } })
    }
    if (u.hostname === 'air-quality-api.open-meteo.com') return json(r, { current: { pm10: 40, pm2_5: 20 } })
    if (u.hostname === 'geocoding-api.open-meteo.com') return json(r, { results: [{ name: '평택시', admin1: '경기도', latitude: 36.99, longitude: 127.1 }] })
    return r.abort()
  })
}
