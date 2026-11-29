// 러프 클리너 · 템포 연습 (짜장면 3:1 · 짬뽕 2:1)
const F = 1 / 30;
const STEPS = {
  full: [{ b: 21, d: 7, name: '빠름' }, { b: 24, d: 8, name: '보통' }, { b: 27, d: 9, name: '느림' }],
  putt: [{ b: 14, d: 7, name: '빠름' }, { b: 16, d: 8, name: '보통' }, { b: 18, d: 9, name: '느림' }],
};
const JJA = 0.215; // 짜 = 백스윙 앞 21.5%
const KEY = 'rc.tempo.v1';
const DEF = { mode: 'full', step: 1, sound: 'ai', repeat: 'loop', gap: 4, side: false, latency: 0, click: true };

const CSS = `
.tp-root{display:grid;gap:12px;color:var(--text,#e9efe9);font-family:-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;position:relative}
.tp-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.tp-seg{display:inline-flex;background:var(--panel2,#1f2924);border:1px solid var(--line,#2c3832);border-radius:12px;padding:3px;gap:3px;flex-wrap:wrap}
.tp-seg button{min-height:44px;padding:8px 12px;border:0;border-radius:9px;background:transparent;color:var(--dim,#9aa89f);font:inherit;font-weight:700;font-size:15px}
.tp-seg button[aria-pressed=true]{background:var(--accent,#7fd18b);color:#0d1a10}
.tp-seg button small{display:block;font-size:11px;font-weight:600;opacity:.8}
.tp-label{font-size:13px;color:var(--dim,#9aa89f);min-width:56px}
.tp-stage{background:var(--panel,#18201c);border:1px solid var(--line,#2c3832);border-radius:var(--r,14px);padding:12px;display:grid;gap:10px}
.tp-fig{width:100%;height:auto;max-height:46vh;display:block;margin:0 auto}
.tp-words{display:flex;align-items:center;gap:6px;justify-content:center;font-size:clamp(30px,9vw,52px);font-weight:900;letter-spacing:-1px;min-height:64px}
.tp-w{color:#3b4a43;transition:color .05s}
.tp-w.on{color:var(--text,#e9efe9)}
.tp-w.tp-top.on{color:var(--ph-top,#f5d547)}
.tp-w.hit{color:var(--ph-impact,#ff8a4c);transform:scale(1.12)}
.tp-line{flex:1 1 auto;max-width:44%;height:6px;background:#2a3530;border-radius:6px;overflow:hidden}
.tp-line i{display:block;height:100%;width:0;background:var(--text,#e9efe9);border-radius:6px}
.tp-bar{position:relative;display:flex;height:18px;border-radius:9px;overflow:hidden;gap:3px}
.tp-bar b{display:block;height:100%}
.tp-bar .bk{background:#35514a}.tp-bar .dn{background:#6b4a2c}
.tp-dot{position:absolute;top:-3px;width:24px;height:24px;margin-left:-12px;border-radius:50%;background:var(--text,#e9efe9);box-shadow:0 0 0 3px #0f1412}
.tp-barlab{display:flex;justify-content:space-between;font-size:12px;color:var(--dim,#9aa89f)}
.tp-go{min-height:64px;font:inherit;font-size:22px;font-weight:800;border-radius:16px;border:0;background:var(--accent,#7fd18b);color:#0d1a10;width:100%}
.tp-go.stop{background:var(--bad,#ef6f5e);color:#fff}
.tp-status{min-height:20px;font-size:14px;color:var(--warn,#f2b84b);text-align:center}
.tp-opts{display:grid;gap:10px;background:var(--panel,#18201c);border:1px solid var(--line,#2c3832);border-radius:var(--r,14px);padding:12px}
.tp-opts input[type=range]{flex:1;min-width:140px;height:44px;accent-color:var(--accent,#7fd18b)}
.tp-chk{display:inline-flex;align-items:center;gap:8px;min-height:44px;font-size:15px}
.tp-chk input{width:22px;height:22px;accent-color:var(--accent,#7fd18b)}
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

export function mountTempo(root, { audioBase = 'audio/' } = {}) {
  injectCSS();
  const st = load();
  const hasVib = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  if (st.sound === 'vib' && !hasVib) st.sound = 'ai';
  let ctx = null, manifest = null, buffers = {}, playing = false, plan = null, timer = null, raf = 0, wake = null, sources = [], vibTimers = [];
  const log = (window.__tempoLog = []);

  const el = document.createElement('div'); el.className = 'tp-root';
  el.innerHTML = `
  <div class="tp-head" style="display:grid;gap:10px">
    <div class="tp-row"><span class="tp-label">종류</span><div class="tp-seg" data-k="mode">
      <button data-v="full">풀스윙 · 짜장면</button><button data-v="putt">퍼팅 · 짬뽕</button></div></div>
    <div class="tp-row"><span class="tp-label">빠르기</span><div class="tp-seg" data-k="step"></div></div>
    <div class="tp-row"><span class="tp-label">소리</span><div class="tp-seg" data-k="sound">
      <button data-v="ai">목소리·런웨이</button><button data-v="hs">목소리·HS</button><button data-v="beep">삐</button>${hasVib ? '<button data-v="vib">진동만</button>' : ''}</div></div>
  </div>
  <div class="tp-rule">연습·친선 전용 · 정식 시합 라운드 중 사용 금지(규칙 4.3a)</div>
  <div class="tp-stage">
    <svg class="tp-fig" viewBox="0 0 300 300" aria-label="스윙 그림">
      <line x1="20" y1="276" x2="280" y2="276" stroke="#2c3832" stroke-width="3"/>
      <circle class="tp-ball" cx="150" cy="268" r="7" fill="#e9efe9"/>
      <circle cx="150" cy="62" r="20" fill="none" stroke="#9aa89f" stroke-width="6"/>
      <line x1="150" y1="84" x2="150" y2="170" stroke="#9aa89f" stroke-width="8" stroke-linecap="round"/>
      <line x1="150" y1="170" x2="128" y2="272" stroke="#9aa89f" stroke-width="8" stroke-linecap="round"/>
      <line x1="150" y1="170" x2="172" y2="272" stroke="#9aa89f" stroke-width="8" stroke-linecap="round"/>
      <line class="tp-arm" x1="150" y1="98" x2="150" y2="178" stroke="#c9d3cc" stroke-width="7" stroke-linecap="round"/>
      <line class="tp-club" x1="150" y1="178" x2="150" y2="266" stroke="#f2b84b" stroke-width="5" stroke-linecap="round"/>
      <circle class="tp-head2" cx="150" cy="268" r="0" fill="#f2b84b"/>
    </svg>
    <div class="tp-words"></div>
    <div><div class="tp-bar"><b class="bk"></b><b class="dn"></b><span class="tp-dot" style="left:0%"></span></div>
      <div class="tp-barlab"><span class="tp-lb1"></span><span class="tp-lb2"></span></div></div>
  </div>
  <div style="display:grid;gap:10px">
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
  function stepObj() { return STEPS[st.mode][Math.min(st.step, 2)]; }
  function renderControls() {
    el.querySelector('[data-k=step]').innerHTML = STEPS[st.mode].map((s, i) =>
      `<button data-v="${i}">${s.name}<small>${s.b}/${s.d}</small></button>`).join('');
    el.querySelectorAll('.tp-seg').forEach((seg) => {
      const k = seg.dataset.k;
      seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(String(st[k]) === b.dataset.v)));
    });
    const full = st.mode === 'full';
    $('.tp-words').innerHTML = full
      ? '<span class="tp-w tp-w1">짜</span><span class="tp-w tp-w2">장</span><span class="tp-line"><i></i></span><span class="tp-w tp-w3 tp-top">면</span>'
      : '<span class="tp-w tp-w1">짬</span><span class="tp-line"><i></i></span><span class="tp-w tp-w3 tp-top">뽕</span>';
    $('.tp-bar .bk').style.flex = full ? '3' : '2';
    $('.tp-bar .dn').style.flex = '1';
    const s = stepObj();
    $('.tp-lb1').textContent = `${full ? '백스윙' : '백스트로크'} ${(s.b * F).toFixed(2)}초`;
    $('.tp-lb2').textContent = `${full ? '다운스윙' : '임팩트까지'} ${(s.d * F).toFixed(2)}초 · ${full ? '3' : '2'} : 1`;
    $('.tp-sidechk').checked = !!st.side; el.classList.toggle('tp-side', !!st.side);
    $('.tp-clickchk').checked = !!st.click; $('.tp-clickrow').style.display = st.sound === 'beep' ? '' : 'none';
    $('.tp-lat').value = st.latency; $('.tp-latv').textContent = `${st.latency}ms`;
    $('.tp-mindtip').textContent = full
      ? "시합에서는 소리 대신 머릿속으로 '짜자아앙 면'을 외워 보세요. 머릿속으로 외는 건 규칙 위반이 아니에요."
      : "시합에서는 소리 대신 머릿속으로 '짬~ 뽕'을 외워 보세요. 머릿속으로 외는 건 규칙 위반이 아니에요.";
    drawPose(-1, 0, 0);
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('.tp-seg button'); if (!b) return;
    const k = b.parentElement.dataset.k; let v = b.dataset.v;
    if (k === 'step' || k === 'gap') v = Number(v);
    if (k === 'mode' && v !== st.mode) st.step = 1;
    st[k] = v; save(st); const was = playing; stop(); renderControls(); if (was) start();
  });
  $('.tp-sidechk').addEventListener('change', (e) => { st.side = e.target.checked; save(st); renderControls(); });
  $('.tp-clickchk').addEventListener('change', (e) => { st.click = e.target.checked; save(st); });
  $('.tp-lat').addEventListener('input', (e) => { st.latency = Number(e.target.value); $('.tp-latv').textContent = `${st.latency}ms`; save(st); });
  $('.tp-go').addEventListener('click', () => (playing ? stop() : start()));

  // ── 오디오
  async function ensureCtx() {
    if (!ctx) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
      const AC = window.AudioContext || window.webkitAudioContext; ctx = new AC();
    }
    if (ctx.state !== 'running') { try { await ctx.resume(); } catch (e) {} }
    return ctx;
  }
  async function getManifest() {
    if (manifest) return manifest;
    try { const r = await fetch(audioBase + 'manifest.json'); manifest = await r.json(); } catch (e) { manifest = {}; }
    return manifest;
  }
  async function getBuffer(key) {
    if (buffers[key]) return buffers[key];
    const m = (await getManifest())[key]; if (!m) return null;
    try {
      const ab = await (await fetch(audioBase + m.file)).arrayBuffer();
      const buf = await new Promise((res, rej) => { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
      buffers[key] = { buf, pre: m.pre }; return buffers[key];
    } catch (e) { return null; }
  }
  function tone(t, f, dur, amp, rel = 0.04) {
    if (dur <= 0.01) return;
    const g = ctx.createGain(); g.connect(ctx.destination);
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
    o1.frequency.value = f; o2.frequency.value = f * 2; g2.gain.value = 0.25;
    o1.connect(g); o2.connect(g2); g2.connect(g);
    const a = amp / 1.25, r = Math.min(rel, dur / 2);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.006);
    g.gain.setValueAtTime(a, t + dur - r); g.gain.linearRampToValueAtTime(0, t + dur);
    o1.start(t); o2.start(t); o1.stop(t + dur + 0.01); o2.stop(t + dur + 0.01); sources.push(o1, o2);
  }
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
    if (st.sound === 'beep') {
      if (full) {
        const j = back * JJA;
        tone(S, 520, j * 0.8, 0.45); tone(S + j, 660, back - j - 0.01, 0.45, 0.03); tone(S + back, 880, down, 0.65, 0.02);
      } else { tone(S, 520, back - 0.02, 0.3); tone(S + back, 880, down, 0.65, 0.02); }
      if (st.click) click(S + back + down);
    } else if (st.sound === 'vib') {
      vibAt(S, 30); if (full) vibAt(S + back, 30); vibAt(S + back + down, 60);
    } else if (plan.voice) {
      const s = ctx.createBufferSource(); s.buffer = plan.voice.buf; s.connect(ctx.destination);
      const at = S - plan.voice.pre;
      if (at >= ctx.currentTime) s.start(at); else s.start(ctx.currentTime, ctx.currentTime - at);
      sources.push(s);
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
    const key = `${full ? 'full' : 'putt'}-${s.b}-${s.d}-${st.sound}`;
    let voice = null;
    if (st.sound === 'ai' || st.sound === 'hs') {
      $('.tp-status').textContent = '소리를 불러오는 중…';
      voice = await getBuffer(key);
      if (!voice) { $('.tp-status').textContent = '목소리 파일을 못 불러와서 삐 소리로 할게요.'; }
      else $('.tp-status').textContent = '';
    } else $('.tp-status').textContent = '';
    const back = s.b * F, down = s.d * F;
    plan = { full, back, down, voice, period: back + down + Number(st.gap), next: ctx.currentTime + 0.6, count: 0, reps: [] };
    if ((st.sound === 'ai' || st.sound === 'hs') && !voice) st.sound = 'beep';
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

  // ── 그림
  const ease = (x) => x * x * (3 - 2 * x);
  function drawPose(u, back, down) {
    // 각도: 0 = 아래, 음수 = 화면 왼쪽(오른손잡이 정면 기준 백스윙)
    let arm = 0, hinge = 0;
    const full = st.mode === 'full';
    const TOP = full ? -115 : -22, FIN = full ? 125 : 22, HT = full ? 85 : 0;
    if (u >= 0 && u < back) { const p = Math.pow(u / back, 0.85); arm = TOP * ease(p); hinge = HT * ease(Math.min(1, p * 1.25)); }
    else if (u >= back && u < back + down) { const p = (u - back) / down; arm = TOP * (1 - p * p); hinge = HT * (1 - Math.pow(p, 1.6)); }
    else if (u >= back + down && u < back + down + 0.45) { const p = (u - back - down) / 0.45; arm = FIN * ease(p); hinge = -(full ? 70 : 0) * ease(p); }
    else if (u >= back + down + 0.45 && u < back + down + 1.4) { arm = FIN; hinge = full ? -70 : 0; }
    const R = Math.PI / 180, P = [150, 98], La = 80, Lc = 88;
    const H = [P[0] + La * Math.sin(arm * R), P[1] + La * Math.cos(arm * R)];
    const c = (arm + hinge) * R; const C = [H[0] + Lc * Math.sin(c), H[1] + Lc * Math.cos(c)];
    const A = $('.tp-arm'), K = $('.tp-club');
    A.setAttribute('x2', H[0].toFixed(1)); A.setAttribute('y2', H[1].toFixed(1));
    K.setAttribute('x1', H[0].toFixed(1)); K.setAttribute('y1', H[1].toFixed(1));
    K.setAttribute('x2', C[0].toFixed(1)); K.setAttribute('y2', C[1].toFixed(1));
    const hit = u >= back + down && u < back + down + 0.12;
    $('.tp-head2').setAttribute('r', hit ? '14' : '0');
    $('.tp-ball').setAttribute('cx', u >= back + down && u < back + down + 1.4 ? String(150 + Math.min(130, (u - back - down) * 420)) : '150');
    const tot = back + down; const dot = $('.tp-dot');
    dot.style.left = (u < 0 || !tot ? 0 : Math.min(100, (u / tot) * 100)) + '%';
  }
  function setWords(u) {
    const w1 = $('.tp-w1'), w2 = $('.tp-w2'), w3 = $('.tp-w3'), line = $('.tp-line i');
    if (!w1) return;
    if (u < 0 || !plan) { [w1, w2, w3].forEach((w) => w && w.classList.remove('on', 'hit')); line.style.width = '0'; return; }
    const { back, down, full } = plan, j = full ? back * JJA : 0;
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
      else if (u >= plan.back + plan.down && u < plan.back + plan.down + 0.1) doFlash('#7fd18b', 'i' + idx);
    }
    raf = requestAnimationFrame(frame);
  }

  function onVis() {
    if (document.hidden && playing) { stop(); $('.tp-status').textContent = '멈췄어요 · 다시 시작을 누르세요'; }
  }
  document.addEventListener('visibilitychange', onVis);
  renderControls();

  return {
    destroy() { stop(); document.removeEventListener('visibilitychange', onVis); el.remove(); try { ctx && ctx.close(); } catch (e) {} },
  };
}
