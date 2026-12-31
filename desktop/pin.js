// 바탕화면에 붙이기 (윈도우 전용)
// - 위젯 창의 소유자를 바탕화면(Progman)으로 바꿔 「바탕화면 보기(Win+D)」에도 숨지 않게 하고,
//   다른 창들 뒤 맨 아래에 둔다. 바탕화면 아이콘처럼 늘 깔려 있게 하는 방식이다.
// - user32.dll 함수 몇 개만 koffi 로 부른다. 실패해도 위젯은 그대로 동작한다(그냥 맨 아래 창).
let api = null

function load() {
  if (api !== null) return api
  api = false
  if (process.platform !== 'win32') return api
  try {
    const koffi = require('koffi')
    const u = koffi.load('user32.dll')
    api = {
      FindWindowW: u.func('intptr_t __stdcall FindWindowW(str16 cls, str16 name)'),
      SetWindowLongPtrW: u.func('intptr_t __stdcall SetWindowLongPtrW(intptr_t hwnd, int index, intptr_t value)'),
      GetForegroundWindow: u.func('intptr_t __stdcall GetForegroundWindow()'),
      GetClassNameW: u.func('int __stdcall GetClassNameW(intptr_t hwnd, _Out_ uint16_t *buf, int max)'),
      GetWindowLongPtrW: u.func('intptr_t __stdcall GetWindowLongPtrW(intptr_t hwnd, int index)'),
      GetWindowRect: u.func('bool __stdcall GetWindowRect(intptr_t hwnd, _Out_ int32_t *rect)'),
      SetWindowPos: u.func('bool __stdcall SetWindowPos(intptr_t hwnd, intptr_t after, int x, int y, int cx, int cy, uint32_t flags)'),
    }
  } catch (e) {
    console.error('바탕화면 붙이기를 쓸 수 없습니다:', e)
  }
  return api
}

const hwndOf = win => {
  const b = win.getNativeWindowHandle()
  return b.length >= 8 ? b.readBigInt64LE(0) : BigInt(b.readInt32LE(0))
}

const GWLP_HWNDPARENT = -8
const HWND_BOTTOM = 1
const SWP_NOSIZE = 0x0001
const SWP_NOMOVE = 0x0002
const SWP_NOACTIVATE = 0x0010

// 다른 창들 뒤 맨 아래로
function toBottom(win) {
  const a = load()
  if (!a || !win || win.isDestroyed()) return
  try { a.SetWindowPos(hwndOf(win), HWND_BOTTOM, 0, 0, 0, 0, SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE) } catch { /* 무시 */ }
}

// 바탕화면 소유로 만들고 맨 아래로. 됐으면 true
function pinToDesktop(win) {
  const a = load()
  if (!a || !win || win.isDestroyed()) return false
  try {
    const progman = a.FindWindowW('Progman', null)
    if (!progman) return false
    a.SetWindowLongPtrW(hwndOf(win), GWLP_HWNDPARENT, progman)
    toBottom(win)
    return true
  } catch (e) {
    console.error(e)
    return false
  }
}

// 지금 쓰는 창이 화면을 다 덮는 전체 화면(발표·동영상)이면 그 자리 { x, y, width, height }(실제 픽셀), 아니면 null.
// 최대화한 보통 창(제목 표시줄 있음)과 바탕화면은 뺀다
const GWL_STYLE = -16
const WS_CAPTION = 0x00C00000
const SHELL = ['Progman', 'WorkerW', 'Shell_TrayWnd', 'Windows.UI.Core.CoreWindow', 'XamlExplorerHostIslandWindow']
function fullscreenRect() {
  const a = load()
  if (!a) return null
  try {
    const h = a.GetForegroundWindow()
    if (!h) return null
    const buf = new Uint16Array(128)
    const n = a.GetClassNameW(h, buf, 128)
    if (SHELL.includes(String.fromCharCode(...buf.slice(0, n)))) return null
    if ((Number(BigInt.asUintN(32, BigInt(a.GetWindowLongPtrW(h, GWL_STYLE)))) & WS_CAPTION) === WS_CAPTION) return null
    const r = new Int32Array(4)
    if (!a.GetWindowRect(h, r)) return null
    return { x: r[0], y: r[1], width: r[2] - r[0], height: r[3] - r[1] }
  } catch { return null }
}

module.exports = { pinToDesktop, toBottom, fullscreenRect }
