// 진도계획표 바탕화면 위젯 (윈도우)
// - 배포된 진도계획표(#widget)를 테두리 없는 작은 창으로 띄운다. 웹을 고치면 위젯도 바로 바뀐다.
//   (윈도우에서 투명 창은 크기 조절이 안 되므로 불투명 창 + 창 투명도(setOpacity)를 쓴다)
// - 알림 영역(트레이) 아이콘: 위젯 보이기/숨기기, 진도계획표 열기, 항상 위, 자동 실행, 종료.
// - 창 위치·크기·항상 위 설정을 기억한다.
// - 바탕화면 모드: 창 바탕을 투명하게 하고 바탕화면에 붙인다(다른 창들 뒤, Win+D에도 남음).
//   날짜·할 일·버튼 위가 아닌 빈 곳은 마우스가 그대로 통과해 바탕화면 아이콘을 누를 수 있다.
//   투명 창은 윈도우에서 크기를 끌어 바꿀 수 없어서, 위치·크기는 일반 모드에서 맞춘다.
const { app, BrowserWindow, Tray, Menu, ipcMain, shell, nativeImage, screen } = require('electron')
const path = require('path')
const fs = require('fs')
const { pinToDesktop, toBottom, fullscreenRect } = require('./pin.js')

// JINDO_URL 은 시험용(로컬 화면으로 띄울 때)
const APP_URL = process.env.JINDO_URL || 'https://soupplan-xam.github.io/jindo-manager/'
const ORIGIN = new URL(APP_URL).origin
// 구글 로그인 창 등 앱 안에서 열어도 되는 주소
const AUTH_HOSTS = [/(^|\.)accounts\.google\.com$/, /(^|\.)firebaseapp\.com$/, /(^|\.)googleapis\.com$/]

if (!app.requestSingleInstanceLock()) {
  app.quit()
}

// 구글 로그인이 '안전하지 않은 브라우저'로 막지 않도록 일반 크롬과 같은 이름을 쓴다
app.userAgentFallback = app.userAgentFallback.replace(/ Electron\/\S+/, '').replace(/ jindo-desktop\/\S+/, '').replace(/ 진도계획표 위젯\/\S+/, '')

const stateFile = () => path.join(app.getPath('userData'), 'widget-state.json')
function readState() {
  try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')) } catch { return {} }
}
function writeState(p) {
  try { fs.writeFileSync(stateFile(), JSON.stringify({ ...readState(), ...p })) } catch { /* 무시 */ }
}

let widget = null
let buddy = null
let main = null
let tray = null
const icon = () => nativeImage.createFromPath(path.join(__dirname, 'build', 'icon.png'))

const webPreferences = {
  preload: path.join(__dirname, 'preload.js'),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  spellcheck: false,
}

// 진도계획표 밖으로 나가는 링크는 기본 브라우저로, 로그인 창만 앱 안에서 연다
function guard(win) {
  win.webContents.on('will-navigate', (e, url) => {
    if (new URL(url).origin !== ORIGIN) { e.preventDefault(); shell.openExternal(url) }
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    let host = ''
    try { host = new URL(url).hostname } catch { /* 잘못된 주소 */ }
    if (url.startsWith(ORIGIN) || AUTH_HOSTS.some(r => r.test(host))) {
      return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 680, autoHideMenuBar: true, webPreferences: { contextIsolation: true, sandbox: true } } }
    }
    if (/^https?:/.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  // 인터넷이 끊겨 불러오지 못하면 30초 뒤 다시 시도한다
  win.webContents.on('did-fail-load', (e, code, desc, url, isMain) => {
    if (!isMain || code === -3) return
    setTimeout(() => { if (!win.isDestroyed()) win.loadURL(url) }, 30000)
  })
}

const isDesktopMode = () => readState().mode === 'desktop'

function createWidget() {
  const st = readState()
  const area = screen.getPrimaryDisplay().workArea
  const b = st.bounds || { width: 900, height: 620, x: area.x + area.width - 920, y: area.y + 40 }
  const glass = st.mode === 'desktop'
  widget = new BrowserWindow({
    ...b,
    minWidth: 260, minHeight: 220,
    frame: false, skipTaskbar: true, show: false,
    title: '진도계획표 위젯', icon: icon(),
    webPreferences,
    ...(glass
      ? { transparent: true, backgroundColor: '#00000000', hasShadow: false, resizable: false, movable: false, maximizable: false, minimizable: false, alwaysOnTop: false }
      : { resizable: true, thickFrame: true, alwaysOnTop: !!st.onTop, backgroundColor: '#FFFFFF', opacity: st.opacity || 1 }),
  })
  guard(widget)
  widget.loadURL(APP_URL + (glass ? '?glass=1' : '') + '#widget')
  widget.once('ready-to-show', () => {
    if (glass) {
      // 빈 곳은 마우스가 통과한다 — 화면이 날짜·버튼 위에서만 받겠다고 알려 준다(desk:hit)
      widget.setIgnoreMouseEvents(true, { forward: true })
      pinToDesktop(widget)
    }
    if (!st.hidden) widget.showInactive()
    if (glass) toBottom(widget)
    buildTray()
  })
  if (glass) {
    // 할 일을 누르느라 앞으로 나왔다가 다른 곳을 누르면 다시 맨 아래로
    widget.on('blur', () => toBottom(widget))
    widget.on('show', () => toBottom(widget))
  }
  let t = null
  const save = () => { clearTimeout(t); t = setTimeout(() => { if (widget && !widget.isDestroyed()) writeState({ bounds: widget.getBounds() }) }, 400) }
  widget.on('move', save)
  widget.on('resize', save)
  widget.on('closed', () => { widget = null })
}

// 일반 모드 ↔ 바탕화면 모드 — 창을 새로 만든다(투명은 창을 만들 때만 정할 수 있다)
function setMode(mode) {
  const m = mode === 'desktop' ? 'desktop' : 'normal'
  if (widget && !widget.isDestroyed()) writeState({ bounds: widget.getBounds() })
  writeState({ mode: m, hidden: false })
  if (widget) { widget.destroy(); widget = null }
  createWidget()
  buildTray()
  return m
}

// ---- 바탕화면 캐릭터(#buddy) ----
// 테두리·바탕 없는 투명 창. 캐릭터·말풍선 위에서만 마우스를 받고 나머지는 바탕화면으로 통과한다.
// 다른 창 위에 늘 떠 있고(작업 표시줄엔 안 보임), 캐릭터를 끌면 창이 따라 움직인다.
// 진도계획표 창의 [급식] 버튼과 트레이 메뉴로 띄운다.
const buddyScale = () => readState().buddyScale || 1
const buddySize = () => ({ width: Math.round(332 * buddyScale()), height: Math.round(700 * buddyScale()) })
let buddyAt = null // 지금 자리(반올림 전) — 화면 배율이 125% 같을 때 끌어도 조금씩 밀리지 않게
let buddyAway = false // 전체 화면이라 잠깐 숨긴 상태
function createBuddy() {
  const st = readState()
  const { width, height } = buddySize()
  const area = screen.getPrimaryDisplay().workArea
  buddyAt = keepBuddyIn(st.buddyPos || { x: area.x + area.width - width - 20, y: area.y + area.height - height })
  buddy = new BrowserWindow({
    x: Math.round(buddyAt.x), y: Math.round(buddyAt.y), width, height,
    frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false,
    resizable: false, maximizable: false, minimizable: false, fullscreenable: false,
    skipTaskbar: true, alwaysOnTop: st.buddyTop !== false, focusable: true, show: false,
    title: '진도계획표 캐릭터', icon: icon(), webPreferences,
  })
  guard(buddy)
  buddy.loadURL(APP_URL + (buddyScale() === 1 ? '' : '?z=' + buddyScale()) + '#buddy')
  buddy.once('ready-to-show', () => {
    buddy.setIgnoreMouseEvents(true, { forward: true })
    if (!readState().buddyHidden && !buddyAway) buddy.showInactive()
    buildTray()
  })
  buddy.on('closed', () => { buddy = null })
}
// 캐릭터(창의 오른쪽 아래)가 늘 화면 안에 남게 한다. 모니터를 뺀 뒤에도 다시 보인다.
// open: 접은 캐릭터를 펼칠 때 — 카드 전체가 화면 안에 들어오게
function keepBuddyIn({ x, y }, open = false) {
  const z = buddyScale(), { width: w, height: h } = buddySize()
  const d = screen.getDisplayNearestPoint({ x: Math.round(x + w - 60 * z), y: Math.round(y + h - 60 * z) }).workArea
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi))
  if (open) return { x: clamp(x, d.x, d.x + d.width - w), y: clamp(y, d.y, d.y + d.height - h) }
  return { x: clamp(x, d.x - w + 118 * z, d.x + d.width - w + 14 * z), y: clamp(y, d.y - h + 120 * z, d.y + d.height - h + 16 * z) }
}
function showBuddy(show) {
  writeState({ buddyHidden: !show })
  if (show) { buddyAway = false; if (!buddy) createBuddy(); else { buddy.showInactive(); buddy.moveTop() } } else if (buddy) buddy.hide()
  buildTray()
}
function remakeBuddy(p) {
  writeState(p)
  if (buddy) { buddy.destroy(); buddy = null }
  showBuddy(true)
}
// 발표·동영상처럼 전체 화면인 동안, 같은 모니터에 있는 캐릭터를 숨긴다(트레이에서 끌 수 있다)
function watchFullscreen() {
  setInterval(() => {
    if (!buddy || buddy.isDestroyed() || readState().buddyHidden) return
    const r = readState().buddyFull ? null : fullscreenRect()
    let away = false
    if (r) {
      const d = screen.getDisplayMatching(buddy.getBounds())
      const px = screen.dipToScreenRect ? screen.dipToScreenRect(null, d.bounds) : d.bounds
      away = r.x <= px.x + 1 && r.y <= px.y + 1 && r.x + r.width >= px.x + px.width - 1 && r.y + r.height >= px.y + px.height - 1
    }
    if (away === buddyAway) return
    buddyAway = away
    if (away) buddy.hide(); else buddy.showInactive()
  }, 1000)
}
function setBuddyTop(on) {
  if (buddy) buddy.setAlwaysOnTop(on)
  writeState({ buddyTop: on })
  buildTray()
}

function openMain() {
  if (main && !main.isDestroyed()) { main.show(); main.focus(); return }
  main = new BrowserWindow({ width: 1400, height: 900, title: '진도계획표', icon: icon(), autoHideMenuBar: true, webPreferences })
  guard(main)
  main.loadURL(APP_URL)
  main.on('closed', () => { main = null })
}

function showWidget(show) {
  if (!widget) createWidget()
  if (show) { widget.show(); writeState({ hidden: false }) } else { widget.hide(); writeState({ hidden: true }) }
  buildTray()
}

function setOnTop(on) {
  if (widget && !isDesktopMode()) widget.setAlwaysOnTop(on)
  writeState({ onTop: on })
  buildTray()
  return on
}
const autoStartOn = () => app.getLoginItemSettings().openAtLogin
function setAutoStart(on) {
  app.setLoginItemSettings({ openAtLogin: on })
  buildTray()
  return autoStartOn()
}

function buildTray() {
  if (!tray) {
    tray = new Tray(icon().resize({ width: 16, height: 16 }))
    tray.setToolTip('진도계획표 위젯')
    tray.on('click', () => showWidget(!(widget && widget.isVisible())))
  }
  const visible = !!(widget && widget.isVisible())
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: visible ? '위젯 숨기기' : '위젯 보이기', click: () => showWidget(!visible) },
    { label: '진도계획표 열기', click: openMain },
    { type: 'separator' },
    { label: '급식 캐릭터 보이기', type: 'checkbox', checked: !!buddy && !readState().buddyHidden, click: m => showBuddy(m.checked) },
    { label: '캐릭터를 다른 창 위에 두기', type: 'checkbox', checked: readState().buddyTop !== false, click: m => setBuddyTop(m.checked) },
    { label: '캐릭터 위치 처음으로', click: () => remakeBuddy({ buddyPos: null }) },
    { label: '캐릭터 크기', submenu: [0.8, 0.9, 1, 1.1, 1.2, 1.4].map(z => ({ label: Math.round(z * 100) + '%', type: 'radio', checked: buddyScale() === z, click: () => remakeBuddy({ buddyScale: z }) })) },
    { label: '전체 화면(발표·동영상)일 땐 캐릭터 숨기기', type: 'checkbox', checked: !readState().buddyFull, click: m => { writeState({ buddyFull: !m.checked }); buildTray() } },
    { label: '캐릭터 새로 고침', click: () => buddy && buddy.webContents.reload() },
    { type: 'separator' },
    { label: '바탕화면 모드 (투명하게 바탕화면에 붙이기)', type: 'checkbox', checked: isDesktopMode(), click: m => setMode(m.checked ? 'desktop' : 'normal') },
    { label: '항상 위에 두기', type: 'checkbox', checked: !!readState().onTop, enabled: !isDesktopMode(), click: m => setOnTop(m.checked) },
    { label: '컴퓨터 켤 때 자동 실행', type: 'checkbox', checked: autoStartOn(), click: m => setAutoStart(m.checked) },
    { label: '위젯 위치 처음으로', click: () => { writeState({ bounds: null }); if (widget) { widget.destroy(); widget = null } showWidget(true) } },
    { label: '위젯 새로 고침', click: () => widget && widget.webContents.reload() },
    { type: 'separator' },
    { label: '종료', click: () => { app.isQuitting = true; app.quit() } },
  ]))
}

ipcMain.handle('desk:getOnTop', () => !!readState().onTop)
ipcMain.handle('desk:setOnTop', (e, on) => setOnTop(on))
ipcMain.handle('desk:getAutoStart', () => autoStartOn())
ipcMain.handle('desk:setAutoStart', (e, on) => setAutoStart(on))
ipcMain.handle('desk:openMain', () => openMain())
ipcMain.handle('desk:hideWidget', () => showWidget(false))
ipcMain.handle('desk:showBuddy', () => showBuddy(true))
ipcMain.handle('desk:getMode', () => (isDesktopMode() ? 'desktop' : 'normal'))
ipcMain.handle('desk:setMode', (e, m) => setMode(m))
// 바탕화면 모드: 마우스가 날짜·할 일·버튼 위에 있으면 받고, 빈 곳이면 통과시킨다
ipcMain.on('desk:hit', (e, hit) => {
  const w = BrowserWindow.fromWebContents(e.sender)
  if (w && w === widget && isDesktopMode()) w.setIgnoreMouseEvents(!hit, { forward: true })
  if (w && w === buddy) w.setIgnoreMouseEvents(!hit, { forward: true })
})
// 캐릭터를 끄는 동안 창을 옮긴다(화면 밖으로 다 나가지 않게)
let buddySave = null
ipcMain.on('desk:moveBuddy', (e, dx, dy, open) => {
  const w = BrowserWindow.fromWebContents(e.sender)
  if (!w || w !== buddy) return
  buddyAt = keepBuddyIn({ x: buddyAt.x + (Number(dx) || 0), y: buddyAt.y + (Number(dy) || 0) }, open === true)
  // 위치만 바꾸면 배율이 100%가 아닌 화면에서 투명 창이 조금씩 커지므로 크기도 함께 못박는다
  w.setBounds({ x: Math.round(buddyAt.x), y: Math.round(buddyAt.y), ...buddySize() })
  clearTimeout(buddySave)
  buddySave = setTimeout(() => { if (buddy && !buddy.isDestroyed()) writeState({ buddyPos: buddyAt }) }, 400)
})
ipcMain.handle('desk:setOpacity', (e, v) => {
  const o = Math.min(1, Math.max(0.4, Number(v) || 1))
  if (widget) widget.setOpacity(o)
  writeState({ opacity: o })
  return o
})

app.on('second-instance', () => showWidget(true))
app.whenReady().then(() => {
  app.setAppUserModelId('io.github.soupplan-xam.jindo')
  createWidget()
  if (!readState().buddyHidden) createBuddy()
  watchFullscreen()
  buildTray()
})
// 창을 모두 닫아도 알림 영역에 남는다 — 종료는 트레이 메뉴에서
app.on('window-all-closed', e => { if (!app.isQuitting) e.preventDefault?.() })
