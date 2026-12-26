// ============================================================================
// dice3d.js — a real 3D d20 on a canvas (v20)
// Icosahedron with 20 numbered faces (opposite faces sum to 21), lit per face,
// tumbles, bounces and settles with the rolled number facing the player.
// No libraries; works offline and from file://.
// ============================================================================
(function () {
  'use strict';
  const PHI = (1 + Math.sqrt(5)) / 2;
  const V = [[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI], [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]].map(nrm);
  function nrm(v) { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // faces: triples of mutually adjacent vertices, wound outward
  const F = [];
  const edge = Math.hypot(...sub(V[0], V[1])) * 1.01;
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) {
    if (Math.hypot(...sub(V[i], V[j])) < edge && Math.hypot(...sub(V[j], V[k])) < edge && Math.hypot(...sub(V[i], V[k])) < edge) {
      let f = [i, j, k]; const c = nrm([(V[i][0] + V[j][0] + V[k][0]), (V[i][1] + V[j][1] + V[k][1]), (V[i][2] + V[j][2] + V[k][2])]);
      if (dot(cross(sub(V[j], V[i]), sub(V[k], V[i])), c) < 0) f = [i, k, j];
      F.push({ v: f, n: c });
    }
  }
  // numbers: opposite faces sum to 21
  const num = new Array(20).fill(0); let next = 1;
  F.forEach((f, i) => { if (num[i]) return; const o = F.findIndex((g) => dot(g.n, f.n) < -0.99); num[i] = next; num[o] = 21 - next; next++; });
  F.forEach((f, i) => { f.num = num[i]; f.up = nrm(sub(V[f.v[0]], f.n.map((x) => x * dot(V[f.v[0]], f.n)))); });

  // ---- quaternions -----------------------------------------------------------
  const qMul = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
  const qAxis = (ax, ang) => { const s = Math.sin(ang / 2); return [Math.cos(ang / 2), ax[0] * s, ax[1] * s, ax[2] * s]; };
  const qNorm = (q) => { const l = Math.hypot(...q); return q.map((x) => x / l); };
  function qRot(q, v) { const [w, x, y, z] = q; const ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2]; return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x]; }
  function qSlerp(a, b, t) { let d = dot4(a, b); if (d < 0) { b = b.map((x) => -x); d = -d; } if (d > 0.9995) return qNorm(a.map((x, i) => x + (b[i] - x) * t)); const th = Math.acos(d), s = Math.sin(th); return a.map((x, i) => (x * Math.sin((1 - t) * th) + b[i] * Math.sin(t * th)) / s); }
  const dot4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  function qFromMat(m) { // m rows
    const tr = m[0][0] + m[1][1] + m[2][2]; let q;
    if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [0.25 * s, (m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s]; }
    else if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) { const s = Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]) * 2; q = [(m[2][1] - m[1][2]) / s, 0.25 * s, (m[0][1] + m[1][0]) / s, (m[0][2] + m[2][0]) / s]; }
    else if (m[1][1] > m[2][2]) { const s = Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]) * 2; q = [(m[0][2] - m[2][0]) / s, (m[0][1] + m[1][0]) / s, 0.25 * s, (m[1][2] + m[2][1]) / s]; }
    else { const s = Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]) * 2; q = [(m[1][0] - m[0][1]) / s, (m[0][2] + m[2][0]) / s, (m[1][2] + m[2][1]) / s, 0.25 * s]; }
    return qNorm(q);
  }
  // rotation that brings face f to the front (normal -> +z) with its number upright (up -> -y on screen)
  function target(f) {
    const n = f.n, u = f.up, r = cross(u, n);           // face basis: right, up, normal
    // proper rotation: n -> +Z, u -> -Y, so r = u x n -> -X
    const T = [[-1, 0, 0], [0, -1, 0], [0, 0, 1]], B = [r, u, n];
    const m = [0, 1, 2].map((i) => [0, 1, 2].map((j) => T[i][0] * B[0][j] + T[i][1] * B[1][j] + T[i][2] * B[2][j]));
    return qFromMat(m);
  }

  // ---- drawing ----------------------------------------------------------------
  const LIGHT = nrm([-0.45, -0.7, 0.75]);
  function draw(g, S, q, state) {
    const { size, dy, glow, result } = state; g.clearRect(0, 0, S, S);
    const cx = S / 2, cy = S / 2 + dy, R = size;
    // shadow on the "table"
    const sh = Math.max(0.25, 1 - Math.abs(dy) / (S * 0.5));
    g.fillStyle = `rgba(0,0,0,${0.45 * sh})`; g.beginPath(); g.ellipse(S / 2, S * 0.86, R * 0.8 * sh, R * 0.16 * sh, 0, 0, 6.283); g.fill();
    if (glow > 0) { const gr = g.createRadialGradient(cx, cy, R * 0.3, cx, cy, R * 1.6); const c = result === 'fumble' ? '220,60,40' : result === 'crit' ? '255,210,110' : result === 'success' ? '140,220,170' : '200,120,100'; gr.addColorStop(0, `rgba(${c},${0.45 * glow})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(0, 0, S, S); }
    const P = V.map((v) => { const p = qRot(q, v); const k = 1 / (1 - p[2] * 0.18); return [cx + p[0] * R * k, cy + p[1] * R * k, p[2]]; });
    const vis = F.map((f) => ({ f, n: qRot(q, f.n) })).filter((o) => o.n[2] > 0.02).sort((a, b) => a.n[2] - b.n[2]);
    vis.forEach(({ f, n }) => {
      const a = P[f.v[0]], b = P[f.v[1]], c = P[f.v[2]];
      const lam = Math.max(0, dot(n, LIGHT)), h = nrm([LIGHT[0], LIGHT[1], LIGHT[2] + 1]), spec = Math.pow(Math.max(0, dot(n, h)), 28);
      const k = 0.38 + 0.62 * lam;
      const base = [226, 212, 182];                       // aged bone
      const col = base.map((x) => Math.min(255, x * k + spec * 120));
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.closePath();
      g.fillStyle = `rgb(${col[0] | 0},${col[1] | 0},${col[2] | 0})`; g.fill();
      g.strokeStyle = `rgba(60,40,22,${0.35 + 0.3 * (1 - lam)})`; g.lineWidth = Math.max(1, R * 0.018); g.lineJoin = 'round'; g.stroke();
      // number, drawn in the face's own plane
      if (n[2] > 0.18) {
        const m = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
        const up = qRot(q, f.up), rt = cross(qRot(q, f.n), up);
        const s = R * 0.0115; g.save();
        g.setTransform(rt[0] * s * DPR, rt[1] * s * DPR, -up[0] * s * DPR, -up[1] * s * DPR, m[0] * DPR, m[1] * DPR);
        g.font = '700 30px Cinzel, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        const front = n[2] > 0.97 && state.settled;
        g.fillStyle = front ? (result === 'fumble' ? '#8a1610' : result === 'crit' ? '#7a4a06' : '#3a2412') : `rgba(48,30,16,${0.45 + 0.5 * n[2]})`;
        g.fillText(String(f.num), 0, 1); if (f.num === 6 || f.num === 9) { g.fillRect(-8, 15, 16, 2.4); }
        g.restore(); g.setTransform(DPR, 0, 0, DPR, 0, 0);
      }
    });
  }
  let DPR = 1;
  function roll(canvas, nat, opts) {
    opts = opts || {};
    return new Promise((done) => {
      DPR = Math.min(2, window.devicePixelRatio || 1);
      const S = canvas.clientWidth || 180; canvas.width = S * DPR; canvas.height = S * DPR; const g = canvas.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0);
      const face = F.find((f) => f.num === nat) || F[0], qT = target(face);
      let q = qNorm([Math.random() - .5, Math.random() - .5, Math.random() - .5, Math.random() - .5]);
      const axis = nrm([Math.random() - .5, Math.random() - .5, Math.random() - .5]);
      const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      const sp = opts.speed || 1, T1 = reduce ? 0.05 : 0.95 * sp, T2 = reduce ? 0.15 : 0.55 * sp; let w = 15 + Math.random() * 6, t0 = null, last = 0, qs = null;
      const st = { size: S * 0.34, dy: 0, glow: 0, result: '', settled: false };
      function frame(ts) {
        try { frameInner(ts); } catch (e) { done(); }
      }
      function frameInner(ts) {
        if (t0 === null) { t0 = ts; last = ts; } const t = (ts - t0) / 1000, dt = Math.min(0.05, (ts - last) / 1000); last = ts;
        if (opts.skip && opts.skip()) { q = qT; st.dy = 0; st.settled = true; st.result = opts.result ? opts.result() : ''; st.glow = 1; draw(g, S, q, st); return done(); }
        if (t < T1) {                                  // tumbling, falling and bouncing
          w *= Math.pow(0.18, dt); q = qNorm(qMul(qAxis(axis, w * dt), q));
          const p = t / T1; st.dy = -S * 0.32 * Math.abs(Math.cos(p * Math.PI * 2.2)) * Math.pow(1 - p, 1.6);
        } else if (t < T1 + T2) {                      // settling onto the rolled face
          if (!qs) qs = q; const p = (t - T1) / T2, e = 1 - Math.pow(1 - p, 3);
          q = qSlerp(qs, qT, e); st.dy = -S * 0.02 * Math.sin(p * Math.PI) * (1 - p);
        } else {
          q = qT; st.dy = 0; st.settled = true; st.result = opts.result ? opts.result() : ''; st.glow = 1; draw(g, S, q, st); return done();
        }
        draw(g, S, q, st); requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
      // after settling, let the glow breathe once
      canvas._glow = (res) => { st.result = res; let k = 0; const fade = () => { k += 0.05; st.glow = 1 + Math.sin(k * 3) * 0.25 * (1 - k); draw(g, S, q, st); if (k < 1) requestAnimationFrame(fade); }; fade(); };
    });
  }
  window.DalsDice = { roll, faces: F };
})();
