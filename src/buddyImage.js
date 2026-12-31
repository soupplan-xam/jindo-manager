// 캐릭터 그림 — 줄여서 글자(data URL)로 바꿔 data.mealCfg 에 함께 저장한다. 그래야 휴대폰에서도 같은 캐릭터가 나온다.
// 온라인 저장 칸(문서 하나 90만 자)을 나눠 쓰므로 그림 합계와 전체 크기를 제한한다.
import { syncJSON } from './sync.js'
import { mealCfgOf, patchMealCfg, fromOldConfig } from './buddy.js'

export const IMG_TOTAL = 380000
const DOC_MAX = 850000
export const imgTotal = sets => sets.reduce((a, s) => a + (s.lib || []).reduce((b, x) => b + x.src.length, 0), 0)
export const fits = data => imgTotal(mealCfgOf(data).sets) <= IMG_TOTAL && new TextEncoder().encode(syncJSON(data)).length <= DOC_MAX
export const FULL_MSG = '그림을 더 넣을 자리가 없어요. 안 쓰는 그림을 지우고 다시 넣어 주세요.'

export async function shrinkImage(file) {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    let out = ''
    for (const size of [256, 200, 150, 110]) {
      const w = img.naturalWidth || size, h = img.naturalHeight || size
      const k = Math.min(1, size / Math.max(w, h))
      const cv = document.createElement('canvas')
      cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k))
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height)
      out = cv.toDataURL('image/webp', 0.86) // 사파리는 webp 로 못 만들어 png 가 나온다
      if (out.length <= 60000) break
    }
    return out
  } catch {
    throw new Error('「' + file.name + '」은 읽을 수 없는 그림이에요.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

// 예전 급식알리미 폴더(config.json + images)를 이 기기 안에서 읽어 옮긴다. 파일을 다른 곳으로 보내지 않는다.
// → { apply(data), skipped } — apply 는 setData 에 넘긴다
export async function readOldFolder(fileList) {
  const files = [...fileList]
  const cf = files.find(f => f.name === 'config.json')
  if (!cf) throw new Error('config.json 이 없어요. GupsikAlimi 폴더를 골라 주세요.')
  let raw
  try { raw = JSON.parse(await cf.text()) } catch { throw new Error('config.json 을 읽지 못했어요.') }
  const old = fromOldConfig(raw)
  const byName = new Map(files.filter(f => f !== cf).map(f => [f.name, f]))
  let total = 0, skipped = 0
  const sets = old.sets.map(s => ({ id: s.id, name: s.name, burst: s.burst, poke: s.poke, lines: s.lines, images: {}, lib: [] }))
  // 표정에 쓰는 그림을 모든 캐릭터에서 먼저 넣고, 남는 자리에 나머지를 넣는다
  for (const onlyMood of [true, false]) {
    for (let i = 0; i < sets.length; i++) {
      const m = old.sets[i].moods
      for (const name of old.sets[i].files) {
        const mood = Object.values(m).includes(name)
        if (mood !== onlyMood) continue
        const f = byName.get(name)
        if (!f) { skipped++; continue }
        let src
        try { src = await shrinkImage(f) } catch { skipped++; continue }
        if (total + src.length > IMG_TOTAL) { skipped++; continue }
        total += src.length
        const id = newId()
        sets[i].lib.push({ id, src })
        for (const k of ['base', 'happy', 'sad']) if (m[k] === name) sets[i].images[k] = id
      }
    }
  }
  return {
    skipped,
    apply: d => ({ ...patchMealCfg(d, { ...old.cfg, sets }), school: d.school || old.school, weatherLoc: d.weatherLoc || old.place }),
  }
}
