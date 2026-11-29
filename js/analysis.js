// 러프 클리너 — 스윙 영상 분석 (움직임 곡선 + 타구음 → 어드레스·탑·임팩트·피니시)
// 외부 라이브러리 없음. 갤럭시 크롬 / 아이폰 사파리 대상.

const SMALL_W = 112;          // 움직임 계산용 작은 화면 가로 픽셀
const PRESENT_HZ = 40;        // 장면을 건너뛰지 않도록 재생 속도를 정할 때 쓰는 기준(초당 보여 줄 장면 수, 여유 있게)

// ───────── 공용 도구 ─────────
function toURL(src) {
  if (typeof src === 'string') return { url: src, revoke: () => {} };
  const url = URL.createObjectURL(src);
  return { url, revoke: () => URL.revokeObjectURL(url) };
}
async function toArrayBuffer(src) {
  if (src instanceof Blob) return await src.arrayBuffer();
  const r = await fetch(src); return await r.arrayBuffer();
}
function smooth(arr, n) {
  if (n <= 1) return arr.slice();
  const out = new Array(arr.length), h = Math.floor(n / 2);
  for (let i = 0; i < arr.length; i++) {
    let s = 0, c = 0;
    for (let k = i - h; k <= i + h; k++) if (k >= 0 && k < arr.length) { s += arr[k]; c++; }
    out[i] = s / c;
  }
  return out;
}
function percentile(arr, p) {
  if (!arr.length) return 0;
  const a = Array.from(arr).sort((x, y) => x - y);
  return a[Math.min(a.length - 1, Math.max(0, Math.floor(p * (a.length - 1))))];
}
function idxAt(ts, t) { // 첫 ts[i] >= t
  let lo = 0, hi = ts.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (ts[m] < t) lo = m + 1; else hi = m; }
  return Math.min(lo, ts.length - 1);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function makeHiddenVideo(url) {
  const v = document.createElement('video');
  v.muted = true; v.defaultMuted = true; v.playsInline = true;
  v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
  v.preload = 'auto'; v.crossOrigin = 'anonymous';
  v.style.cssText = 'position:fixed;left:-10px;top:-10px;width:2px;height:2px;opacity:0.01;pointer-events:none';
  v.src = url;
  document.body.appendChild(v);
  return v;
}
function waitEvent(el, name, ms = 15000) {
  return new Promise((res, rej) => {
    const t = setTimeout(() => { el.removeEventListener(name, on); rej(new Error('시간 초과: ' + name)); }, ms);
    const on = () => { clearTimeout(t); el.removeEventListener(name, on); res(); };
    el.addEventListener(name, on);
  });
}

// ───────── 움직임 곡선 ─────────
// 장면을 작은 흑백으로 모은 뒤
//  e = 바로 앞 장면과의 평균 차이(정지 판정용, 민감)
//  v = 움직이는 부분(배경 중앙값과 다른 픽셀)의 무게중심 이동 속도(구간 판정용)
//      → 가는 클럽이 한 장면에 제 굵기보다 많이 움직여도 값이 포화되지 않음
// 반환 { t:[], v:[], e:[], fpsGuess, duration }
async function motionCurve(src, { start = 0, end = null, mode = 'fine', onProgress } = {}) {
  const { url, revoke } = toURL(src);
  const video = makeHiddenVideo(url);
  try {
    if (video.readyState < 1) await waitEvent(video, 'loadedmetadata');
    const duration = video.duration;
    const t0 = Math.max(0, start || 0);
    const t1 = Math.min(duration, end == null ? duration : end);
    const vw = video.videoWidth || 640, vh = video.videoHeight || 360;
    const w = SMALL_W, h = Math.max(16, Math.round(SMALL_W * vh / vw));
    const P = w * h;
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const frames = [], times = [];
    const grab = (mt) => {
      ctx.drawImage(video, 0, 0, w, h);
      const d = ctx.getImageData(0, 0, w, h).data;
      const g = new Uint8Array(P);
      for (let i = 0, j = 0; j < P; i += 4, j++) g[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
      frames.push(g); times.push(mt);
    };

    const hasRVFC = 'requestVideoFrameCallback' in HTMLVideoElement.prototype;
    let fpsGuess = null;
    if (hasRVFC) {
      video.currentTime = t0; await waitEvent(video, 'seeked').catch(() => {});
      fpsGuess = await probeFps(video, t0, t1);
      let rate = mode === 'coarse' ? 4 : Math.min(1.5, PRESENT_HZ / fpsGuess);
      rate = Math.max(0.0625, Math.min(16, rate));
      video.currentTime = t0; await waitEvent(video, 'seeked').catch(() => {});
      const frameDur = 1 / fpsGuess;
      let lastMt = null;
      await new Promise((resolve) => {
        let done = false;
        const finish = () => { if (done) return; done = true; video.pause(); resolve(); };
        const onFrame = (now, meta) => {
          if (done) return;
          const mt = meta.mediaTime;
          if (mt >= t0 - frameDur * 0.5 && (lastMt === null || mt > lastMt + 1e-6)) { grab(mt); lastMt = mt; }
          if (onProgress) onProgress(Math.min(1, (mt - t0) / Math.max(0.001, t1 - t0)));
          if (mt >= t1 - frameDur * 0.6 || video.ended) finish();
          else video.requestVideoFrameCallback(onFrame);
        };
        video.requestVideoFrameCallback(onFrame);
        video.addEventListener('ended', finish, { once: true });
        video.playbackRate = rate;
        const p = video.play(); if (p && p.catch) p.catch(() => finish());
        setTimeout(finish, ((t1 - t0) / rate) * 3000 + 5000);
      });
    }
    if (!hasRVFC || frames.length < 8) {
      // 대안: 장면 단위 이동(seek) — 느리지만 확실
      frames.length = 0; times.length = 0;
      const step = mode === 'coarse' ? 1 / 15 : 1 / Math.min(120, Math.max(30, fpsGuess || 60));
      for (let t = t0; t <= t1; t += step) {
        video.currentTime = t;
        await waitEvent(video, 'seeked', 5000).catch(() => {});
        grab(video.currentTime);
        if (onProgress) onProgress((t - t0) / Math.max(0.001, t1 - t0));
      }
    }
    const cur = computeCurves(frames, times, w, h);
    // t[i]는 frames[i+1]의 시각
    const B = 8, gw = Math.floor(w / B), gh = Math.floor(h / B);
    const blockAvg = (f) => {
      const g = new Float32Array(gw * gh);
      for (let y = 0; y < gh * B; y++) for (let x = 0; x < gw * B; x++) g[((y / B) | 0) * gw + ((x / B) | 0)] += f[y * w + x];
      return g;
    };
    const simToFrame = (refI, a, b) => {
      const ref0 = frames[refI + 1]; if (!ref0) return null;
      const ref = blockAvg(ref0), out = [];
      for (let i = Math.max(0, a); i <= Math.min(cur.t.length - 1, b); i++) {
        const g = blockAvg(frames[i + 1]); let s = 0;
        for (let p = 0; p < g.length; p++) { const d = g[p] - ref[p]; s += d < 0 ? -d : d; }
        out.push({ i, d: s / g.length });
      }
      return out;
    };
    return { ...cur, fpsGuess, duration, simToFrame };
  } finally {
    video.pause(); video.removeAttribute('src'); try { video.load(); } catch (e) {}
    video.remove(); revoke();
  }
}

function computeCurves(frames, times, w, h) {
  const N = frames.length, P = w * h;
  if (N < 3) return { t: [], v: [], e: [] };
  // 배경 = 픽셀별 중앙값(최대 400장 고르게 뽑아 계산)
  const stepS = Math.max(1, Math.floor(N / 400));
  const sample = []; for (let i = 0; i < N; i += stepS) sample.push(frames[i]);
  const M = sample.length, bg = new Uint8Array(P), col = new Uint8Array(M);
  for (let p = 0; p < P; p++) {
    for (let k = 0; k < M; k++) col[k] = sample[k][p];
    col.sort(); bg[p] = col[M >> 1];
  }
  // 잡음 수준: 장면 간 차이의 중앙값으로 문턱 정함
  const t = [], v = [], e = [], mass = [];
  const minMass = Math.max(6, Math.round(P * 0.002));   // 너무 작은 움직임(잡음)은 무시
  let pcx = null, pcy = null, pm = 0, pt = null;
  const thr = 22;
  for (let i = 0; i < N; i++) {
    const f = frames[i];
    let m = 0, sx = 0, sy = 0;
    for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p++) {
      const d = f[p] - bg[p];
      if (d > thr || d < -thr) { m++; sx += x; sy += y; }
    }
    const cx = m ? sx / m : pcx, cy = m ? sy / m : pcy;
    if (i > 0) {
      const prev = frames[i - 1];
      let s = 0; for (let p = 0; p < P; p++) { const d = f[p] - prev[p]; s += d < 0 ? -d : d; }
      const dt = Math.max(1e-4, times[i] - pt);
      t.push(times[i]); e.push(s / P); mass.push(m);
      v.push(m >= minMass && pm >= minMass && cx != null && pcx != null ? Math.hypot(cx - pcx, cy - pcy) / dt : 0);
    }
    pcx = cx; pcy = cy; pm = m; pt = times[i];
  }
  // 무게중심 속도는 「움직임 크기(e)」로 한 번 더 가림: 장면 차이가 거의 없으면 0
  const eF = percentile(e, 0.3), eH = percentile(e, 0.99);
  for (let i = 0; i < v.length; i++) if (e[i] < eF + 0.03 * (eH - eF)) v[i] = 0;
  return { t, v, e, mass };
}

// 짧게 재생하며 mediaTime 간격으로 원본 초당 장면 수 추정
async function probeFps(video, t0, t1) {
  const mts = [];
  await new Promise((resolve) => {
    let done = false;
    const fin = () => { if (done) return; done = true; video.pause(); resolve(); };
    const onFrame = (now, meta) => {
      mts.push(meta.mediaTime);
      if (mts.length >= 24 || meta.mediaTime >= t1 - 0.05) fin(); else video.requestVideoFrameCallback(onFrame);
    };
    video.requestVideoFrameCallback(onFrame);
    video.playbackRate = 0.25;   // 천천히 → 장면 건너뜀 없이 간격 측정
    const p = video.play(); if (p && p.catch) p.catch(fin);
    setTimeout(fin, 4000);
  });
  video.playbackRate = 1;
  const d = [];
  for (let i = 1; i < mts.length; i++) { const x = mts[i] - mts[i - 1]; if (x > 1e-4) d.push(x); }
  if (!d.length) return 30;
  const dt = percentile(d, 0.25);
  const fps = 1 / dt;
  // 흔한 값으로 맞춤
  const common = [24, 25, 30, 48, 50, 60, 90, 100, 120, 180, 240, 480, 960];
  let best = common[0];
  for (const c of common) if (Math.abs(c - fps) < Math.abs(best - fps)) best = c;
  return Math.abs(best - fps) / fps < 0.12 ? best : Math.round(fps);
}

// ───────── 타구음 ─────────
async function decodeMono(src) {
  try {
    const buf = await toArrayBuffer(src);
    const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!AC) return null;
    const ctx = new AC(1, 44100, 44100);
    const audio = await new Promise((res, rej) => {
      try {
        const p = ctx.decodeAudioData(buf, res, rej);
        if (p && p.then) p.then(res, rej);
      } catch (e) { rej(e); }
    });
    const n = audio.length, sr = audio.sampleRate;
    const x = new Float32Array(n);
    for (let c = 0; c < audio.numberOfChannels; c++) {
      const d = audio.getChannelData(c);
      for (let i = 0; i < n; i++) x[i] += d[i] / audio.numberOfChannels;
    }
    return { x, sr };
  } catch (e) {
    return null; // 소리 없음 또는 해석 실패(아이폰 mov 등)
  }
}

// 고음역(약 2kHz 이상) 에너지의 급상승 지점
function audioOnsets(x, sr, { start = 0, end = null } = {}) {
  const i0 = Math.max(0, Math.floor(start * sr));
  const i1 = Math.min(x.length, end == null ? x.length : Math.floor(end * sr));
  // 2차 고역 통과(바이쿼드, 2kHz)
  const f0 = 2000, Q = 0.707, w0 = 2 * Math.PI * f0 / sr, al = Math.sin(w0) / (2 * Q), cs = Math.cos(w0);
  const b0 = (1 + cs) / 2, b1 = -(1 + cs), b2 = (1 + cs) / 2, a0 = 1 + al, a1 = -2 * cs, a2 = 1 - al;
  const win = Math.max(1, Math.round(sr * 0.004));   // 4ms 칸
  const nWin = Math.floor((i1 - i0) / win);
  const e = new Float32Array(nWin);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let k = 0; k < nWin; k++) {
    let s = 0;
    for (let i = i0 + k * win, end2 = i + win; i < end2; i++) {
      const xi = x[i];
      const y = (b0 * xi + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
      x2 = x1; x1 = xi; y2 = y1; y1 = y;
      s += y * y;
    }
    e[k] = s / win;
  }
  const floor = Math.max(1e-10, percentile(e, 0.5));
  const peakAll = Math.max(...e, floor);
  const cands = [];
  const back = Math.round(0.12 / 0.004); // 직전 120ms 배경
  for (let k = 2; k < nWin; k++) {
    let bg = 0, c = 0;
    for (let j = Math.max(0, k - back); j < k - 1; j++) { bg += e[j]; c++; }
    bg = Math.max(floor, c ? bg / c : floor);
    const ratio = e[k] / bg;
    if (ratio > 12 && e[k] > floor * 20 && e[k] >= e[k - 1]) {
      // 같은 소리 안의 연속 칸은 하나로
      const t = (i0 + k * win) / sr;
      const strength = Math.min(1, Math.log10(e[k] / floor) / Math.log10(Math.max(peakAll / floor, 10)));
      const last = cands[cands.length - 1];
      if (last && t - last.t < 0.25) { if (strength > last.strength) { last.strength = strength; } continue; }
      // 시작 지점을 소리 칸의 처음으로 당김
      let kk = k; while (kk > 0 && e[kk - 1] > bg * 4) kk--;
      cands.push({ t: (i0 + kk * win) / sr, strength });
    }
  }
  return cands;
}

export async function findAudioImpacts(src, opts = {}) {
  const a = await decodeMono(src);
  if (!a) return [];
  return audioOnsets(a.x, a.sr, opts);
}

// ───────── 구간 판정 ─────────
// 세 점 포물선의 꼭짓점 위치(-0.5~0.5, 가운데 점 기준)
function parabolaOffset(a, b, c) {
  const den = a - 2 * b + c;
  if (!isFinite(den) || Math.abs(den) < 1e-9) return 0;
  return Math.max(-0.5, Math.min(0.5, 0.5 * (a - c) / den));
}
// v: 움직이는 부분의 무게중심 속도(탑·임팩트용), e: 장면 차이(정지 판정용)
function detectPhases(t, v, e, audio, { speed = 1, simToFrame = null } = {}) {
  const notes = [];
  if (t.length < 10) return { marks: null, confidence: 0, notes: ['영상이 너무 짧아 분석하지 못했어요'] };
  const S = Math.max(1, speed);
  const dts = t.slice(1).map((x, i) => x - t[i]);
  const dtMed = percentile(dts, 0.5) || 1 / 30;
  const sw = Math.max(1, Math.round(0.025 * S / dtMed)) | 1;   // 약 25ms(실제) 평활
  const s = smooth(v, sw);
  const se = smooth(e, sw);
  const eFloor = percentile(se, 0.15), eHi = percentile(se, 0.98);
  const eRange = Math.max(1e-6, eHi - eFloor);
  const vFloor = percentile(s, 0.2);

  // 1) 다운스윙 최고점: 무게중심 속도 최고점(타구음이 있으면 가장 센 타구음 근처 우선)
  let pk = 0;
  for (let i = 1; i < s.length; i++) if (s[i] > s[pk]) pk = i;
  let impact = null, hitAudio = false;
  if (audio && audio.length) {
    // 움직임 최고점 0.25초(실제) 안의 타구음 중 가장 센 것
    let best = null;
    for (const c of audio) {
      if (Math.abs(c.t - t[pk]) <= 0.25 * S && (!best || c.strength > best.strength)) best = c;
    }
    if (best) { impact = best.t; hitAudio = true; }
  }
  if (!hitAudio) {
    // 원래 값 최고점 + 포물선 보간(장면 사이 시점)
    const l = Math.max(1, pk - sw), r = Math.min(v.length - 2, pk + sw);
    let m = l; for (let i = l; i <= r; i++) if (v[i] > v[m]) m = i;
    impact = t[m] + parabolaOffset(v[m - 1], v[m], v[m + 1]) * (t[m + 1] - t[m - 1]) / 2;
  }
  const ki = idxAt(t, impact);
  const range = Math.max(1e-6, s[pk] - vFloor);
  if (eRange < 0.3) return { marks: null, confidence: 0, notes: ['움직임이 거의 없어 스윙을 찾지 못했어요'] };

  // 2) 탑: 임팩트 전 [2.4S, 0.1S] 안에서 무게중심 속도 골짜기(방향이 바뀌는 순간)
  const a0 = idxAt(t, impact - 2.4 * S), a1 = idxAt(t, impact - 0.1 * S);
  // 골짜기 후보를 모두 모은 뒤, 충분히 뚜렷한 것 중 「가장 늦은」 것 = 다운스윙 직전
  const valleys = [];
  const sv = smooth(s, 3);
  for (let i = Math.max(a0, 1); i < a1; i++) {
    if (!(sv[i] <= sv[i - 1] && sv[i] <= sv[i + 1])) continue;
    let lm = 0; for (let j = idxAt(t, t[i] - 1.6 * S); j < i; j++) lm = Math.max(lm, sv[j]);
    let rm = 0; for (let j = i + 1; j <= ki; j++) rm = Math.max(rm, sv[j]);
    valleys.push({ i, prom: Math.min(lm, rm) - sv[i] });
  }
  let top = -1, bestProm = -1;
  const maxProm = valleys.reduce((m, x) => Math.max(m, x.prom), 0);
  // 진짜 탑은 방향이 바뀌므로 속도가 거의 0까지 내려감(깊은 골짜기). 다운스윙 중 잡음 골짜기는 높은 곳에 있음
  const deep = valleys.filter((x) => sv[x.i] <= vFloor + 0.25 * range);
  const pool = deep.length ? deep : valleys;
  const maxP = pool.reduce((m, x) => Math.max(m, x.prom), 0);
  for (const x of pool) if (x.prom >= 0.5 * maxP) { top = x.i; bestProm = x.prom; }
  if (top < 0) { top = a0; for (let i = a0; i < a1; i++) if (s[i] < s[top]) top = i; }
  // 탑 다듬기: 원래 값 최저점 근처의 평평한 바닥을 찾고
  //  - 장면이 성기면(초당 50장 미만) 바닥의 가운데
  //  - 촘촘하면 바닥 양쪽 몇 점에 직선을 맞춰 0이 되는 두 시각의 가운데(감속·가속 비대칭 보정)
  let tTop;
  {
    const fitZero = (idxs) => {
      const pts = idxs.filter((i) => i >= 0 && i < v.length && v[i] > 0);
      if (pts.length < 2) return null;
      let n = pts.length, sx = 0, sy = 0, sxx = 0, sxy = 0;
      for (const i of pts) { sx += t[i]; sy += v[i]; sxx += t[i] * t[i]; sxy += t[i] * v[i]; }
      const den = n * sxx - sx * sx; if (Math.abs(den) < 1e-12) return null;
      const bb = (n * sxy - sx * sy) / den, aa = (sy - bb * sx) / n;
      return Math.abs(bb) < 1e-9 ? null : -aa / bb;
    };
    const l = Math.max(1, top - sw), r = Math.min(v.length - 2, top + sw);
    let m = l; for (let i = l; i <= r; i++) if (v[i] < v[m]) m = i;
    const lvl = v[m] + 0.03 * range; let L = m, R = m;
    while (L > l && v[L - 1] <= lvl) L--;
    while (R < r && v[R + 1] <= lvl) R++;
    if (R > L && dtMed > 0.02 * S) { top = Math.round((L + R) / 2); tTop = (t[L] + t[R]) / 2; }
    else if (R > L) {
      let tb = fitZero([L - 4, L - 3, L - 2, L - 1]), td = fitZero([R + 1, R + 2, R + 3, R + 4]);
      const lo = t[Math.max(0, L - 1)], hi = t[Math.min(t.length - 1, R + 1)];
      if (tb == null || tb < lo - 0.05 * S || tb > hi) tb = t[L];
      if (td == null || td > hi + 0.05 * S || td < lo) td = t[R];
      if (td < tb) { const x = (tb + td) / 2; tb = td = x; }
      tTop = (tb + td) / 2; top = idxAt(t, tTop);
    } else { top = m; tTop = t[m] + parabolaOffset(v[m - 1], v[m], v[m + 1]) * (t[m + 1] - t[m - 1]) / 2; }
  }

  // 3) 어드레스: 탑 앞에서 장면 차이가 정지 수준으로 내려가는 마지막 곳
  let hm = top; for (let i = idxAt(t, tTop - 2.2 * S); i < top; i++) if (se[i] > se[hm]) hm = i;
  const noise = Math.max(1e-3, percentile(se, 0.4) - percentile(se, 0.05));
  const thrA = eFloor + Math.max(3 * noise, 0.03 * (se[hm] - eFloor));
  let ad = -1;
  for (let i = hm; i > 0; i--) if (e[i] <= thrA) { ad = i; break; }
  if (ad < 0) { ad = 0; notes.push('어드레스 정지 구간이 짧아 시작점이 부정확할 수 있어요'); }
  // e[i]는 t[i-1]→t[i] 사이 변화 → 움직임 시작은 정지 마지막 장면 시각
  const tAddress = t[ad];

  // 4) 피니시: 임팩트 뒤 장면 차이가 정지 수준으로 0.25초(실제) 이상
  const thrF = eFloor + Math.max(3 * noise, 0.05 * eRange);
  let tFinish = null;
  for (let i = ki; i < e.length; i++) {
    if (se[i] <= thrF) {
      let j = i; while (j < e.length && se[j] <= thrF * 1.5) j++;
      if (j >= e.length - 1 || t[j] - t[i] >= 0.25 * S) { tFinish = t[Math.max(0, i - 1)]; break; }
      i = j;
    }
  }

  if (!hitAudio && simToFrame && dtMed / S <= 0.021) {   // 장면이 촘촘할 때만(초당 50장 이상 실제 시간)
    // 다운스윙~최고점 뒤 0.15초 안에서 어드레스 장면과 차이가 가장 작은 곳
    const a = idxAt(t, tTop + 0.08 * S), b = idxAt(t, Math.max(impact, t[pk]) + 0.15 * S);
    const d = simToFrame(ad, a, b);   // [{i, d}]
    if (d && d.length >= 3) {
      let m = 0; for (let k = 1; k < d.length; k++) if (d[k].d < d[m].d) m = k;
      const med = percentile(d.map((x) => x.d), 0.5);
      if (!(d[m].d < med * 0.7) || t[d[m].i] < t[pk] - 0.2 * S) { /* 뚜렷한 골짜기 없음 → 최고점 방식 유지 */ }
      else if (m > 0 && m < d.length - 1) {
        const i = d[m].i;
        impact = t[i] + parabolaOffset(d[m - 1].d, d[m].d, d[m + 1].d) * (t[d[m + 1].i] - t[d[m - 1].i]) / 2;
      } else impact = t[d[m].i];
      if (d[m].d < med * 0.7) notes.push('클럽이 어드레스 자리로 돌아온 순간을 임팩트로 잡았어요');
    }
  }
  const back = (tTop - tAddress) / S, down = (impact - tTop) / S;
  let conf = hitAudio ? 0.9 : 0.7;
  if (!(back > 0.35 && back < 2.2)) { conf *= 0.5; notes.push('백스윙 길이가 일반적인 범위를 벗어나요 — 표시를 확인해 주세요'); }
  if (!(down > 0.1 && down < 0.7)) { conf *= 0.5; notes.push('다운스윙 길이가 일반적인 범위를 벗어나요 — 표시를 확인해 주세요'); }
  if (bestProm / range < 0.1) { conf *= 0.7; notes.push('탑이 뚜렷하지 않아 대략 잡았어요'); }
  if (!tFinish) notes.push('피니시 정지가 영상 안에 없어요');
  notes.unshift(hitAudio ? '타구음으로 임팩트를 찾았어요' : '소리가 없어 움직임으로 임팩트를 추정했어요');
  return {
    marks: { address: tAddress, top: tTop, impact, finish: tFinish },
    confidence: Math.round(conf * 100) / 100, notes, hitAudio,
  };
}

// ───────── 공개 함수 ─────────
export async function analyzeVideo(src, { speed = 1, onProgress, start = null, end = null } = {}) {
  const prog = (p) => { if (onProgress) try { onProgress(Math.max(0, Math.min(1, p))); } catch (e) {} };
  prog(0);
  const audioP = findAudioImpacts(src, { start: start || 0, end });
  const m = await motionCurve(src, { start: start || 0, end, onProgress: (p) => prog(p * 0.9) });
  const audioImpacts = await audioP.catch(() => []);
  prog(0.95);
  // 타구음이 여러 개면(긴 영상) 가장 큰 움직임 근처를 고름
  const res = detectPhases(m.t, m.v, m.e, audioImpacts, { speed, simToFrame: m.simToFrame });
  const durations = res.marks ? tempoFromMarks(res.marks, speed) : null;
  prog(1);
  return {
    marks: res.marks || { address: null, top: null, impact: null, finish: null },
    confidence: res.confidence, fpsGuess: m.fpsGuess, durations,
    motion: { t: m.t, v: m.v, e: m.e }, audioImpacts, notes: res.notes,
  };
}

export function tempoFromMarks(marks, speed = 1) {
  if (!marks || marks.address == null || marks.top == null || marks.impact == null) return null;
  const s = speed || 1;
  const back = (marks.top - marks.address) / s, down = (marks.impact - marks.top) / s;
  if (!(back > 0) || !(down > 0)) return null;
  return { back, down, ratio: back / down };
}

export async function findSwings(src, { onProgress, speed = 1 } = {}) {
  const S = Math.max(1, speed);
  const audioP = findAudioImpacts(src);
  const m = await motionCurve(src, { mode: 'coarse', onProgress });
  const audio = await audioP.catch(() => []);
  const t = m.t;
  if (t.length < 10) return [];
  const dtMed = percentile(t.slice(1).map((x, i) => x - t[i]), 0.5) || 1 / 15;
  const n = Math.max(1, Math.round(0.06 * S / dtMed)) | 1;
  const s = smooth(m.v, n), se = smooth(m.e, n);
  const floor = percentile(s, 0.3), hi = percentile(s, 0.995);
  const eFloor = percentile(se, 0.3), eHi = percentile(se, 0.995);
  const thrHigh = floor + 0.45 * (hi - floor), thrCalm = eFloor + 0.08 * (eHi - eFloor);
  const peaks = [];
  for (let i = 1; i < s.length - 1; i++) {
    if (s[i] >= thrHigh && s[i] >= s[i - 1] && s[i] >= s[i + 1]) {
      const last = peaks[peaks.length - 1];
      if (last !== undefined && t[i] - t[last] < 2.5 * S) { if (s[i] > s[last]) peaks[peaks.length - 1] = i; }
      else peaks.push(i);
    }
  }
  const maxPk = Math.max(0, ...peaks.map((i) => s[i]));
  const out = [];
  for (const p of peaks) {
    const near = audio.some((c) => Math.abs(c.t - t[p]) < 0.35 * S);
    // 타구음이 없는 움직임은 아주 강할 때만 스윙으로 봄(영상에 타구음이 하나라도 있으면 더 엄격)
    if (!near && s[p] < (audio.length ? 0.85 : 0.6) * maxPk) continue;
    let impact = t[p], best = null;
    for (const c of audio) { const d = Math.abs(c.t - t[p]); if (d < 0.35 * S && (!best || d < Math.abs(best.t - t[p]))) best = c; }
    if (best) impact = best.t;
    let a = p; while (a > 0 && !(se[a] <= thrCalm && t[p] - t[a] > 0.9 * S)) a--;
    let b = p; while (b < se.length - 1 && !(se[b] <= thrCalm && t[b] - t[p] > 0.3 * S)) b++;
    out.push({ start: Math.max(0, t[a] - 0.6 * S), end: Math.min(m.duration, t[b] + 0.6 * S), impact });
  }
  return out;
}

// 배속 추정: fpsGuess = 파일의 초당 장면 수(재생 기준)
// - 100 이상: 고속 촬영 원본이 실제 시간 그대로 저장된 파일(예: 아이폰 240프레임 원본) → 시간 계산은 1배
// - 24~60: 일반 영상이거나, 슬로모션이 30프레임으로 늘려 저장된 파일(갤럭시·공유된 아이폰 슬로모션) — 장면 수만으로는 구분 불가
//   → 확신 없음(null). 단, 아주 짧은 영상에 30프레임이면 일반일 가능성이 높지만 단정하지 않음.
export function guessSpeed(fpsGuess, durationSec) {
  if (!fpsGuess) return null;
  if (fpsGuess >= 100) return 1;
  return null;
}
