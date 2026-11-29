// 러프 클리너 — 두 영상 비교 (나란히 · 겹쳐 · 두 방향 묶음)
// 기준 시각(임팩트 > 어드레스 > 처음)을 맞추고, 배속이 다른 영상은 실제 시간 기준으로 맞춘다.

let styleInjected = false;
function injectStyle() {
  if (styleInjected) return;
  styleInjected = true;
  const s = document.createElement('style');
  s.textContent = `
.cp-root{display:flex;flex-direction:column;gap:10px;color:var(--text,#e9efe9);font-family:inherit}
.cp-top{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.cp-seg{display:inline-flex;border:1px solid var(--line,#2c3832);border-radius:10px;overflow:hidden}
.cp-seg button{border:0;border-radius:0}
.cp-root button{min-height:44px;min-width:44px;padding:8px 12px;border-radius:10px;border:1px solid var(--line,#2c3832);
  background:var(--panel2,#1f2924);color:var(--text,#e9efe9);font:inherit;font-size:15px;font-weight:600;cursor:pointer}
.cp-root button.on{background:var(--accent,#7fd18b);color:#0d1a10;border-color:var(--accent,#7fd18b)}
.cp-root button:disabled{opacity:.4}
.cp-op[hidden]{display:none!important}
.cp-op{display:flex;align-items:center;gap:8px;font-size:14px;color:var(--dim,#9aa89f)}
.cp-op input{width:130px;min-height:44px}
.cp-stage{display:grid;gap:8px;grid-template-columns:1fr}
.cp-root.cp-wide .cp-stage.cp-side{grid-template-columns:1fr 1fr}
.cp-cell{position:relative;background:#000;border-radius:var(--r,14px);overflow:hidden;min-width:0}
.cp-cell video{display:block;width:100%;height:100%;object-fit:contain;background:#000}
.cp-stage.cp-side .cp-cell{height:min(34vh,380px)}
.cp-root.cp-wide .cp-stage.cp-side .cp-cell{height:min(62vh,620px)}
.cp-stage.cp-over .cp-cell{height:min(62vh,620px)}
.cp-stage.cp-over .cp-cell video{position:absolute;inset:0}
.cp-tag{position:absolute;left:8px;top:8px;z-index:2;background:rgba(15,20,18,.8);border-radius:999px;padding:4px 10px;font-size:13px;font-weight:700}
.cp-tag.cp-b{left:auto;right:8px}
.cp-bar{position:relative;height:44px;touch-action:none;cursor:pointer}
.cp-track{position:absolute;left:0;right:0;top:20px;height:4px;background:var(--line,#2c3832);border-radius:2px}
.cp-fill{position:absolute;left:0;top:20px;height:4px;background:var(--accent,#7fd18b);border-radius:2px}
.cp-head{position:absolute;top:12px;width:20px;height:20px;margin-left:-10px;border-radius:50%;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.6)}
.cp-mk{position:absolute;width:3px;height:9px;margin-left:-1.5px;border-radius:1px}
.cp-mk.cp-ma{top:8px} .cp-mk.cp-mb{top:28px}
.cp-ctrl{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.cp-time{font-variant-numeric:tabular-nums;color:var(--dim,#9aa89f);font-size:14px;margin-left:auto}
.cp-legend{display:flex;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--dim,#9aa89f)}
.cp-legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:4px;vertical-align:-1px}
`;
  document.head.appendChild(s);
}

const PH = [['address', '어드레스'], ['top', '탑'], ['impact', '임팩트'], ['finish', '피니시']];
const VIEW_LABEL = { face: '정면', dtl: '뒤쪽' };

function anchorKey(a, b) {
  if (a.marks && b.marks && a.marks.impact != null && b.marks.impact != null) return 'impact';
  if (a.marks && b.marks && a.marks.address != null && b.marks.address != null) return 'address';
  return null;
}

export function mountCompare(root, { a, b, mode = 'side' } = {}) {
  injectStyle();
  const sa = Number(a.speed) || 1, sb = Number(b.speed) || 1;
  const key = anchorKey(a, b);
  const anA = key ? a.marks[key] : 0, anB = key ? b.marks[key] : 0;
  const labA = a.label || VIEW_LABEL[a.view] || '영상 1';
  const labB = b.label || VIEW_LABEL[b.view] || '영상 2';

  const box = document.createElement('div');
  box.className = 'cp-root';
  box.innerHTML = `
    <div class="cp-top">
      <span class="cp-seg"><button type="button" data-mode="side">나란히</button><button type="button" data-mode="over">겹쳐 보기</button></span>
      <label class="cp-op" hidden>위 영상 투명도 <input type="range" min="0" max="100" value="50"></label>
    </div>
    <div class="cp-stage"></div>
    <div class="cp-bar"><div class="cp-track"></div><div class="cp-fill"></div><div class="cp-head"></div></div>
    <div class="cp-ctrl">
      <button type="button" data-a="back" aria-label="한 장면 뒤로">◀</button>
      <button type="button" data-a="play" class="cp-play">재생</button>
      <button type="button" data-a="fwd" aria-label="한 장면 앞으로">▶</button>
      <span class="cp-seg"><button type="button" data-r="0.25">0.25배</button><button type="button" data-r="0.5">0.5배</button><button type="button" data-r="1">1배</button></span>
      <button type="button" data-a="anchor">${key === 'address' ? '어드레스로' : '임팩트로'}</button>
      <span class="cp-time"></span>
    </div>
    <div class="cp-legend"></div>`;
  root.appendChild(box);

  const stage = box.querySelector('.cp-stage');
  const mkCell = (src, lab, cls) => {
    const c = document.createElement('div'); c.className = 'cp-cell';
    const v = document.createElement('video');
    v.src = src; v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
    const t = document.createElement('span'); t.className = 'cp-tag ' + cls; t.textContent = lab;
    c.append(v, t);
    return { c, v, t };
  };
  const A = mkCell(a.url, labA, 'cp-a');
  const B = mkCell(b.url, labB, 'cp-b');
  const va = A.v, vb = B.v;

  // 실제 시간 R(초, 기준 시각 = 0) ↔ 각 영상 시간
  const tA = R => anA + R * sa, tB = R => anB + R * sb;
  const rA = t => (t - anA) / sa, rB = t => (t - anB) / sb;
  // 느린 쪽(배속 큰 쪽)을 주 영상으로
  const masterIsA = sa >= sb;
  const master = masterIsA ? va : vb, follower = masterIsA ? vb : va;
  const sMax = Math.max(sa, sb);

  let rate = 0.5, R = 0, Rmin = 0, Rmax = 1, playing = false, curMode = mode === 'overlay' ? 'over' : 'side';
  const opIn = box.querySelector('.cp-op input');

  function layout() {
    stage.className = 'cp-stage ' + (curMode === 'over' ? 'cp-over' : 'cp-side');
    stage.innerHTML = '';
    if (curMode === 'over') {
      const c = document.createElement('div'); c.className = 'cp-cell';
      c.append(va, vb, A.t, B.t);
      vb.style.opacity = String(opIn.value / 100);
      stage.appendChild(c);
    } else {
      vb.style.opacity = '';
      A.c.append(va, A.t); B.c.append(vb, B.t);
      stage.append(A.c, B.c);
    }
    box.querySelector('.cp-op').hidden = curMode !== 'over';
    box.querySelectorAll('[data-mode]').forEach(x => x.classList.toggle('on', x.dataset.mode === curMode));
  }

  const ro = new ResizeObserver(() => { box.classList.toggle('cp-wide', box.clientWidth >= 700); drawBar(); });
  ro.observe(box);

  function range() {
    const da = va.duration, db = vb.duration;
    if (!isFinite(da) || !isFinite(db)) return;
    Rmin = Math.min(rA(0), rB(0));
    Rmax = Math.max(rA(da), rB(db));
  }
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function seekR(r) {
    R = clamp(r, Rmin, Rmax);
    const ta = clamp(tA(R), 0, (va.duration || 0) - 0.001);
    const tb = clamp(tB(R), 0, (vb.duration || 0) - 0.001);
    if (isFinite(ta)) va.currentTime = ta;
    if (isFinite(tb)) vb.currentTime = tb;
    drawBar();
  }

  function applyRates() {
    const rm = rate, rf = rate * (masterIsA ? sb : sa) / sMax;
    master.playbackRate = clamp(rm, 0.0625, 16);
    follower.playbackRate = clamp(rf, 0.0625, 16);
    box.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('on', Number(x.dataset.r) === rate));
  }

  // 동기화: 주 영상 시간을 기준으로 따라가는 영상을 바로잡음
  let rvfc = null, timer = null;
  function syncOnce() {
    const Rm = masterIsA ? rA(va.currentTime) : rB(vb.currentTime);
    R = Rm;
    const want = masterIsA ? tB(R) : tA(R);
    const fd = follower.duration || 0;
    if (want < 0 || want > fd) {
      if (!follower.paused) follower.pause();
      const edge = clamp(want, 0, fd - 0.001);
      if (Math.abs(follower.currentTime - edge) > 0.02) follower.currentTime = edge;
    } else {
      if (playing && follower.paused) follower.play().catch(() => {});
      const diff = want - follower.currentTime; // 양수 = 따라가는 영상이 늦음
      const base = clamp(rate * (masterIsA ? sb : sa) / sMax, 0.0625, 16);
      if (!playing || Math.abs(diff) > 0.15) { follower.currentTime = want; follower.playbackRate = base; }
      else follower.playbackRate = clamp(base * (1 + clamp(diff * 5, -0.15, 0.15)), 0.0625, 16); // 부드럽게 따라잡기
    }
    if (master.ended || R >= Rmax - 0.001) { pause(); }
    drawBar();
  }
  function loop() {
    if (!playing) return;
    syncOnce();
    if (master.requestVideoFrameCallback) rvfc = master.requestVideoFrameCallback(loop);
  }

  function play() {
    if (R >= Rmax - 0.01) seekR(Rmin);
    playing = true;
    applyRates();
    // 주 영상이 아직 시작 전 구간이면 주 영상 시작점으로
    const mt = masterIsA ? tA(R) : tB(R);
    if (mt < 0) { seekR(masterIsA ? rA(0) : rB(0)); }
    master.play().catch(() => {});
    const ft = masterIsA ? tB(R) : tA(R);
    if (ft >= 0 && ft <= (follower.duration || 0)) follower.play().catch(() => {});
    if (master.requestVideoFrameCallback) rvfc = master.requestVideoFrameCallback(loop);
    else timer = setInterval(syncOnce, 120);
    box.querySelector('.cp-play').textContent = '멈춤';
  }
  function pause() {
    playing = false;
    va.pause(); vb.pause();
    if (rvfc != null && master.cancelVideoFrameCallback) master.cancelVideoFrameCallback(rvfc);
    rvfc = null;
    if (timer) clearInterval(timer); timer = null;
    box.querySelector('.cp-play').textContent = '재생';
    drawBar();
  }

  // 시간 막대
  const bar = box.querySelector('.cp-bar');
  function pos(r) { return (r - Rmin) / ((Rmax - Rmin) || 1) * 100; }
  function drawBar() {
    const f = box.querySelector('.cp-fill'), h = box.querySelector('.cp-head');
    const p = clamp(pos(R), 0, 100);
    f.style.width = p + '%'; h.style.left = p + '%';
    const ms = Math.round(R * 1000);
    box.querySelector('.cp-time').textContent = (key ? (key === 'impact' ? '임팩트 기준 ' : '어드레스 기준 ') : '') + (ms >= 0 ? '+' : '') + (ms / 1000).toFixed(3) + '초';
  }
  function drawMarks() {
    bar.querySelectorAll('.cp-mk').forEach(x => x.remove());
    const add = (m, conv, cls) => {
      if (!m) return;
      for (const [k] of PH) {
        if (m[k] == null) continue;
        const d = document.createElement('i');
        d.className = 'cp-mk ' + cls;
        d.style.left = clamp(pos(conv(m[k])), 0, 100) + '%';
        d.style.background = `var(--ph-${k})`;
        d.title = k;
        bar.appendChild(d);
      }
    };
    add(a.marks, rA, 'cp-ma'); add(b.marks, rB, 'cp-mb');
    box.querySelector('.cp-legend').innerHTML =
      PH.map(([k, n]) => `<span><i style="background:var(--ph-${k})"></i>${n}</span>`).join('') +
      `<span>위 줄: ${labA} · 아래 줄: ${labB}</span>`;
  }
  let scrub = false;
  bar.addEventListener('pointerdown', e => { scrub = true; bar.setPointerCapture(e.pointerId); if (playing) pause(); scrubTo(e); });
  bar.addEventListener('pointermove', e => { if (scrub) scrubTo(e); });
  bar.addEventListener('pointerup', () => { scrub = false; });
  function scrubTo(e) {
    const r = bar.getBoundingClientRect();
    const f = clamp((e.clientX - r.left) / r.width, 0, 1);
    seekR(Rmin + f * (Rmax - Rmin));
  }

  box.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t || !box.contains(t)) return;
    if (t.dataset.mode) { curMode = t.dataset.mode; layout(); }
    else if (t.dataset.r) { rate = Number(t.dataset.r); applyRates(); }
    else if (t.dataset.a === 'play') { playing ? pause() : play(); }
    else if (t.dataset.a === 'anchor') { pause(); seekR(0); }
    else if (t.dataset.a === 'back' || t.dataset.a === 'fwd') {
      pause();
      const step = (1 / 30) / sMax; // 느린 영상 기준 한 장면
      seekR(R + (t.dataset.a === 'fwd' ? step : -step));
    }
  });
  opIn.addEventListener('input', () => { vb.style.opacity = String(opIn.value / 100); });

  let ready = 0;
  const onMeta = () => {
    if (++ready < 2) return;
    range(); drawMarks(); seekR(Math.max(Rmin, Math.min(0, Rmax)));
  };
  va.addEventListener('loadedmetadata', onMeta, { once: true });
  vb.addEventListener('loadedmetadata', onMeta, { once: true });
  if (va.readyState >= 1) onMeta();
  if (vb.readyState >= 1) onMeta();

  const onHide = () => { if (document.hidden) pause(); };
  document.addEventListener('visibilitychange', onHide);

  layout(); applyRates(); drawBar();

  return {
    destroy() {
      pause(); ro.disconnect();
      document.removeEventListener('visibilitychange', onHide);
      va.removeAttribute('src'); vb.removeAttribute('src'); va.load(); vb.load();
      box.remove();
    },
    // 시험용
    _state: () => ({ R, Rmin, Rmax, ta: va.currentTime, tb: vb.currentTime, anA, anB, sa, sb, key }),
    _seekR: seekR, _play: play, _pause: pause, _setRate: r => { rate = r; applyRates(); },
  };
}
