# 러프 클리너 1단계 첫 판 — 모듈 규약 (관리자: 메인 세션)

폴더: /home/claude/roughcleaner/
- index.html, css/app.css, js/app.js, js/store.js  ← 메인 세션
- js/analysis.js (+ test/analysis-test.html, test/make-sample.sh) ← 분석 담당
- js/draw.js, js/compare.js (+ test/draw-test.html, test/compare-test.html) ← 그리기·비교 담당
- js/tempo.js, audio/*, audio/manifest.json (+ test/tempo-test.html) ← 템포 담당

공통
- ES 모듈(`export`), 외부 라이브러리·외부 주소 없음(CDN 금지). 빌드 도구 없음.
- 화면 글자는 모두 한국어(영어 문장 금지). 숫자·단위 표기는 OK.
- 대상: 갤럭시 크롬 + 아이폰 사파리. 폭 390 / 884(폴드8 펼침) / 393(아이폰)에서 깨지지 않게. 터치 대상 44px 이상, 입력 글자 16px.
- 진동은 `navigator.vibrate`가 있을 때만(아이폰 없음). 진동에만 의존하는 알림 금지(소리·화면 같이).
- 오디오: AudioContext는 사용자 탭 안에서 resume. 아이폰 무음 스위치 대비 `navigator.audioSession && (navigator.audioSession.type='playback')` 시도(try/catch).
- 시험은 `cd /home/claude/roughcleaner && python3 -m http.server 8765` 후 http://localhost:8765/test/... 를 /usr/bin/google-chrome(playwright python)로 열어 확인. 각자 다른 포트 사용(분석 8766, 그리기·비교 8767, 템포 8768).
- CSS 변수는 css/app.css의 것을 씀(모듈 전용 스타일은 모듈이 `<style>`을 한 번 주입, 클래스 이름 앞에 모듈 접두어: `an-`, `dr-`, `cp-`, `tp-`).

css/app.css 변수(메인이 만듦)
--bg #0f1412, --panel #18201c, --panel2 #1f2924, --line #2c3832, --text #e9efe9, --dim #9aa89f,
--accent #7fd18b, --warn #f2b84b, --bad #ef6f5e,
구간 색: --ph-address #8fb3ff, --ph-top #f5d547, --ph-impact #ff8a4c, --ph-finish #7fd18b
--r 14px(모서리), 글꼴: -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif

데이터(영상 기록, store.js가 IndexedDB에 저장)
```
{ id, blob, createdAt, name,
  club: '드라이버'|'우드'|'유틸'|'3i'…'9i'|'PW'|'AW'|'SW'|'LW'|'퍼터',
  date: 'YYYY-MM-DD', place: '연습장'|'필드',
  view: 'face'|'dtl',          // 정면 / 뒤쪽
  speed: 1|4|8|32,             // 촬영 배속: 영상 속 1초 = 실제 1/speed 초
  hand: 'R'|'L',
  memo, hit: ''|'토우'|'센터'|'힐',
  monitor: { ballSpeed, clubSpeed, launch, spin, carry } (모두 선택, 숫자)
  marks: { address, top, impact, finish } // 영상 시간(초, video.currentTime 기준), 없으면 null
  marksAuto: true|false, analysis: {...분석 결과 요약}, shapes: [...그리기 결과],
  pairId: null|id   // 두 방향 묶음 상대
}
```

js/analysis.js (분석 담당)
```
export async function analyzeVideo(src, { speed=1, onProgress, start, end } = {})
  // src: Blob 또는 object URL
  // start, end(선택, 영상 시간 초): 그 범위만 움직임·소리 계산. marks는 원래 영상 시간 기준(findSwings 결과 하나만 분석할 때)
  // 반환: { marks:{address,top,impact,finish}, confidence:0~1, fpsGuess, durations,
  //        motion:{t, v(움직이는 부분 무게중심 속도), e(장면 차이)}, audioImpacts:[{t,strength}], notes:['…한국어 설명'] }
export function tempoFromMarks(marks, speed=1)
  // 반환 { back, down, ratio } — 실제 초(영상 시간 ÷ speed). marks 부족하면 null
export async function findAudioImpacts(src) // [{t, strength}] 타구음 후보(영상 시간)
export async function findSwings(src, { onProgress } = {}) // 긴 영상에서 스윙 여러 개: [{start,end,impact}]
export function guessSpeed(fpsGuess, durationSec) // 배속 추정 1|4|8 (확신 없으면 null)
```

js/draw.js (그리기·비교 담당)
```
export function createDrawLayer(container, video, { hand='R', shapes=[], onChange } = {})
  // container 위에 video 크기에 맞춘 SVG/캔버스 겹침. 좌표는 영상 원본 픽셀 기준(0~videoWidth)으로 저장.
  // 반환 { setMode(m), clear(), getShapes(), setShapes(s), destroy() }
  // m: 'none'|'line'|'angle'|'align'
  // align: ① 공 ② 멀리 있는 타깃 찍기 → 타깃 선 자동 → 발끝·골반·어깨 선(각 두 점) → 「평행 / 열림 / 닫힘」 + 대략 각도.
  //   판정: 몸 선이 타깃(소실점)을 가리키면 평행(±2°), 오른손잡이 기준 타깃 왼쪽을 가리키면 열림, 오른쪽이면 닫힘(왼손잡이 반대).
```
js/compare.js
```
export function mountCompare(root, { a, b, mode='side' })
  // a,b: { url, marks, speed, label, view }
  // 나란히(side)/겹쳐(overlay, 투명도 조절), 임팩트 기준 동시 재생, 0.25·0.5·1배속, 한 장면씩, 두 방향 묶음(정면+뒤쪽)도 같은 함수.
  // 반환 { destroy() }
```

js/tempo.js (템포 담당)
```
export function mountTempo(root, { audioBase='audio/' } = {})  // 반환 { destroy() }
```
- 풀스윙 짜장면(3:1): 짜 = 백스윙 앞 21.5%, 장 = 나머지 78.5%(탑까지), 면 = 탑에서 시작 = 다운스윙, 면 끝 = 임팩트. 단계 21/7 · 24/8(기본) · 27/9.
- 퍼팅 짬뽕(2:1): 짬(작게) = 백스트로크, 뽕(크게) = 다운, 끝 = 임팩트. 단계 14/7 · 16/8(기본) · 18/9.
- 소리: 목소리(런웨이) / 목소리(HS) / 삐 / 진동만. 화면: 클럽 그림 + 「짜 장─── 면」 글자 + 비율 막대, 곁눈 모드, 반복(계속/1번), 간격 3·4·6초, 이어폰 보정 0~300ms, 「연습·친선 전용 · 정식 시합 라운드 중 사용 금지(규칙 4.3a)」 고정 표시. 재생 중 화면 꺼짐 방지(Wake Lock, 실패해도 무시), 화면 숨김 시 멈춤.
