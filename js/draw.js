// 러프 클리너 — 그리기 레이어 (선 · 각도 · 정렬 확인)
// 좌표는 영상 원본 픽셀 기준으로 저장한다.

const NS = 'http://www.w3.org/2000/svg';
const ALIGN_STEPS = [
  { key: 'ball', text: '공을 눌러 주세요' },
  { key: 'target', text: '멀리 있는 실제 타깃(깃발·표지판)을 눌러 주세요' },
  { key: 'feet', text: '발끝 선: 두 발끝을 차례로 눌러 주세요', label: '발끝', n: 2 },
  { key: 'hip', text: '골반 선: 양쪽 골반을 차례로 눌러 주세요', label: '골반', n: 2 },
  { key: 'shoulder', text: '어깨 선: 양쪽 어깨를 차례로 눌러 주세요', label: '어깨', n: 2 },
];
const BODY_KEYS = ['feet', 'hip', 'shoulder'];
const BODY_LABEL = { feet: '발끝', hip: '골반', shoulder: '어깨' };
const PARALLEL_DEG = 2;

let styleInjected = false;
function injectStyle() {
  if (styleInjected) return;
  styleInjected = true;
  const s = document.createElement('style');
  s.textContent = `
.dr-host{position:relative}
.dr-svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;touch-action:none;z-index:3}
.dr-svg.dr-pass{pointer-events:none}
.dr-guide{position:absolute;left:8px;right:8px;top:8px;z-index:4;display:flex;flex-direction:column;gap:6px;align-items:flex-start;pointer-events:none}
.dr-chip{pointer-events:auto;background:rgba(15,20,18,.82);color:var(--text,#e9efe9);border:1px solid var(--line,#2c3832);
  border-radius:999px;padding:7px 12px;font-size:14px;line-height:1.35;max-width:100%}
.dr-chip b{color:var(--accent,#c9a86a)}
.dr-chip .dr-skip{margin-left:8px;color:var(--warn,#f2b84b);text-decoration:underline;cursor:pointer;background:none;border:0;font:inherit;padding:0;min-height:0}
.dr-res{background:rgba(15,20,18,.9)}
.dr-res .ok{color:var(--accent,#c9a86a)} .dr-res .open{color:var(--warn,#f2b84b)} .dr-res .closed{color:#5fa8ff}
.dr-bar{display:flex;gap:6px;flex-wrap:wrap;padding:8px 0;align-items:center}
.dr-bar button{min-height:44px;min-width:44px;padding:8px 12px;border-radius:10px;border:1px solid var(--line,#2c3832);
  background:var(--panel2,#1f2924);color:var(--text,#e9efe9);font:inherit;font-size:15px;font-weight:600;cursor:pointer}
.dr-bar button.on{background:var(--accent,#c9a86a);color:#0c1a14;border-color:var(--accent,#c9a86a)}
.dr-bar .dr-sp{flex:1}
.dr-loupe{position:absolute;width:110px;height:110px;border-radius:50%;border:2px solid #fff;box-shadow:0 2px 10px rgba(0,0,0,.6);
  z-index:5;pointer-events:none;display:none;overflow:hidden;background:#000}
.dr-loupe canvas{width:100%;height:100%;display:block}
.dr-loupe::after{content:'';position:absolute;left:50%;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;
  border:2px solid var(--warn,#f2b84b);border-radius:50%}
`;
  document.head.appendChild(s);
}

function clone(o) { return JSON.parse(JSON.stringify(o)); }

// 몸 선 판정 (영상 픽셀 좌표, y 아래 방향)
export function judgeBodyLine(p1, p2, target, hand = 'R') {
  let dx = p2.x - p1.x, dy = p2.y - p1.y;
  const tx = target.x - p1.x, ty = target.y - p1.y;
  if (Math.hypot(dx, dy) < 1e-6 || Math.hypot(tx, ty) < 1e-6) return null;
  if (dx * tx + dy * ty < 0) { dx = -dx; dy = -dy; } // 타깃 쪽을 향하게
  const cross = tx * dy - ty * dx;
  const dot = tx * dx + ty * dy;
  const deg = Math.atan2(cross, dot) * 180 / Math.PI; // 음수 = 타깃 왼쪽
  const abs = Math.abs(deg);
  let verdict;
  if (abs <= PARALLEL_DEG) verdict = 'parallel';
  else {
    const left = deg < 0;
    const open = hand === 'L' ? !left : left;
    verdict = open ? 'open' : 'closed';
  }
  return { verdict, deg: Math.round(abs), side: deg < 0 ? 'left' : 'right' };
}

export function verdictText(label, j) {
  if (!j) return '';
  if (j.verdict === 'parallel') return `${label} 평행`;
  return `${label} ${j.verdict === 'open' ? '열림' : '닫힘'} ${j.deg}°`;
}

export function createDrawLayer(container, video, { hand = 'R', shapes = [], onChange } = {}) {
  injectStyle();
  container.classList.add('dr-host');
  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';

  let mode = 'none';
  let list = clone(shapes || []);
  const history = [];
  let pending = null;       // 그리는 중인 도형
  let drag = null;          // { shape, idx, key }

  const svg = document.createElementNS(NS, 'svg');
  svg.classList.add('dr-svg', 'dr-pass');
  container.appendChild(svg);

  const guide = document.createElement('div');
  guide.className = 'dr-guide';
  container.appendChild(guide);

  const loupe = document.createElement('div');
  loupe.className = 'dr-loupe';
  const lc = document.createElement('canvas');
  lc.width = 220; lc.height = 220;
  loupe.appendChild(lc);
  container.appendChild(loupe);

  const bar = document.createElement('div');
  bar.className = 'dr-bar';
  bar.innerHTML = `
    <button type="button" data-m="line">선</button>
    <button type="button" data-m="angle">각도</button>
    <button type="button" data-m="align">정렬 확인</button>
    <span class="dr-sp"></span>
    <button type="button" data-a="undo" aria-label="되돌리기">↶</button>
    <button type="button" data-a="clear">모두 지우기</button>`;
  container.insertAdjacentElement('afterend', bar);

  // ── 좌표 변환 ──
  let rect = { ox: 0, oy: 0, s: 1, w: 1, h: 1 };
  function measure() {
    const vw = video.videoWidth || 0, vh = video.videoHeight || 0;
    const cb = container.getBoundingClientRect();
    const vb = video.getBoundingClientRect();
    if (!vw || !vh || !vb.width) { rect = { ox: 0, oy: 0, s: 1, w: vw || 1, h: vh || 1 }; return; }
    const fit = getComputedStyle(video).objectFit || 'contain';
    let s, ox, oy;
    if (fit === 'fill') {
      s = vb.width / vw; ox = vb.left - cb.left; oy = vb.top - cb.top;
      rect = { ox, oy, s, sy: vb.height / vh, w: vw, h: vh };
      return;
    }
    s = fit === 'cover' ? Math.max(vb.width / vw, vb.height / vh) : Math.min(vb.width / vw, vb.height / vh);
    ox = vb.left - cb.left + (vb.width - vw * s) / 2;
    oy = vb.top - cb.top + (vb.height - vh * s) / 2;
    rect = { ox, oy, s, sy: s, w: vw, h: vh };
  }
  const toScr = p => ({ x: rect.ox + p.x * rect.s, y: rect.oy + p.y * (rect.sy || rect.s) });
  const toVid = (cx, cy) => {
    const cb = container.getBoundingClientRect();
    return { x: (cx - cb.left - rect.ox) / rect.s, y: (cy - cb.top - rect.oy) / (rect.sy || rect.s) };
  };

  // ── 그리기 ──
  function el(tag, attrs, parent = svg) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    parent.appendChild(e);
    return e;
  }
  function seg(a, b, color, w = 3, dash) {
    const A = toScr(a), B = toScr(b);
    el('line', { x1: A.x, y1: A.y, x2: B.x, y2: B.y, stroke: 'rgba(0,0,0,.55)', 'stroke-width': w + 2, 'stroke-linecap': 'round', ...(dash ? { 'stroke-dasharray': dash } : {}) });
    el('line', { x1: A.x, y1: A.y, x2: B.x, y2: B.y, stroke: color, 'stroke-width': w, 'stroke-linecap': 'round', ...(dash ? { 'stroke-dasharray': dash } : {}) });
  }
  function dot(p, color, r = 7) {
    const P = toScr(p);
    el('circle', { cx: P.x, cy: P.y, r: r + 2, fill: 'rgba(0,0,0,.5)' });
    el('circle', { cx: P.x, cy: P.y, r, fill: color, stroke: '#fff', 'stroke-width': 1.5 });
  }
  function label(p, text, color = '#fff') {
    const P = toScr(p);
    const t = el('text', { x: P.x + 10, y: P.y - 10, fill: color, 'font-size': 15, 'font-weight': 700,
      'paint-order': 'stroke', stroke: 'rgba(0,0,0,.75)', 'stroke-width': 4 });
    t.textContent = text;
  }
  // 화면 끝까지 연장한 점 (영상 좌표)
  function extendTo(a, b, factor = 4000) {
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
    return { x: a.x + dx / L * factor, y: a.y + dy / L * factor };
  }
  function angleDeg(a, b, c) {
    const v1 = Math.atan2(a.y - b.y, a.x - b.x), v2 = Math.atan2(c.y - b.y, c.x - b.x);
    let d = Math.abs(v1 - v2) * 180 / Math.PI;
    if (d > 180) d = 360 - d;
    return d;
  }

  function render() {
    measure();
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    // 영상 영역 밖으로 그리지 않도록 자르기
    const defs = el('defs', {});
    const cp = el('clipPath', { id: 'dr-clip-' + uid }, defs);
    const tl = toScr({ x: 0, y: 0 });
    el('rect', { x: tl.x, y: tl.y, width: rect.w * rect.s, height: rect.h * (rect.sy || rect.s) }, cp);
    const g = el('g', { 'clip-path': `url(#dr-clip-${uid})` });
    const prevSvg = svgTarget; svgTarget = g;
    const all = pending ? [...list, pending] : list;
    for (const sh of all) drawShape(sh);
    svgTarget = prevSvg;
    renderGuide();
  }
  let svgTarget = null;
  const uid = Math.random().toString(36).slice(2, 8);
  // el()이 그룹 안에 그리도록
  const _el = el;
  el = function (tag, attrs, parent) { return _el(tag, attrs, parent || svgTarget || svg); };

  function drawShape(sh) {
    if (sh.type === 'line') {
      if (sh.p.length === 2) { seg(sh.p[0], sh.p[1], '#ffd34d'); }
      sh.p.forEach(p => dot(p, '#ffd34d', 6));
      if (sh.p.length === 2) {
        const a = Math.atan2(-(sh.p[1].y - sh.p[0].y), sh.p[1].x - sh.p[0].x) * 180 / Math.PI;
        let d = Math.abs(a); if (d > 90) d = 180 - d;
        label(sh.p[1], `${Math.round(d)}°`, '#ffd34d');
      }
    } else if (sh.type === 'angle') {
      const p = sh.p;
      if (p.length >= 2) seg(p[0], p[1], '#5fd3ff');
      if (p.length === 3) seg(p[1], p[2], '#5fd3ff');
      p.forEach(q => dot(q, '#5fd3ff', 6));
      if (p.length === 3) label(p[1], `${Math.round(angleDeg(p[0], p[1], p[2]))}°`, '#5fd3ff');
    } else if (sh.type === 'align') {
      const { ball, target } = sh;
      if (ball && target) {
        seg(ball, extendTo(ball, target), 'rgba(255,255,255,.95)', 2.5, '10 8');
      }
      if (ball) { dot(ball, '#ffffff', 7); label(ball, '공'); }
      if (target) { dot(target, '#ff5c5c', 8); label(target, '타깃', '#ff8a8a'); }
      for (const k of BODY_KEYS) {
        const ln = sh.lines && sh.lines[k];
        if (!ln) continue;
        if (ln.length === 2 && target) {
          const j = judgeBodyLine(ln[0], ln[1], target, sh.hand || hand);
          const col = !j ? '#fff' : j.verdict === 'parallel' ? '#6fbf93' : j.verdict === 'open' ? '#f2b84b' : '#5fa8ff';
          // 타깃 쪽으로 연장
          let a = ln[0], b = ln[1];
          if ((b.x - a.x) * (target.x - a.x) + (b.y - a.y) * (target.y - a.y) < 0) { const t = a; a = b; b = t; }
          seg(a, extendTo(a, b), col, 2, '4 6');
          seg(a, b, col, 4);
          label(b, verdictText(BODY_LABEL[k], j), col);
        }
        ln.forEach(p => dot(p, '#e9efe9', 6));
      }
    }
  }

  function alignResultText(sh) {
    if (!sh || !sh.target) return '';
    const parts = [];
    for (const k of BODY_KEYS) {
      const ln = sh.lines && sh.lines[k];
      if (ln && ln.length === 2) {
        const j = judgeBodyLine(ln[0], ln[1], sh.target, sh.hand || hand);
        if (j) parts.push(`<span class="${j.verdict === 'parallel' ? 'ok' : j.verdict}">${verdictText(BODY_LABEL[k], j)}</span>`);
      }
    }
    return parts.join(' · ');
  }

  function currentAlign() {
    if (pending && pending.type === 'align') return pending;
    for (let i = list.length - 1; i >= 0; i--) if (list[i].type === 'align') return list[i];
    return null;
  }

  function renderGuide() {
    guide.innerHTML = '';
    if (mode === 'line') chip(pending ? '끝점을 눌러 주세요' : '선의 시작점을 눌러 주세요 · 점을 끌면 고칠 수 있어요');
    else if (mode === 'angle') chip(['각도의 첫 점을 눌러 주세요', '꼭짓점(각도 가운데)을 눌러 주세요', '마지막 점을 눌러 주세요'][pending ? pending.p.length : 0]);
    else if (mode === 'align') {
      const st = pending && pending.type === 'align' ? ALIGN_STEPS[pending.step] : null;
      if (st) {
        const c = chip(`<b>${pending.step + 1}/5</b> ${st.text}`);
        if (pending.step >= 2) {
          const b = document.createElement('button');
          b.className = 'dr-skip'; b.type = 'button'; b.textContent = '건너뛰기';
          b.onclick = e => { e.stopPropagation(); skipStep(); };
          c.appendChild(b);
        }
      } else if (!pending) {
        chip(currentAlign() ? '다시 확인하려면 「정렬 확인」을 한 번 더 눌러 주세요 · 점을 끌면 고칠 수 있어요' : '「정렬 확인」을 눌러 시작해 주세요');
      }
    }
    const a = currentAlign();
    const res = a ? alignResultText(a) : '';
    if (res) { const c = chip(res); c.classList.add('dr-res'); }
    else if (mode === 'align' && a && a.target && !a.lines.feet && !a.lines.hip && !a.lines.shoulder && pending) {
      // 아직 몸 선 없음
    }
  }
  function chip(html) {
    const c = document.createElement('div');
    c.className = 'dr-chip';
    c.innerHTML = html;
    guide.appendChild(c);
    return c;
  }

  // ── 상태 변경 ──
  function commit(fn) {
    history.push(clone(list));
    if (history.length > 50) history.shift();
    fn();
    changed();
  }
  function changed() { render(); if (onChange) onChange(clone(list)); }

  function startAlign() {
    // 정렬 확인은 하나만: 이전 정렬 결과는 지우고 새로 시작
    pending = { type: 'align', hand, ball: null, target: null, lines: { feet: null, hip: null, shoulder: null }, step: 0 };
  }
  function finishAlign() {
    if (!pending) return;
    const sh = pending; pending = null;
    delete sh.step;
    commit(() => { list = list.filter(s => s.type !== 'align'); list.push(sh); });
  }
  function skipStep() {
    if (!pending || pending.type !== 'align') return;
    const st = ALIGN_STEPS[pending.step];
    if (st && st.n) pending.lines[st.key] = null;
    pending.step++;
    if (pending.step >= ALIGN_STEPS.length) finishAlign(); else render();
  }

  function addPoint(p) {
    if (mode === 'line') {
      if (!pending) { pending = { type: 'line', p: [p] }; render(); }
      else { pending.p.push(p); const sh = pending; pending = null; commit(() => list.push(sh)); }
    } else if (mode === 'angle') {
      if (!pending) pending = { type: 'angle', p: [] };
      pending.p.push(p);
      if (pending.p.length === 3) { const sh = pending; pending = null; commit(() => list.push(sh)); }
      else render();
    } else if (mode === 'align') {
      if (!pending) startAlign();
      const st = ALIGN_STEPS[pending.step];
      if (st.key === 'ball') { pending.ball = p; pending.step++; }
      else if (st.key === 'target') { pending.target = p; pending.step++; }
      else {
        const cur = pending.lines[st.key] || [];
        cur.push(p);
        pending.lines[st.key] = cur;
        if (cur.length === 2) pending.step++;
      }
      if (pending.step >= ALIGN_STEPS.length) finishAlign(); else render();
    }
  }

  // ── 포인터 ──
  function hitHandle(cx, cy) {
    const cb = container.getBoundingClientRect();
    const x = cx - cb.left, y = cy - cb.top;
    let best = null, bd = 24; // 터치 반경
    list.forEach((sh, si) => {
      const pts = [];
      if (sh.type === 'line' || sh.type === 'angle') sh.p.forEach((p, i) => pts.push({ p, set: q => { sh.p[i] = q; } }));
      else if (sh.type === 'align') {
        if (sh.ball) pts.push({ p: sh.ball, set: q => { sh.ball = q; } });
        if (sh.target) pts.push({ p: sh.target, set: q => { sh.target = q; } });
        for (const k of BODY_KEYS) (sh.lines[k] || []).forEach((p, i) => pts.push({ p, set: q => { sh.lines[k][i] = q; } }));
      }
      for (const h of pts) {
        const S = toScr(h.p); const d = Math.hypot(S.x - x, S.y - y);
        if (d < bd) { bd = d; best = { si, set: h.set }; }
      }
    });
    return best;
  }

  function showLoupe(cx, cy) {
    if (!video.videoWidth) return;
    const cb = container.getBoundingClientRect();
    const v = toVid(cx, cy);
    const ctx = lc.getContext('2d');
    const z = 2.5, size = 110;
    const srcW = size / rect.s / z * 2, srcH = srcW;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, lc.width, lc.height);
    try { ctx.drawImage(video, v.x - srcW / 2, v.y - srcH / 2, srcW, srcH, 0, 0, lc.width, lc.height); } catch (e) { /* 그리기 실패 무시 */ }
    let lx = cx - cb.left - size / 2, ly = cy - cb.top - size - 40;
    if (ly < 0) ly = cy - cb.top + 40;
    lx = Math.max(0, Math.min(cb.width - size, lx));
    loupe.style.left = lx + 'px'; loupe.style.top = ly + 'px';
    loupe.style.display = 'block';
  }
  function hideLoupe() { loupe.style.display = 'none'; }

  let down = null;
  svg.addEventListener('pointerdown', e => {
    if (mode === 'none') return;
    e.preventDefault();
    svg.setPointerCapture(e.pointerId);
    measure();
    const h = hitHandle(e.clientX, e.clientY);
    if (h && !pending) {
      history.push(clone(list));
      drag = h;
    }
    down = { x: e.clientX, y: e.clientY };
    showLoupe(e.clientX, e.clientY);
  });
  svg.addEventListener('pointermove', e => {
    if (!down) return;
    showLoupe(e.clientX, e.clientY);
    if (drag) { drag.set(toVid(e.clientX, e.clientY)); render(); }
  });
  function up(e) {
    if (!down) return;
    hideLoupe();
    if (drag) { drag = null; changed(); }
    else {
      const p = toVid(e.clientX, e.clientY);
      if (p.x >= -5 && p.y >= -5 && p.x <= rect.w + 5 && p.y <= rect.h + 5) addPoint(p);
    }
    down = null;
  }
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', () => { down = null; drag = null; hideLoupe(); });

  // ── 도구줄 ──
  bar.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.m) {
      const m = b.dataset.m;
      if (m === 'align') { setMode('align'); startAlign(); render(); }
      else setMode(mode === m ? 'none' : m);
    } else if (b.dataset.a === 'undo') {
      if (pending) { pending = null; render(); }
      else if (history.length) { list = history.pop(); render(); if (onChange) onChange(clone(list)); }
    } else if (b.dataset.a === 'clear') {
      pending = null;
      if (list.length) commit(() => { list = []; }); else render();
    }
  });

  function setMode(m) {
    mode = m;
    if (m !== 'align' || (pending && pending.type !== 'align')) pending = null;
    svg.classList.toggle('dr-pass', m === 'none');
    bar.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === m));
    render();
  }

  const ro = new ResizeObserver(() => render());
  ro.observe(container); ro.observe(video);
  const onMeta = () => render();
  video.addEventListener('loadedmetadata', onMeta);
  window.addEventListener('resize', onMeta);
  render();

  return {
    setMode,
    clear() { pending = null; if (list.length) commit(() => { list = []; }); },
    getShapes() { return clone(list); },
    setShapes(s) { list = clone(s || []); pending = null; render(); },
    alignSummary() { const a = list.find(s => s.type === 'align'); return a ? alignResultText(a).replace(/<[^>]+>/g, '') : ''; },
    toolbar: bar,
    destroy() {
      ro.disconnect();
      video.removeEventListener('loadedmetadata', onMeta);
      window.removeEventListener('resize', onMeta);
      svg.remove(); guide.remove(); loupe.remove(); bar.remove();
    },
  };
}
