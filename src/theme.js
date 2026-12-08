// 화면 색 테마 — data.cfg.theme 에 저장(기기 연동으로 다른 기기·위젯도 같이 바뀐다).
// glass: 예전 유리 느낌(번지는 바탕 + 반투명 카드). 나머지는 파스텔 바탕 + 흰 카드.
// 색은 CSS 변수(--accent 등)로 바꾸므로 화면 곳곳의 GREEN 등은 그대로 두면 된다(index.css).
export const THEMES = [
  { k: 'sky', n: '하늘', page: '#E3EFF9', accent: '#1F82C4' },
  { k: 'pink', n: '분홍', page: '#F6E3E7', accent: '#B4677A' },
  { k: 'lemon', n: '노랑', page: '#F7EDCF', accent: '#B3842A' },
  { k: 'lilac', n: '보라', page: '#E8E4F6', accent: '#6E5DB8' },
  { k: 'mint', n: '민트', page: '#DFF1EA', accent: '#2E8A6C' },
  { k: 'latte', n: '베이지', page: '#EFE6DA', accent: '#8A6446' },
  { k: 'glass', n: '유리 (예전)', page: '#EEF4FB', accent: '#1284CA' },
]
export const themeOf = k => THEMES.find(t => t.k === k) || THEMES[0]

export function applyTheme(k, doc = document) {
  const t = themeOf(k)
  const root = doc.documentElement
  root.dataset.theme = t.k
  root.classList.toggle('pastel', t.k !== 'glass')
}
