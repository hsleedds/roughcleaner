// 러프 클리너 · 템포 연습 (풀스윙 3:1 · 퍼팅 2:1)
const F = 1 / 30;
const STEPS = {
  full: [{ b: 21, d: 7, name: '빠름' }, { b: 24, d: 8, name: '보통' }, { b: 27, d: 9, name: '느림' }],
  putt: [{ b: 14, d: 7, name: '빠름' }, { b: 16, d: 8, name: '보통' }, { b: 18, d: 9, name: '느림' }],
};
const KEY = 'rc.tempo.v1';
// 런웨이 영상에서 뽑은 실루엣 장면 묶음(정면, 오른손잡이). 유틸리티는 우드 장면을 같이 씀
const SPRITES = {"driver":{"file":"swing-driver.png","w":284,"h":360,"cols":10,"n":103,"top":58,"impact":69,"finish":102,"ground":350.5},"iron":{"file":"swing-iron.png","w":320,"h":360,"cols":10,"n":100,"top":46,"impact":58,"finish":99,"ground":360.0},"wood":{"file":"swing-wood.png","w":297,"h":360,"cols":10,"n":91,"top":50,"impact":61,"finish":90,"ground":350.8}};
const SPRITE_OF = { driver: 'driver', wood: 'wood', iron: 'iron' };
const DEF = { club: 'iron', mode: 'full', step: 1, sound: 'wood', repeat: 'loop', gap: 4, side: false, latency: 0, click: true, mirror: true, hand: 'R' };

const CSS = `
.tp-root{display:grid;gap:12px;color:var(--text,#e9efe9);font-family:-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;position:relative}
.tp-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.tp-seg{display:inline-flex;background:var(--panel2,#1f2924);border:1px solid var(--line,#2c3832);border-radius:12px;padding:3px;gap:3px;flex-wrap:wrap}
.tp-seg button{min-height:44px;padding:8px 12px;border:0;border-radius:9px;background:#4b4834;background:color-mix(in srgb,#c9a86a 30%,var(--bg,#0c1a14));color:var(--text,#eef0e8);font:inherit;font-weight:700;font-size:15px}
.tp-seg{gap:4px}
.tp-seg button[aria-pressed=true],.tp-seg button:active{background:#a38a5a;background:color-mix(in srgb,#c9a86a 70%,var(--bg,#0c1a14));color:#0c1a14}
.tp-seg button small{display:block;font-size:11px;font-weight:600;opacity:.8}
.tp-label{font-size:13px;color:var(--dim,#9aa89f);min-width:56px}
.tp-stage{background:var(--panel,#18201c);border:1px solid var(--line,#2c3832);border-radius:var(--r,14px);padding:12px;display:grid;gap:10px}
.tp-fig{width:100%;height:auto;max-height:46vh;display:block;margin:0 auto}
.tp-spr{display:block;margin:0 auto;height:46vh;max-height:420px;max-width:100%;width:auto}
.tp-side .tp-spr{height:30vh}
.tp-words{display:none!important;align-items:center;gap:6px;justify-content:center;font-size:clamp(30px,9vw,52px);font-weight:900;letter-spacing:-1px;min-height:64px}
.tp-w{color:#3b4a43;transition:color .05s}
.tp-w.on{color:var(--text,#e9efe9)}
.tp-w.tp-top.on{color:var(--ph-top,#f5d547)}
.tp-w.hit{color:var(--ph-impact,#ff8a4c);transform:scale(1.12)}
.tp-line{flex:1 1 auto;max-width:44%;height:6px;background:#2a3530;border-radius:6px;overflow:hidden}
.tp-line i{display:block;height:100%;width:0;background:var(--text,#e9efe9);border-radius:6px}
.tp-bar{position:relative;display:flex;height:18px;border-radius:9px;overflow:hidden;gap:3px}
.tp-bar b{display:block;height:100%}
.tp-bar .bk{background:#35514a}.tp-bar .dn{background:#6b4a2c}
.tp-dot{position:absolute;top:-3px;width:24px;height:24px;margin-left:-12px;border-radius:50%;background:var(--text,#e9efe9);box-shadow:0 0 0 3px #0c1a14}
.tp-barlab{display:flex;justify-content:space-between;font-size:12px;color:var(--dim,#9aa89f)}
.tp-fig.tp-gold .tp-body{fill:#c9a86a;stroke:#c9a86a}
.tp-fig.tp-gold .tp-cap{fill:#a98c55}
.tp-stagebar{display:flex;justify-content:flex-end;gap:8px;margin:-4px -4px -6px}
.tp-mirbtn{display:none;min-height:44px;padding:0 12px;font:inherit;font-size:14px;border-radius:12px;border:0;background:#4b4834;background:color-mix(in srgb,#c9a86a 30%,var(--bg,#0c1a14));color:var(--text,#eef0e8)}
.tp-mirbtn[aria-pressed=true],.tp-mirbtn:active{background:#a38a5a;background:color-mix(in srgb,#c9a86a 70%,var(--bg,#0c1a14));color:#0c1a14;font-weight:700}
.tp-fs .tp-mirbtn{display:inline-flex;align-items:center}
.tp-fsbtn{min-height:44px;padding:0 12px;display:inline-flex;align-items:center;gap:6px;font:inherit;font-size:14px;border-radius:12px;border:0;background:#4b4834;background:color-mix(in srgb,#c9a86a 30%,var(--bg,#0c1a14));color:var(--text,#eef0e8)}
.tp-fsbtn:active{background:#a38a5a;background:color-mix(in srgb,#c9a86a 70%,var(--bg,#0c1a14));color:#0c1a14}
/* 전체 화면: 그림과 시작 단추만 크게 */
.tp-root.tp-fs{position:fixed;inset:0;z-index:50;background:var(--bg,#0c1a14);padding:max(12px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:stretch;gap:10px;overflow:hidden}
.tp-fs .tp-head,.tp-fs .tp-rule,.tp-fs .tp-opts,.tp-fs .tp-status{display:none!important}
.tp-fs .tp-stage{flex:1;min-height:0;border:0;background:transparent;padding:0;grid-template-rows:auto 1fr auto auto}
.tp-fs .tp-spr{height:100%;max-height:none;min-height:0}
.tp-fs .tp-fig{max-height:none;height:100%}
.tp-fs .tp-gowrap{flex:none}
@media (orientation:landscape) and (max-height:560px){.tp-fs .tp-words{font-size:20px!important;min-height:0}.tp-fs .tp-barlab{display:none}.tp-fs .tp-go{min-height:48px;font-size:18px}.tp-fs .tp-stage{gap:4px}}
.tp-go{min-height:64px;font:inherit;font-size:22px;font-weight:800;border-radius:16px;border:0;background:#4b4834;background:color-mix(in srgb,#c9a86a 30%,var(--bg,#0c1a14));color:var(--text,#eef0e8);width:100%}
.tp-go:active{background:#a38a5a;background:color-mix(in srgb,#c9a86a 70%,var(--bg,#0c1a14));color:#0c1a14}
.tp-go.stop{background:#2f744f;background:color-mix(in srgb,#3f9a6c 70%,var(--bg,#0c1a14));color:#fff}
.tp-status{min-height:20px;font-size:14px;color:var(--warn,#f2b84b);text-align:center}
.tp-opts{display:grid;gap:10px;background:var(--panel,#18201c);border:1px solid var(--line,#2c3832);border-radius:var(--r,14px);padding:12px}
.tp-opts input[type=range]{flex:1;min-width:140px;height:44px;accent-color:var(--accent,#c9a86a)}
.tp-chk{display:inline-flex;align-items:center;gap:8px;min-height:44px;font-size:15px}
.tp-chk input{width:22px;height:22px;accent-color:var(--accent,#c9a86a)}
.tp-rule{font-size:13px;line-height:1.5;color:#ffd9a6;background:#3a2a1c;border:1px solid #6b4a24;border-radius:10px;padding:8px 10px}
.tp-tip{font-size:13px;color:var(--dim,#9aa89f);line-height:1.5}
.tp-flash{position:fixed;inset:0;pointer-events:none;opacity:0;z-index:50;transition:opacity .12s}
.tp-side .tp-stage{min-height:60vh}
.tp-side .tp-fig{max-height:30vh}
@media (min-width:760px){.tp-root{grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);align-items:start}.tp-head,.tp-rule{grid-column:1/-1}}
`;

function injectCSS() {
  if (document.getElementById('tp-style')) return;
  const s = document.createElement('style'); s.id = 'tp-style'; s.textContent = CSS; document.head.appendChild(s);
}
function load() { try { return { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { return { ...DEF }; } }
function save(st) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

export function mountTempo(root, { custom = null, useCustom = false } = {}) {
  injectCSS();
  const st = load();
  // 분석에서 넘어온 「내 템포」(실제 초) — 너무 동떨어진 값은 쓰지 않음
  const okC = c => c && c.back > 0.2 && c.back < 3 && c.down > 0.08 && c.down < 1.2;
  if (okC(custom)) {
    st.custom = st.custom || {};
    const m = custom.mode === 'putt' ? 'putt' : 'full';
    st.custom[m] = { back: custom.back, down: custom.down };
    if (useCustom) { st.mode = m; st.step = 3; }
    save(st);
  }
  const hasVib = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  if (!['piano', 'wood', 'bell', 'vib'].includes(st.sound) || (st.sound === 'vib' && !hasVib)) st.sound = 'wood';
  let ctx = null, playing = false, plan = null, timer = null, raf = 0, wake = null, sources = [], vibTimers = [];
  const log = (window.__tempoLog = []);

  const el = document.createElement('div'); el.className = 'tp-root';
  el.innerHTML = `
  <div class="tp-head" style="display:grid;gap:10px">
    <div class="tp-row"><span class="tp-label">종류</span><div class="tp-seg" data-k="mode">
      <button data-v="full">풀스윙 3:1</button><button data-v="putt">퍼팅 2:1</button></div></div>
    <div class="tp-row"><span class="tp-label">손</span><div class="tp-seg" data-k="hand">
      <button data-v="R">오른손잡이</button><button data-v="L">왼손잡이</button></div></div>
    <div class="tp-row"><span class="tp-label">보기</span><div class="tp-seg" data-k="mirror">
      <button data-v="true">거울 모드</button><button data-v="false">그대로</button></div></div>
    <div class="tp-row tp-clubrow"><span class="tp-label">클럽</span><div class="tp-seg" data-k="club">
      <button data-v="driver">드라이버</button><button data-v="wood">우드·유틸</button><button data-v="iron">아이언</button></div></div>
    <div class="tp-row"><span class="tp-label">빠르기</span><div class="tp-seg" data-k="step"></div></div>
    <div class="tp-row"><span class="tp-label">소리</span><div class="tp-seg" data-k="sound">
      <button data-v="piano">피아노</button><button data-v="wood">나무 딱</button><button data-v="bell">맑은 종</button>${hasVib ? '<button data-v="vib">진동만</button>' : ''}</div></div>
  </div>
  <div class="tp-rule">연습·친선 전용 · 정식 시합 라운드 중 사용 금지(규칙 4.3a)</div>
  <div class="tp-stage">
    <div class="tp-stagebar"><button class="tp-mirbtn" type="button" aria-pressed="true">거울 모드</button><button class="tp-fsbtn" type="button" aria-label="전체 화면"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg><span class="tp-fslab">전체 화면</span></button></div>
    <canvas class="tp-spr" hidden aria-label="스윙 실루엣"></canvas>
    <svg class="tp-fig" viewBox="0 -70 300 360" aria-label="스윙 그림">
      <line x1="20" y1="278" x2="280" y2="278" stroke="#2b4436" stroke-width="3"/>
      <ellipse cx="150" cy="279" rx="62" ry="5" fill="#000" opacity=".25"/>
      <g class="tp-body" fill="#a9b8ad" stroke="#a9b8ad" stroke-linecap="round" stroke-linejoin="round">
        <line class="tp-lgL1" stroke-width="25"/><line class="tp-lgL2" stroke-width="19"/>
        <line class="tp-lgR1" stroke-width="25"/><line class="tp-lgR2" stroke-width="19"/>
        <ellipse class="tp-shL" rx="13" ry="6" stroke="none"/><ellipse class="tp-shR" rx="13" ry="6" stroke="none"/>
        <path class="tp-torso" stroke-width="6"/>
        <line class="tp-neck" stroke-width="15"/>
        <circle class="tp-headc" r="17" stroke="none"/>
        <path class="tp-cap" stroke="none" fill="#8fa194"/>
        <line class="tp-arR" stroke-width="14"/><line class="tp-arL" stroke-width="15"/>
      </g>
      <line class="tp-club" stroke="#c9a86a" stroke-width="4" stroke-linecap="round"/>
      <line class="tp-chd" stroke="#c9a86a" stroke-width="9" stroke-linecap="round"/>
      <circle class="tp-hands" r="8" fill="#8fa194"/>
      <circle class="tp-ball" cx="150" cy="270" r="6" fill="#eef0e8"/>
      <circle class="tp-head2" cx="150" cy="270" r="0" fill="#c9a86a" opacity=".6"/>
    </svg>
    <div class="tp-words"></div>
    <div><div class="tp-bar"><b class="bk"></b><b class="dn"></b><span class="tp-dot" style="left:0%"></span></div>
      <div class="tp-barlab"><span class="tp-lb1"></span><span class="tp-lb2"></span></div></div>
  </div>
  <div class="tp-gowrap" style="display:grid;gap:10px">
    <button class="tp-go">시작</button>
    <div class="tp-status" aria-live="polite"></div>
    <div class="tp-opts">
      <div class="tp-row"><span class="tp-label">반복</span><div class="tp-seg" data-k="repeat"><button data-v="loop">계속</button><button data-v="once">1번</button></div></div>
      <div class="tp-row"><span class="tp-label">간격</span><div class="tp-seg" data-k="gap"><button data-v="3">3초</button><button data-v="4">4초</button><button data-v="6">6초</button></div></div>
      <label class="tp-chk"><input type="checkbox" class="tp-sidechk"> 곁눈 모드 (화면 전체 색으로 박자 표시)</label>
      <label class="tp-chk tp-clickrow"><input type="checkbox" class="tp-clickchk"> 임팩트 「딱」 소리</label>
      <div class="tp-row"><span class="tp-label">이어폰 보정</span><input type="range" class="tp-lat" min="0" max="300" step="10"><b class="tp-latv" style="min-width:64px;text-align:right"></b></div>
      <div class="tp-tip">블루투스 이어폰은 소리가 0.1~0.25초 늦게 들려요. 그림이 소리보다 빠르면 오른쪽으로 옮기세요.</div>
      <div class="tp-tip tp-mindtip"></div>
    </div>
  </div>
  <div class="tp-flash"></div>`;
  root.appendChild(el);
  const $ = (s) => el.querySelector(s);
  const flash = $('.tp-flash');

  // ── 화면 상태 그리기
  function myStep() {
    const c = st.custom && st.custom[st.mode];
    return c ? { b: c.back / F, d: c.down / F, name: '내 템포', mine: true } : null;
  }
  function stepList() { const m = myStep(); return m ? [...STEPS[st.mode], m] : STEPS[st.mode]; }
  function stepObj() { const l = stepList(); return l[Math.min(st.step, l.length - 1)]; }
  function renderControls() {
    if (st.step > stepList().length - 1) st.step = 1;
    el.querySelector('[data-k=step]').innerHTML = stepList().map((s, i) =>
      `<button data-v="${i}">${s.name}<small>${s.mine ? (s.b / s.d).toFixed(1) + ':1' : s.b + '/' + s.d}</small></button>`).join('');
    el.querySelectorAll('.tp-seg').forEach((seg) => {
      const k = seg.dataset.k;
      const cur = k === 'mirror' ? String(st.mirror !== false) : String(st[k]);
      seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(cur === b.dataset.v)));
    });
    const full = st.mode === 'full';
    $('.tp-words').innerHTML = full
      ? '<span class="tp-w tp-w1">백스윙</span><span class="tp-line"><i></i></span><span class="tp-w tp-w3 tp-top">다운</span>'
      : '<span class="tp-w tp-w1">백</span><span class="tp-line"><i></i></span><span class="tp-w tp-w3 tp-top">임팩트</span>';
    const sObj = stepObj(); $('.tp-bar .bk').style.flex = String(sObj.b / sObj.d);
    $('.tp-bar .dn').style.flex = '1';
    const s = stepObj();
    $('.tp-lb1').textContent = `${full ? '백스윙' : '백스트로크'} ${(s.b * F).toFixed(2)}초`;
    $('.tp-lb2').textContent = `${full ? '다운스윙' : '임팩트까지'} ${(s.d * F).toFixed(2)}초 · ${(s.b / s.d).toFixed(1)} : 1${s.mine ? ' (내 스윙)' : ''}`;
    $('.tp-mirbtn').setAttribute('aria-pressed', String(st.mirror !== false));
    $('.tp-fig').style.transform = flipX() ? 'scaleX(-1)' : '';
    $('.tp-clubrow').style.display = full ? '' : 'none';
    useSprite(full ? SPRITE_OF[st.club] || 'iron' : null);
    $('.tp-sidechk').checked = !!st.side; el.classList.toggle('tp-side', !!st.side);
    $('.tp-clickchk').checked = !!st.click; $('.tp-clickrow').style.display = st.sound === 'vib' ? 'none' : '';
    $('.tp-lat').value = st.latency; $('.tp-latv').textContent = `${st.latency}ms`;
    $('.tp-mindtip').textContent = full
      ? "시합에서는 소리 대신 머릿속으로 '하나, 둘, 셋'에 백스윙, '넷'에 임팩트로 세어 보세요. 머릿속으로 세는 건 규칙 위반이 아니에요."
      : "시합에서는 소리 대신 머릿속으로 '하나, 둘'에 백스트로크, '셋'에 임팩트로 세어 보세요. 머릿속으로 세는 건 규칙 위반이 아니에요.";
    drawPose(-1, 0, 0);
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('.tp-seg button'); if (!b) return;
    const k = b.parentElement.dataset.k; let v = b.dataset.v;
    if (k === 'step' || k === 'gap') v = Number(v);
    if (k === 'mirror') v = v === 'true';
    if (k === 'mode' && v !== st.mode) st.step = 1;
    st[k] = v; save(st); const was = playing; stop(); renderControls(); if (was) start();
  });
  $('.tp-mirbtn').addEventListener('click', () => { st.mirror = st.mirror === false; save(st); renderControls(); });
  $('.tp-sidechk').addEventListener('change', (e) => { st.side = e.target.checked; save(st); renderControls(); });
  $('.tp-clickchk').addEventListener('change', (e) => { st.click = e.target.checked; save(st); });
  $('.tp-lat').addEventListener('input', (e) => { st.latency = Number(e.target.value); $('.tp-latv').textContent = `${st.latency}ms`; save(st); });
  $('.tp-go').addEventListener('click', () => (playing ? stop() : start()));
  $('.tp-fsbtn').addEventListener('click', () => setFS(!el.classList.contains('tp-fs')));
  const onFsChange = () => { if (!document.fullscreenElement && el.classList.contains('tp-fs') && fsByApi) setFS(false); fsByApi = !!document.fullscreenElement; };
  let fsByApi = false; document.addEventListener('fullscreenchange', onFsChange);

  // ── 오디오
  async function ensureCtx() {
    if (!ctx) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
      const AC = window.AudioContext || window.webkitAudioContext; ctx = new AC();
    }
    if (ctx.state !== 'running') { try { await ctx.resume(); } catch (e) {} }
    return ctx;
  }
  function env(g, t, amp, dec) {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
  }
  function osc(t, f, amp, dec, f0) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f0 || f, t);
    if (f0) o.frequency.exponentialRampToValueAtTime(f, t + 0.012);
    env(g, t, amp, dec); o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dec + 0.02); sources.push(o);
  }
  function noise(t, f, amp, dec) {
    const n = Math.floor(ctx.sampleRate * dec), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 2.5;
    env(g, t, amp, dec); s.connect(bp); bp.connect(g); g.connect(ctx.destination); s.start(t); sources.push(s);
  }
  // 나무 블록처럼 짧고 또렷한 소리
  function wood(t, f, amp, dec = 0.08) { osc(t, f, amp, dec, f * 1.6); osc(t, f * 2.3, amp * 0.25, dec * 0.5); noise(t, f * 3, amp * 0.5, 0.015); }
  // 피아노 (배음이 위로 갈수록 빨리 사라짐)
  function piano(t, f, amp, dec = 1.1) {
    osc(t, f, amp, dec); osc(t, f * 2, amp * 0.45, dec * 0.6); osc(t, f * 3, amp * 0.2, dec * 0.4);
    osc(t, f * 4, amp * 0.1, dec * 0.25); noise(t, f * 6, amp * 0.12, 0.012);
  }
  // 맑은 종소리 (배음이 어긋나 금속 느낌)
  function bell(t, f, amp, dec = 0.7) { osc(t, f, amp, dec); osc(t, f * 2.76, amp * 0.35, dec * 0.45); osc(t, f * 5.4, amp * 0.12, dec * 0.2); }
  function click(t) {
    const n = Math.floor(ctx.sampleRate * 0.02), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.003)) * 0.9;
    const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(t); sources.push(s);
  }
  function vibAt(t, ms) {
    if (!hasVib) return;
    const delay = (t - ctx.currentTime) * 1000; if (delay < -50) return;
    vibTimers.push(setTimeout(() => { try { navigator.vibrate(ms); } catch (e) {} }, Math.max(0, delay)));
  }

  function scheduleRep(i, S) {
    const { back, down, full } = plan;
    log.push({ rep: i, start: S, top: S + back, impact: S + back + down, sound: st.sound });
    if (st.sound === 'piano') {
      piano(S, 523.25, 0.3); piano(S + back, 659.25, 0.36); piano(S + back + down, 783.99, 0.55, 1.4);
      if (st.click) noise(S + back + down, 2600, 0.4, 0.03);
    } else if (st.sound === 'wood') {
      wood(S, 760, 0.35); wood(S + back, 1040, 0.45); wood(S + back + down, 520, 0.9, 0.14);
      if (st.click) noise(S + back + down, 2600, 0.5, 0.03);
    } else if (st.sound === 'bell') {
      bell(S, 784, 0.25, 0.5); bell(S + back, 1047, 0.32, 0.5); bell(S + back + down, 1568, 0.5, 0.9);
      if (st.click) noise(S + back + down, 2600, 0.45, 0.03);
    } else if (st.sound === 'vib') {
      vibAt(S, 30); if (full) vibAt(S + back, 30); vibAt(S + back + down, 60);
    }
  }
  function pump() {
    if (!playing) return;
    const ahead = ctx.currentTime + 1.2;
    while (plan.next <= ahead && (st.repeat === 'loop' || plan.count < 1)) {
      scheduleRep(plan.count, plan.next); plan.reps.push(plan.next); plan.count++; plan.next += plan.period;
    }
    if (st.repeat === 'once' && plan.count >= 1 && ctx.currentTime > plan.reps[0] + plan.back + plan.down + 0.9) stop(true);
    if (sources.length > 60) sources = sources.slice(-30);
  }

  async function start() {
    await ensureCtx();
    const s = stepObj(), full = st.mode === 'full';
    $('.tp-status').textContent = '';
    const back = s.b * F, down = s.d * F;
    plan = { full, back, down, period: back + down + Number(st.gap), next: ctx.currentTime + 0.6, count: 0, reps: [] };
    playing = true; log.length = 0;
    $('.tp-go').textContent = '멈춤'; $('.tp-go').classList.add('stop');
    pump(); timer = setInterval(pump, 50);
    try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch (e) { wake = null; }
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }
  function stop(done) {
    if (!playing && !timer) return;
    playing = false; clearInterval(timer); timer = null;
    sources.forEach((s) => { try { s.stop(); } catch (e) {} }); sources = [];
    vibTimers.forEach(clearTimeout); vibTimers = [];
    try { if (hasVib) navigator.vibrate(0); } catch (e) {}
    try { wake && wake.release(); } catch (e) {} wake = null;
    cancelAnimationFrame(raf);
    $('.tp-go').textContent = '시작'; $('.tp-go').classList.remove('stop');
    if (done) $('.tp-status').textContent = '';
    drawPose(-1, 0, 0); setWords(-1);
  }

  // 그림 좌우: 영상·그림은 오른손잡이 정면. 거울 보기와 왼손잡이가 각각 한 번씩 뒤집음
  function flipX() { return (st.mirror !== false) !== (st.hand === 'L'); }
  // ── 전체 화면 (아이폰은 요소 전체 화면을 지원하지 않아 화면을 덮는 방식으로)
  let fsWake = null;
  async function setFS(on) {
    el.classList.toggle('tp-fs', on);
    $('.tp-fslab').textContent = on ? '닫기' : '전체 화면';
    $('.tp-fsbtn').setAttribute('aria-label', on ? '전체 화면 닫기' : '전체 화면');
    try { if (on && el.requestFullscreen && !document.fullscreenElement) await el.requestFullscreen(); else if (!on && document.fullscreenElement) await document.exitFullscreen(); } catch (e) {}
    try { if (on && navigator.wakeLock) fsWake = await navigator.wakeLock.request('screen'); else if (!on && fsWake) { fsWake.release(); fsWake = null; } } catch (e) {}
  }
  // ── 실루엣 장면 (풀스윙). 장면이 준비되지 않았거나 퍼팅이면 아래 그림(SVG)을 씀
  const sprImgs = {}; let spr = null;
  function useSprite(name) {
    const cv = $('.tp-spr'), svg = $('.tp-fig');
    if (!name || !SPRITES[name]) { spr = null; cv.hidden = true; svg.style.display = ''; return; }
    const m = SPRITES[name];
    const show = () => { spr = { m, img: sprImgs[name] }; cv.width = m.w; cv.height = m.h; cv.hidden = false; svg.style.display = 'none'; drawPose(-1, 0, 0); };
    if (sprImgs[name] && sprImgs[name].complete && sprImgs[name].naturalWidth) return show();
    spr = null; cv.hidden = true; svg.style.display = '';
    const im = sprImgs[name] || (sprImgs[name] = new Image());
    im.onload = () => { if ((st.mode === 'full') && SPRITE_OF[st.club] === name) show(); };
    if (!im.src) im.src = new URL('../img/' + m.file, import.meta.url).href;
  }
  function drawSprite(u, back, down) {
    const { m, img } = spr; let f = 0;
    if (u >= 0 && u < back) f = (u / back) * m.top;
    else if (u >= back && u < back + down) f = m.top + ((u - back) / down) * (m.impact - m.top);
    else if (u >= back + down && u < back + down + 0.45) f = m.impact + ((u - back - down) / 0.45) * (m.finish - m.impact);
    else if (u >= back + down + 0.45 && u < back + down + 1.4) f = m.finish;
    f = Math.max(0, Math.min(m.n - 1, Math.round(f)));
    const cv = $('.tp-spr'), g = cv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, m.w, m.h);
    if (flipX()) g.setTransform(-1, 0, 0, 1, m.w, 0);
    g.drawImage(img, (f % m.cols) * m.w, Math.floor(f / m.cols) * m.h, m.w, m.h, 0, 0, m.w, m.h);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (isGold(u, back, down)) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#c9a86a'; g.fillRect(0, 0, m.w, m.h); g.globalCompositeOperation = 'source-over'; }
    // 바닥선
    g.fillStyle = '#2b4436'; g.fillRect(0, Math.min(m.h - 2, m.ground + 1), m.w, 2);
  }
  // 다운스윙이 시작되면(탑 이후) 피니시까지 사람을 금색으로
  const isGold = (u, back, down) => u >= back && u < back + down + 1.4;
  // ── 그림
  const ease = (x) => x * x * (3 - 2 * x);
  function drawPose(u, back, down) {
    $('.tp-fig').classList.toggle('tp-gold', isGold(u, back, down));
    if (spr) { drawSprite(u, back, down); const tot0 = back + down; $('.tp-dot').style.left = (u < 0 || !tot0 ? 0 : Math.min(100, (u / tot0) * 100)) + '%'; return; }
    // 각도: 0 = 아래, 음수 = 화면 왼쪽(오른손잡이 정면 기준 백스윙)
    let arm = 0, hinge = 0;
    const full = st.mode === 'full';
    const TOP = full ? -120 : -22, FIN = full ? 125 : 22, HT = full ? 95 : 0;  // 탑에서 클럽이 머리 위로
    if (u >= 0 && u < back) { const p = Math.pow(u / back, 0.85); arm = TOP * ease(p); hinge = -HT * ease(Math.min(1, p * 1.25)); }
    else if (u >= back && u < back + down) { const p = (u - back) / down; arm = TOP * (1 - p * p); hinge = -HT * (1 - Math.pow(p, 1.6)); }
    else if (u >= back + down && u < back + down + 0.45) { const p = (u - back - down) / 0.45; arm = FIN * ease(p); hinge = (full ? 110 : 0) * ease(p); }
    else if (u >= back + down + 0.45 && u < back + down + 1.4) { arm = FIN; hinge = full ? 110 : 0; }
    // 사람 실루엣 (정면, 오른손잡이). t = 백스윙 꼬임(0~1), f = 피니시 회전(0~1)
    const R = Math.PI / 180, Lc = full ? 92 : 70;
    const t = arm < 0 ? Math.min(1, arm / TOP) : 0, f = arm > 0 ? Math.min(1, arm / FIN) : 0;
    const k = full ? 1 : 0.25;                       // 퍼팅은 몸이 거의 안 움직임
    const sway = 7 * f * k - 3 * t * k;              // 골반 이동 (+ = 타깃 쪽, 화면 오른쪽)
    const hip = [150 + sway, 166], headC = [150 + 4 * f * k - 2 * t * k, 54 + 3 * t * k];
    const shL = [181 - 20 * t * k + 2 * f * k, 90 + 5 * t * k - 2 * f * k];   // 왼어깨(화면 오른쪽)
    const shR = [119 - 3 * t * k + 22 * f * k, 88 - 3 * t * k + 6 * f * k];   // 오른어깨
    const P = [(shL[0] + shR[0]) / 2, (shL[1] + shR[1]) / 2 + 6], La = 84;
    const H = [P[0] + La * Math.sin(arm * R), P[1] + La * Math.cos(arm * R)];
    const c = (arm + hinge) * R; const C = [H[0] + Lc * Math.sin(c), H[1] + Lc * Math.cos(c)];
    const sa = (el, x1, y1, x2, y2) => { const e = $(el); e.setAttribute('x1', x1.toFixed(1)); e.setAttribute('y1', y1.toFixed(1)); e.setAttribute('x2', x2.toFixed(1)); e.setAttribute('y2', y2.toFixed(1)); };
    // 다리: 왼다리(화면 오른쪽)는 버티고, 오른무릎은 피니시에서 안쪽으로
    const kL = [170 + 3 * f * k - 4 * t * k, 222], aL = [180, 266];
    const kR = [130 + 18 * f * k + 4 * t * k, 222 + 4 * f * k], aR = [120 + 10 * f * k, 266 - 10 * f * k];
    sa('.tp-lgL1', hip[0] + 12, hip[1], kL[0], kL[1]); sa('.tp-lgL2', kL[0], kL[1], aL[0], aL[1]);
    sa('.tp-lgR1', hip[0] - 12, hip[1], kR[0], kR[1]); sa('.tp-lgR2', kR[0], kR[1], aR[0], aR[1]);
    const shoe = (el, x, y, rot) => { const e = $(el); e.setAttribute('cx', x.toFixed(1)); e.setAttribute('cy', y.toFixed(1)); e.setAttribute('transform', `rotate(${rot.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})`); };
    shoe('.tp-shL', aL[0] + 5, 272, 0); shoe('.tp-shR', aR[0] - 4 + 6 * f * k, 272 - 6 * f * k, -35 * f * k);
    // 몸통: 어깨 → 허리 → 골반
    const wL = [hip[0] + 19, 140], wR = [hip[0] - 19, 140];
    $('.tp-torso').setAttribute('d', `M${shR[0]},${shR[1]} L${shL[0]},${shL[1]} Q${shL[0] + 2},${(shL[1] + wL[1]) / 2} ${wL[0]},${wL[1]} L${hip[0] + 22},${hip[1] + 4} L${hip[0] - 22},${hip[1] + 4} L${wR[0]},${wR[1]} Q${shR[0] - 2},${(shR[1] + wR[1]) / 2} ${shR[0]},${shR[1]} Z`);
    sa('.tp-neck', headC[0], headC[1] + 10, (shL[0] + shR[0]) / 2, (shL[1] + shR[1]) / 2 - 2);
    const hc = $('.tp-headc'); hc.setAttribute('cx', headC[0].toFixed(1)); hc.setAttribute('cy', headC[1].toFixed(1));
    $('.tp-cap').setAttribute('d', `M${headC[0] - 18},${headC[1] - 2} Q${headC[0]},${headC[1] - 26} ${headC[0] + 18},${headC[1] - 2} L${headC[0] + 24},${headC[1]} Z`);
    // 팔: 양 어깨에서 손으로 (팔꿈치 없이 굵은 선)
    sa('.tp-arL', shL[0] - 4, shL[1] + 4, H[0], H[1]); sa('.tp-arR', shR[0] + 4, shR[1] + 4, H[0], H[1]);
    const hd = $('.tp-hands'); hd.setAttribute('cx', H[0].toFixed(1)); hd.setAttribute('cy', H[1].toFixed(1));
    sa('.tp-club', H[0], H[1], C[0], C[1]);
    const dx = Math.cos(c), dy = -Math.sin(c);       // 클럽 끝에 짧은 헤드
    sa('.tp-chd', C[0] - 3 * dx, C[1] - 3 * dy, C[0] + 9 * dx, C[1] + 9 * dy);
    const hit = u >= back + down && u < back + down + 0.12;
    $('.tp-head2').setAttribute('r', hit ? '14' : '0');
    $('.tp-ball').setAttribute('cx', u >= back + down && u < back + down + 1.4 ? String(150 + Math.min(130, (u - back - down) * 420)) : '150');
    $('.tp-head2').setAttribute('cx', '150');
    const tot = back + down; const dot = $('.tp-dot');
    dot.style.left = (u < 0 || !tot ? 0 : Math.min(100, (u / tot) * 100)) + '%';
  }
  function setWords(u) {
    const w1 = $('.tp-w1'), w2 = $('.tp-w2'), w3 = $('.tp-w3'), line = $('.tp-line i');
    if (!w1) return;
    if (u < 0 || !plan) { [w1, w2, w3].forEach((w) => w && w.classList.remove('on', 'hit')); line.style.width = '0'; return; }
    const { back, down } = plan, j = 0;
    const end = back + down + 0.6;
    const active = u >= 0 && u < end;
    w1.classList.toggle('on', active);
    if (w2) w2.classList.toggle('on', active && u >= j);
    w3.classList.toggle('on', active && u >= back);
    w3.classList.toggle('hit', u >= back + down && u < back + down + 0.15);
    line.style.width = !active ? '0' : (Math.max(0, Math.min(1, (u - j) / (back - j))) * 100) + '%';
  }
  let lastFlash = '';
  function doFlash(color, id) {
    if (!st.side || lastFlash === id) return; lastFlash = id;
    flash.style.background = color; flash.style.transition = 'none'; flash.style.opacity = '0.85';
    requestAnimationFrame(() => { flash.style.transition = 'opacity .35s'; flash.style.opacity = '0'; });
  }
  function frame() {
    if (!playing || !plan) return;
    const now = ctx.currentTime - st.latency / 1000;
    let S = null, idx = -1;
    for (let i = plan.reps.length - 1; i >= 0; i--) if (plan.reps[i] <= now + 0.0001) { S = plan.reps[i]; idx = i; break; }
    const u = S === null ? -1 : now - S;
    drawPose(u, plan.back, plan.down); setWords(u);
    if (S !== null) {
      if (u >= 0 && u < 0.1) doFlash('#ffffff', 's' + idx);
      else if (u >= plan.back && u < plan.back + 0.1) doFlash('#f5d547', 't' + idx);
      else if (u >= plan.back + plan.down && u < plan.back + plan.down + 0.1) doFlash('#6fbf93', 'i' + idx);
    }
    raf = requestAnimationFrame(frame);
  }

  function onVis() {
    if (document.hidden && playing) { stop(); $('.tp-status').textContent = '멈췄어요 · 다시 시작을 누르세요'; }
  }
  document.addEventListener('visibilitychange', onVis);
  renderControls();

  return {
    destroy() { stop(); setFS(false); document.removeEventListener('fullscreenchange', onFsChange); document.removeEventListener('visibilitychange', onVis); el.remove(); try { ctx && ctx.close(); } catch (e) {} },
  };
}
