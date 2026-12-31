# 이어서 작업하기

다른 대화나 다른 도구에서 이 프로젝트를 이어받을 때 먼저 읽는 메모. 기능 설명은 `README.md`, 작업 규칙은 `CLAUDE.md`에 있다.

## 지금 상태

- 윈도우용 「급식알리미」(Go)를 진도계획표 안으로 옮겼다. [급식] 버튼 → 캐릭터 카드(급식·할 일·달력·메모).
- 카드의 ↗: 크롬·엣지는 항상 위 작은 창(문서 PIP), 위젯 프로그램 안이나 PIP가 안 되는 곳은 보통 새 창(`#buddy`).
- 윈도우 위젯 프로그램 `desktop/` 1.2.0-beta.2: 투명한 바탕화면 캐릭터 창. **빌드만 했고 공개 릴리스는 하지 않았다.**

- 담임 탭에 [연락처]를 넣었다(`src/contacts.js`, `src/views/ContactsPanel.jsx`). 출결 메시지 아래의 학생 이름을 누르면 그 학생 번호로 문자 앱을 연다(폰에서만). 실제 휴대폰 문자 앱에서는 미확인.
- [담임] › [서류]: 출결 증빙 서류 체크. 문자를 열 때 저절로 올라간다(`src/papers.js`, `src/views/PapersPanel.jsx`, 검사 `scripts/check-papers.mjs`). 학생 이름·사유가 남아 폰의 `jindo.papers.v1`에만 둔다.
- [모음] 탭: 링크·글은 `data.clips`, 비밀번호는 폰의 `jindo.secrets.v1`(`src/clips.js`, `src/views/ClipsView.jsx`, 검사 `scripts/check-clips.mjs`).

## 확인된 것과 아닌 것

- 확인: 웹 화면(PC·휴대폰 크기)은 브라우저 자동 시험으로, 위젯 프로그램의 창 띄우기·옮기기는 리눅스에서.
- 미확인: 실제 윈도우에서 투명 배경, 빈 곳 마우스 통과, 전체 화면일 때 숨기기(`desktop/pin.js`), 화면 배율 125% 등.
- `scripts/check-sections.mjs`는 오늘 날짜에 따라 실패한다(2026-12-31에 실패, 날짜를 2026-11-10으로 고정하면 통과).
  `npm run check`가 여기서 멈추므로 뒤의 검사는 하나씩 돌린다.

## 파일

- `src/buddy.js` 급식 캐릭터의 판단(문장·취향·알레르기·시각 읽기·예전 설정 옮기기), 검사는 `scripts/check-buddy.mjs`
- `src/buddyLines.js` 말투별 대사, `src/buddyImage.js` 그림 줄이기·예전 폴더 읽기
- `src/views/BuddyCard.jsx` 카드 본체, `BuddyPanel.jsx` 화면 안 패널과 꺼낸 창, `BuddyView.jsx` `#buddy` 화면
- `src/App.jsx`의 `openPip` 창 꺼내기

## 지킬 것

- 전화번호는 폰 브라우저에만 저장한다(사용자가 정한 것). 컴퓨터에서는 새로 넣지 못하게 막아 두었다.
- 모음의 비밀번호도 폰 브라우저에만 둔다(사용자가 정한 것). `data`에 넣지 않는다.
- 연락처(전화번호)는 `data` 안에 넣지 않는다 — `data`는 기기 연동으로 온라인에 올라가고 JSON 파일로 나간다.
- 이 저장소는 공개다. 학교·교사·학생 정보, 저작권 있는 캐릭터 그림, 로그인 연결 코드를 넣지 않는다.
- 저장소를 비공개로 바꾸면 무료 요금제에서는 GitHub Pages 주소가 닫힌다.
- 예전 설정을 옮길 때 연결 코드(`jindoToken`)와 `apiKey`는 읽지 않는다.
- 공개 릴리스는 사용자가 정한 뒤에 만든다.
