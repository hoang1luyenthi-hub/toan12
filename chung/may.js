"use strict";
const T = String.raw, $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const math = e => { if (window.renderMathInElement) renderMathInElement(e, { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }], throwOnError: false }); return e; };
const fmt = (x, d = 0) => { let s = (Math.abs(x) < 0.5 * 10 ** -d ? 0 : x).toFixed(d); if (d) s = s.replace(/\.?0+$/, ""); return s.replace(".", ",").replace("-", "−"); };
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const calm = matchMedia("(prefers-reduced-motion:reduce)");

/* ============ Bộ vẽ: một canvas, dùng cho cả hình 3D lẫn đồ thị ============ */
class Pen {
  constructor(cv, st) { this.cv = cv; this.st = st; this.x = cv.getContext("2d"); }
  begin(p) {
    const r = Math.min(devicePixelRatio || 1, 2.5), W = this.cv.clientWidth, H = this.st.h || 270;
    if (!W) return false;
    if (this.cv.width !== Math.round(W * r) || this.cv.height !== Math.round(H * r)) { this.cv.width = Math.round(W * r); this.cv.height = Math.round(H * r); }
    this.cv.style.height = H + "px"; this.W = W; this.H = H;
    this.x.setTransform(r, 0, 0, r, 0, 0); this.x.clearRect(0, 0, W, H); this.x.lineCap = this.x.lineJoin = "round";
    const cs = getComputedStyle(document.documentElement); this.C = {};
    for (const k of ["ink", "mut", "line", "stage", "k1", "k2", "k3", "good", "bad"]) this.C[k] = cs.getPropertyValue("--" + k).trim();
    if (this.st.d3) {
      const val = v => typeof v === "function" ? v(p) : v;
      this.cen = val(this.st.c) || [0, 0, 0]; this.s = Math.min(W * .46, H * .46) / val(this.st.r);
      this.cy = Math.cos(p.yaw); this.sy = Math.sin(p.yaw); this.cp = Math.cos(p.pitch); this.sp = Math.sin(p.pitch);
    }
    return true;
  }
  pr(v) {
    const a = v[0] - this.cen[0], b = v[1] - this.cen[1], c = v[2] - this.cen[2], X = a * this.cy - b * this.sy, D = a * this.sy + b * this.cy;
    return [this.W / 2 + X * this.s, this.H / 2 - (c * this.cp + D * this.sp) * this.s, D * this.cp - c * this.sp];
  }
  _s(o) { const x = this.x; x.globalAlpha = o.al ?? 1; x.strokeStyle = x.fillStyle = this.C[o.c || "ink"]; x.lineWidth = o.w || 1.6; x.setLineDash(o.dash ? [5, 5] : []); }
  _seg(a, b, o = {}) {
    if ((o.al ?? 1) < .02) return; const x = this.x; this._s(o);
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); let e = b;
    if (o.arrow && L > 4) { const t = Math.max(0, 1 - 8 / L); e = [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; }
    x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(e[0], e[1]); x.stroke();
    if (o.arrow && L > 4) { const k = Math.atan2(b[1] - a[1], b[0] - a[0]), n = Math.min(12, L); x.setLineDash([]); x.beginPath(); x.moveTo(b[0], b[1]); x.lineTo(b[0] - n * Math.cos(k - .38), b[1] - n * Math.sin(k - .38)); x.lineTo(b[0] - n * Math.cos(k + .38), b[1] - n * Math.sin(k + .38)); x.fill(); }
    x.globalAlpha = 1;
  }
  _dot(a, o = {}) { if ((o.al ?? 1) < .02) return; this._s(o); this.x.beginPath(); this.x.arc(a[0], a[1], o.r || 4, 0, 7); this.x.fill(); this.x.globalAlpha = 1; }
  _txt(px, py, s, o = {}) {
    if ((o.al ?? 1) < .02) return; const x = this.x; x.setLineDash([]); x.globalAlpha = o.al ?? 1;
    x.font = o.f === "ui" ? "600 13px 'Be Vietnam Pro',sans-serif" : "italic 600 16px 'STIX Two Text','Cambria','Times New Roman',serif";
    x.textAlign = o.align || "center"; x.textBaseline = "middle";
    const w = x.measureText(s).width, L = x.textAlign === "left" ? 0 : x.textAlign === "right" ? w : w / 2;
    px = clamp(px, L + 4, this.W - (w - L) - 4); py = clamp(py, 10, this.H - 10);
    x.lineWidth = 4; x.strokeStyle = this.C.stage; x.strokeText(s, px, py); x.fillStyle = this.C[o.c || "ink"]; x.fillText(s, px, py); x.globalAlpha = 1;
  }
  _poly(P, o = {}) { if ((o.al ?? .15) < .01) return; const x = this.x; this._s({ ...o, al: o.al ?? .15 }); x.beginPath(); P.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.closePath(); x.fill(); x.globalAlpha = 1; }
  /* --- 3D --- */
  L(a, b, o) { this._seg(this.pr(a), this.pr(b), o); }
  D(a, o) { this._dot(this.pr(a), o); }
  F(P, o) { this._poly(P.map(v => this.pr(v)), o); }
  Tx(v, s, o = {}) { const q = this.pr(v); let dx, dy; if (q[0] < -12 || q[0] > this.W + 12 || q[1] < -12 || q[1] > this.H + 12) return; if (o.o) [dx, dy] = o.o; else { const vx = q[0] - this.W / 2, vy = q[1] - this.H / 2, n = Math.hypot(vx, vy) || 1; dx = vx / n * 17; dy = vy / n * 15 || -15; } this._txt(q[0] + dx, q[1] + dy, s, o); }
  /* khối lồi: cạnh khuất tự chuyển thành nét đứt khi xoay */
  solid(V, faces, o = {}) {
    const n = V.length, m = [0, 1, 2].map(i => V.reduce((s, v) => s + v[i], 0) / n), E = new Map();
    for (const f of faces) {
      const N = [0, 0, 0], c = [0, 0, 0];
      f.forEach((k, i) => { const a = V[k], b = V[f[(i + 1) % f.length]]; N[0] += (a[1] - b[1]) * (a[2] + b[2]); N[1] += (a[2] - b[2]) * (a[0] + b[0]); N[2] += (a[0] - b[0]) * (a[1] + b[1]); for (let j = 0; j < 3; j++) c[j] += a[j] / f.length; });
      if (N.reduce((s, v, i) => s + v * (c[i] - m[i]), 0) < 0) N.forEach((v, i) => N[i] = -v);
      const depth = (N[0] * this.sy + N[1] * this.cy) * this.cp - N[2] * this.sp, front = depth < -1e-9;
      if (front && o.fill) this.F(f.map(k => V[k]), { c: o.fill, al: o.fal ?? .09 });
      f.forEach((k, i) => { const j = f[(i + 1) % f.length], key = k < j ? k + "_" + j : j + "_" + k; E.set(key, (E.get(key) || false) || front); });
    }
    for (const pass of [false, true]) for (const [k, fr] of E) if (fr === pass) { const [a, b] = k.split("_"); this.L(V[a], V[b], { c: fr ? (o.c || "ink") : "mut", w: fr ? (o.w || 1.8) : 1.2, dash: !fr, al: o.al }); }
  }
  /* --- đồ thị --- */
  win(x0, x1, y0, y1, pad = 12) { this.w = [x0, x1, y0, y1]; this.pad = pad; }
  X(v) { return this.pad + (v - this.w[0]) / (this.w[1] - this.w[0]) * (this.W - 2 * this.pad); }
  Y(v) { return this.H - this.pad - (v - this.w[2]) / (this.w[3] - this.w[2]) * (this.H - 2 * this.pad); }
  s2(a, b, c, d, o) { this._seg([this.X(a), this.Y(b)], [this.X(c), this.Y(d)], o); }
  d2(a, b, o) { this._dot([this.X(a), this.Y(b)], o); }
  t2(a, b, s, dx = 0, dy = 0, o) { this._txt(this.X(a) + dx, this.Y(b) + dy, s, o); }
  axes(xn = "x", yn = "y", o = 0) {
    const [a, b, c, d] = this.w; this.s2(a, 0, b, 0, { c: "mut", w: 1.2, arrow: 1 }); this.s2(o, c, o, d, { c: "mut", w: 1.2, arrow: 1 });
    this.t2(b, 0, xn, -6, 14, { c: "mut" }); this.t2(o, d, yn, 14, 8, { c: "mut" });
  }
  fn(f, a, b, o = {}) {
    if ((o.al ?? 1) < .02 || b <= a) return; const x = this.x, n = 260, [, , c, d] = this.w, m = (d - c) * .04; this._s({ w: 2.4, ...o }); x.beginPath(); let up = true, last;
    for (let i = 0; i <= n; i++) { const u = lerp(a, b, i / n), v = f(u), bad = !isFinite(v) || v > d + m || v < c - m; if (bad) { up = true; last = null; continue; } if (last != null && Math.abs(v - last) > (d - c) * .8) up = true; last = v; up ? x.moveTo(this.X(u), this.Y(v)) : x.lineTo(this.X(u), this.Y(v)); up = false; }
    x.stroke(); x.globalAlpha = 1;
  }
}

/* ============ Mô hình: thông số + sân khấu + thanh trượt ============ */
const models = new Set();
let rid = 0;
class Model {
  constructor(host, def) {
    this.def = def; this.p = { yaw: -2.25, pitch: .36, ...def.p }; this.root = el("div", "model"); host.append(this.root); this.pens = [];
    for (const st of def.st) {
      const cv = el("canvas", st.d3 ? "d3" : ""); cv.setAttribute("role", "img"); cv.setAttribute("aria-label", st.alt || "Hình minh họa"); this.root.append(cv); this.pens.push(new Pen(cv, st)); if (st.d3) this.grab(cv);
    }
    if (def.st[0].d3) this.root.firstChild.after(el("p", "drag", "Kéo ngang trên hình để xoay"));
    if (def.extra) { this.ex = el("div"); this.root.append(this.ex); }
    if (def.read) { this.rd = el("div", "read"); def.read.forEach(([l]) => { const s = el("span", "", l); s.append(el("b")); this.rd.append(s); }); this.root.append(this.rd); }
    this.in = {}; models.add(this); this.ro = new ResizeObserver(() => this.draw()); this.ro.observe(this.root); this.draw();
  }
  controls(host) {
    const box = el("div", "ctl"), row = el("div", "row"); if (!this.def.ctl) return;
    for (const c of this.def.ctl) {
      if (c.to) { const b = el("button", "btn ghost", c.label); b.onclick = () => { if (c.from) Object.assign(this.p, c.from); this.tween(c.to, c.ms || 1600, c.lin); }; row.append(b); continue; }
      const id = "r" + ++rid, l = el("label", "", `<span>${c.label}</span>`), i = el("input"), o = el("output"); l.htmlFor = id;
      Object.assign(i, { type: "range", id, min: c.min, max: c.max, step: c.step }); i.oninput = () => { this.stop(); this.p[c.k] = +i.value; this.draw(); };
      l.append(i, o); box.append(math(l)); this.in[c.k] = { i, o, c };
    }
    if (row.children.length) box.append(row); host.append(box); this.draw();
  }
  grab(cv) {
    let on = null; cv.tabIndex = 0;
    cv.addEventListener("pointerdown", e => { on = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); this.stop(); });
    cv.addEventListener("pointermove", e => { if (!on) return; this.p.yaw += (e.clientX - on[0]) * .011; this.p.pitch = clamp(this.p.pitch + (e.clientY - on[1]) * .008, -.2, 1.55); on = [e.clientX, e.clientY]; this.draw(); });
    for (const n of ["pointerup", "pointercancel"]) cv.addEventListener(n, () => on = null);
    cv.addEventListener("keydown", e => { const k = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[e.key]; if (k) { e.preventDefault(); this.stop(); this.p.yaw += k[0]; this.p.pitch = clamp(this.p.pitch + k[1], -.2, 1.55); this.draw(); } });
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  tween(to, ms = 1000, lin) {
    this.stop(); const from = {}, end = { ...to };
    if (end.yaw != null) { const d = 2 * Math.PI; this.p.yaw = end.yaw + ((this.p.yaw - end.yaw + Math.PI) % d + d) % d - Math.PI; }
    for (const k in end) from[k] = this.p[k];
    if (calm.matches) { Object.assign(this.p, end); this.draw(); return Promise.resolve(); }
    return new Promise(done => { let t0; const f = t => { t0 ??= t; const u = Math.min(1, (t - t0) / ms), e = lin ? u : u < .5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2; for (const k in end) this.p[k] = lerp(from[k], end[k], e); this.draw(); if (u < 1) this.raf = requestAnimationFrame(f); else { this.raf = 0; done(); } }; this.raf = requestAnimationFrame(f); });
  }
  draw() {
    for (const g of this.pens) if (g.begin(this.p)) g.st.draw(g, this.p);
    if (this.rd) this.def.read.forEach(([, f], i) => this.rd.children[i].lastChild.textContent = f(this.p));
    if (this.ex) this.def.extra(this.ex, this.p);
    for (const k in this.in || {}) { const { i, o, c } = this.in[k]; if (document.activeElement !== i || this.raf) i.value = this.p[k]; o.textContent = fmt(this.p[k], c.d ?? 1) + (c.u || ""); }
  }
}
const redraw = () => models.forEach(m => m.draw());

/* ============ Hàm dựng hình dùng chung ============ */
const add = (a, b, k = 1) => a.map((v, i) => v + k * b[i]), mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
function axes3(g, L, names = ["x", "y", "z"]) { L.forEach((n, i) => { const v = [0, 0, 0]; v[i] = n; g.L([0, 0, 0], v, { c: "mut", w: 1.1, arrow: 1, al: .75 }); g.Tx(v, names[i], { c: "mut" }); }); }

const tbl = (h, r, a, b) => `<div class="tbl"><table><tr><th>${h}</th>${a.map(x => `<td>${x}</td>`).join("")}</tr><tr><th>${r}</th>${b.map(x => `<td>${x}</td>`).join("")}</tr></table></div>`;
const fig2 = (draw, h = 230) => ({ st: [{ h, draw }] });

/* hình hộp: gốc A, ba cạnh AB, AD, AA' -> [A, B, C, D, A', B', C', D'] */
const hop = (o, a, b, c) => { const p = [o, add(o, a), add(add(o, a), b), add(o, b)]; return [...p, ...p.map(v => add(v, c))]; };
const HF = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], HN = ["A", "B", "C", "D", "A′", "B′", "C′", "D′"];
const nhan = (g, V, N, o) => V.forEach((v, i) => { g.D(v, { r: 3 }); g.Tx(v, N[i], o); });
const san = (g, a, b, k, z = 0) => { for (let i = 0; i <= a + 1e-9; i += k) g.L([i, 0, z], [i, b, z], { c: "line", w: 1 }); for (let i = 0; i <= b + 1e-9; i += k) g.L([0, i, z], [a, i, z], { c: "line", w: 1 }); };
/* thùng không nắp: đáy a x b, cao h, u = 0 dựng, u = 1 trải phẳng */
function thung(g, a, b, h, u) {
  const th = Math.PI / 2 * (1 - u), F = [[[-a / 2, -b / 2, 0], [a / 2, -b / 2, 0], [a / 2, b / 2, 0], [-a / 2, b / 2, 0]]];
  for (const [n, d, l] of [[[1, 0], a / 2, b / 2], [[0, 1], b / 2, a / 2], [[-1, 0], a / 2, b / 2], [[0, -1], b / 2, a / 2]]) { const t = [-n[1], n[0]], q = d + h * Math.cos(th), z = h * Math.sin(th), P = (r, k, zz) => [n[0] * r + t[0] * k, n[1] * r + t[1] * k, zz]; F.push([P(d, -l, 0), P(d, l, 0), P(q, l, z), P(q, -l, z)]); }
  F.map((f, i) => ({ f, i, d: f.reduce((s, v) => s + g.pr(v)[2], 0) })).sort((x, y) => y.d - x.d).forEach(({ f, i }) => { g.F(f, { c: i ? "k2" : "k3", al: i ? .16 : .3 }); f.forEach((v, j) => g.L(v, f[(j + 1) % 4], { w: 1.9 })); });
}
/* đi theo ba cạnh của hình hộp rồi nối đường chéo; k chạy từ 0 đến 4 */
const duongcheo = (a, b, c, o = {}) => { const V = hop([0, 0, 0], a, b, c), m = mix(V[0], V[6], .5); return { p: { k: 0, yaw: -1.9, pitch: .3, ...o.p }, st: [{ d3: 1, c: m, r: o.r || Math.hypot(...add(V[6], m, -1)) * 1.12, h: o.h || 280, alt: "Hình hộp và đường chéo AC'", draw(g, p) {
  g.solid(V, HF, { fill: "k2", fal: .05 }); nhan(g, V, HN); if (o.moc) o.moc(g, p, V); const k = p.k, s = i => clamp(k - i, 0, 1), go = (x, y, i, c2) => { if (s(i) > 0) g.L(x, mix(x, y, s(i)), { c: c2, w: 3.8, arrow: 1 }); };
  go(V[0], V[1], 0, "k2"); go(V[1], V[2], 1, "k3"); go(V[2], V[6], 2, "ink"); go(V[0], V[6], 3, "k1"); } }] }; };

/* đồ thị */
const dong = (g, x, y, lx, ly, o = {}) => { const l = { dash: 1, c: "mut", w: 1, ...o }; if (x && y) { g.s2(x, 0, x, y, l); g.s2(x, y, 0, y, l); } if (lx) g.t2(x, 0, lx, x ? 0 : -11, y > 0 || !x ? 13 : -13, { al: o.al }); if (ly) g.t2(0, y, ly, x > 0 ? -16 : 16, 0, { al: o.al }); };
const goc = (g, dx = -11, dy = 12) => g.t2(0, 0, "O", dx, dy);
const tiep = (g, x, y, k, L = 36, o = {}) => { const a = (g.X(1) - g.X(0)), b = (g.Y(0) - g.Y(1)), q = Math.hypot(a, k * b); g.s2(x - L / q, y - k * L / q, x + L / q, y + k * L / q, { c: "k1", w: 3, ...o }); };
const khung = (g, ox, oy, xn, yn, xt = [], yt = [], d = 0) => { const [, b, , t] = g.w; g.s2(ox, oy, b, oy, { c: "mut", w: 1.2, arrow: 1 }); g.s2(ox, oy, ox, t, { c: "mut", w: 1.2, arrow: 1 }); g.t2(b, oy, xn, -6, -13, { c: "mut" }); g.t2(ox, t, yn, 9, 8, { c: "mut", align: "left" }); for (const x of xt) g.t2(x, oy, fmt(x, d), 0, 13, { c: "mut", f: "ui" }); for (const y of yt) g.t2(ox, y, fmt(y, d), -6, 0, { c: "mut", f: "ui", align: "right" }); };
/* đường cong trơn đi qua các điểm cực trị cho trước */
const cong = P => x => { let i = 0; while (i < P.length - 2 && x > P[i + 1][0]) i++; const [a, u] = P[i], [b, v] = P[i + 1], t = clamp((x - a) / (b - a), 0, 1), e = i === 0 ? Math.sin(t * Math.PI / 2) : i === P.length - 2 ? 1 - Math.cos(t * Math.PI / 2) : (1 - Math.cos(t * Math.PI)) / 2; return u + (v - u) * e; };
/* bảng biến thiên: x = các mốc, s = dấu xen kẽ, y = [giá trị, 1 trên / 0 dưới]; chỗ hàm số không xác định ghi [trái, 1/0, phải, 1/0]; bỏ y thì chỉ vẽ bảng xét dấu */
let bid = 0;
const bbt = (x, s, y, fx = "f(x)", dx = "f′(x)") => { const id = "mt" + ++bid, n = x.length, H = y ? 171 : 68, X = i => 90 + i * 354 / (n - 1), gd = i => y && y[i].length > 2, ra = i => gd(i) ? y[i].slice(2) : y[i], Y = v => v[1] ? 92 : 148, t = (a, b, v, e = "") => `<text x="${a}" y="${b}"${e}>${v}</text>`, it = ' font-style="italic"';
  return `<svg class="bbt" viewBox="0 0 470 ${H + 1}" role="img" aria-label="Bảng biến thiên: ${x.map((v, i) => y ? gd(i) ? `tại x = ${v} hàm số không xác định` : `x = ${v} thì y = ${y[i][0]}` : "x = " + v + (s[i] ? ", sau đó dấu " + s[i] : "")).join("; ")}" fill="none" stroke="currentColor" stroke-width="1.2" font-family="Cambria,'Times New Roman',serif" font-size="17"><path d="M1 1H469V${H}H1ZM1 34H469M1 68H469M62 1V${H}${x.map((_, i) => gd(i) ? `M${X(i) - 2} 34V${H}M${X(i) + 2} 34V${H}` : "").join("")}"/><defs><marker id="${id}" markerWidth="9" markerHeight="9" refX="8" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="currentColor" stroke="none"/></marker></defs><g marker-end="url(#${id})">${(y || []).slice(1).map((v, i) => `<path d="M${X(i) + (gd(i) ? 38 : 24)} ${Y(ra(i))}L${X(i + 1) - (gd(i + 1) ? 38 : 24)} ${Y(v)}"/>`).join("")}</g><g fill="currentColor" stroke="none" text-anchor="middle">${t(31, 23, "x", it)}${t(31, 57, dx, it)}${y ? t(31, 125, fx, it) : ""}${x.map((v, i) => t(X(i), 23, v) + (i && i < n - 1 && !gd(i) ? t(X(i), 57, "0") : "") + (!y ? "" : gd(i) ? t(X(i) - 20, y[i][1] ? 90 : 160, y[i][0]) + t(X(i) + 20, y[i][3] ? 90 : 160, y[i][2]) : t(X(i), y[i][1] ? 90 : 160, y[i][0]))).join("")}${s.map((v, i) => t((X(i) + X(i + 1)) / 2, 57, v)).join("")}</g></svg>`; };

/* mẫu số liệu ghép nhóm: d = { a: đầu mút trái, w: độ dài nhóm, n: tần số } */
const cum = (d, x) => d.n.reduce((s, m, i) => s + m * clamp((x - d.a - i * d.w) / d.w, 0, 1), 0);
const cot = (g, x0, x1, y, o) => { const q = [[x0, 0], [x1, 0], [x1, y], [x0, y]].map(v => [g.X(v[0]), g.Y(v[1])]); g._poly(q, o); return q; };
function histo(g, d, o = {}) {
  const N = d.n.length, e = d.a + N * d.w, mx = Math.max(...d.n), W = o.win || [d.a - .5 * d.w, e + .5 * d.w]; g.win(W[0], W[1], -mx * .15, mx * 1.32);
  d.n.forEach((m, i) => { const x = d.a + i * d.w, q = cot(g, x, x + d.w, m, { c: "k2", al: .2 }); if (o.cut > x) cot(g, x, Math.min(o.cut, x + d.w), m, { c: "k1", al: .45 }); q.forEach((v, j) => g._seg(v, q[(j + 1) % 4], { c: "mut", w: 1.2 })); g.t2(x + d.w / 2, m, m + "", 0, -11, { f: "ui" }); });
  for (let i = 0; i <= N; i++) g.t2(d.a + i * d.w, 0, fmt(d.a + i * d.w, 1), 0, 14, { c: "mut", f: "ui" });
}
const sonhom = (g, d) => d.n.forEach((m, i) => g.t2(d.a + (i + .5) * d.w, m, m + "", 0, -11, { f: "ui" }));
const vach = (g, x, s, al, c = "k1", h = 1.12) => { const y = g.w[3] / 1.32 * h; g.s2(x, 0, x, y, { c, w: 2.6, al }); g.t2(x, y, s, 0, -10, { c, al, f: "ui" }); };
/* tứ phân vị: kéo vạch cho tới khi đủ 25% / 75% số liệu nằm bên trái */
const tuphan = (d, q1, q3, dem, u = "", s = 1) => { const e = d.a + d.n.length * d.w; return { p: { x: d.a, q1: 0, q3: 0 }, st: [{ h: 280, alt: "Biểu đồ mẫu số liệu và các tứ phân vị", draw(g, p) {
  histo(g, d, { cut: p.x }); g.s2(p.x, 0, p.x, Math.max(...d.n) * 1.08, { c: "ink", w: 2 }); vach(g, q1, "Q₁", p.q1, "k1", 1.22); vach(g, q3, "Q₃", p.q3, "k1", 1.22); const y = Math.max(...d.n) * 1.19, al = Math.min(p.q1, p.q3); g.s2((q1 + q3) / 2, y, q1, y, { c: "k1", w: 2, arrow: 1, al }); g.s2((q1 + q3) / 2, y, q3, y, { c: "k1", w: 2, arrow: 1, al }); sonhom(g, d); } }],
  ctl: [{ k: "x", label: "Kéo vạch", min: d.a, max: e, step: s / 10, d: 1, u }], read: [[dem, p => fmt(cum(d, p.x), 1) + " / " + d.n.reduce((a, b) => a + b)]] }; };
/* trung bình (c) và độ lệch của từng nhóm (d) */
const dolech = (g, d, tb, c, al, nh) => { const mx = Math.max(...d.n); vach(g, tb, nh || fmt(tb, 2), c, "k1", 1.16); d.n.forEach((m, i) => { const y = mx * (.09 + i * .14); g.s2(tb, y, lerp(tb, d.a + (i + .5) * d.w, al), y, { c: "ink", w: 2, arrow: 1, al }); }); };
/* so sánh hai mẫu cùng cách chia nhóm: cột xanh và cột cam */
function haimau(g, a, w, n1, n2, o, p) {
  const mx = Math.max(...n1, ...n2), N = n1.length; g.win(a - .3 * w, a + N * w + .3 * w, -mx * .13, mx * 1.62);
  n1.forEach((m, i) => { const x = a + i * w; cot(g, x + .06 * w, x + .48 * w, m, { c: "k2", al: .5 }); cot(g, x + .52 * w, x + .94 * w, n2[i], { c: "k1", al: .5 }); g.t2(x + .27 * w, m, m + "", 0, -10, { f: "ui", c: "k2" }); g.t2(x + .73 * w, n2[i], n2[i] + "", 0, -10, { f: "ui", c: "k1" }); });
  g.s2(a - .3 * w, 0, a + N * w + .3 * w, 0, { c: "mut", w: 1.2 }); for (let i = 0; i <= N; i++) g.t2(a + i * w, 0, fmt(a + i * w), 0, 13, { c: "mut", f: "ui" });
  [[o.m1, o.s1, "k2", 1.36, -1], [o.m2, o.s2, "k1", 1.23, 1]].forEach(([m, s, c, y, k]) => { g.t2(m, mx * 1.53, o.m1 === o.m2 ? k < 0 ? "" : fmt(m, 2) : fmt(m, 2), o.m1 === o.m2 ? 0 : 18 * k, 0, { c: o.m1 === o.m2 ? "ink" : c, f: "ui", al: p.m }); g.s2(m, 0, m, mx * 1.46, { c, w: 2.6, al: p.m }); for (const k of [-1, 1]) g.s2(m, mx * y, m + k * s, mx * y, { c, w: 3, arrow: 1, al: p.s }); });
}
const chuthich = (e, a, b) => { if (!e.firstChild) e.innerHTML = `<div class="read"><span style="color:var(--k2)">■ ${a}</span><span style="color:var(--k1)">■ ${b}</span></div>`; };

/* ============ Trang làm bài ============ */
let PARTS = [["I", "Phần I. Chọn một phương án", "12 câu, mỗi câu 0,25 điểm", 3], ["II", "Phần II. Đúng hay sai", "4 câu. Đúng 1, 2, 3, 4 ý được 0,1; 0,25; 0,5; 1 điểm", 4], ["III", "Phần III. Trả lời ngắn", "6 câu, mỗi câu 0,5 điểm", 3]];

/* ============ Trạng thái và chấm điểm ============ */
let S = { a: {}, done: {} }, hero;
/* đề đang giao lưu bài riêng ở KEY-giao, không lẫn với bài làm lúc đề mở tự do */
let nbTT = { cd: "mo" };
const save = () => { try { localStorage.setItem(nbTT.cd === "mo" ? KEY : KEY + "-giao", JSON.stringify(S)); } catch (e) { } };
const part = q => q.id.match(/^[IV]+/)[0], maxP = { I: .25, II: 1, III: .5, IV: .5 };
const num = s => { s = String(s ?? "").replace(/\s+/g, "").replace(",", ".").replace(/[−–]/, "-"); const ps = s.match(/^(-?\d+)\s*\/\s*(\d+)$/); if (ps) return ps[1] / ps[2]; return /^-?\d+(\.\d+)?$/.test(s) ? +s : NaN; };
/* điểm tối đa của một câu: đề đổi maxP.I, maxP.IV..., hoặc ghi q.diem; câu nhiều ô q.k = [{ l: nhãn, n: [các số], d: điểm, u: đơn vị }] */
const tran = q => q.k ? q.k.reduce((s, t) => s + t.d, 0) : q.diem ?? maxP[part(q)];
const trung = (v, n, e = 1e-9) => Math.abs(num(n >= 1000 ? String(v ?? "").replace(/\.(?=\d{3}$)/, "") : v) - n) <= e;
const tungo = q => { let i = 0; const a = S.a[q.id] || []; return q.k.map(t => t.n.map(n => trung(a[i++], n))); };
const banphim = () => Q.some(q => q.n < 0 || q.k?.some(t => t.n.some(v => v < 0))) ? "text" : "decimal";
const dapso = q => q.k ? q.k.map(t => `${t.l}: ${t.n.length > 1 ? "(" + t.n.map(v => fmt(v, 4)).join("; ") + ")" : fmt(t.n[0], 4)}${t.u ? " " + t.u : ""}`).join("; ") : (q.ghi || fmt(q.n, 4)) + (q.u ? " " + q.u : "");
function points(q) { const a = S.a[q.id]; if (!S.done[q.id] || S.done[q.id] === "skip") return 0; if (q.o) return a === q.a ? tran(q) : 0; if (q.k) return tungo(q).reduce((s, r, i) => s + (r.every(Boolean) ? q.k[i].d : 0), 0); if (q.d) return [0, .1, .25, .5, 1][q.a.filter((v, i) => a[i] === v).length]; return trung(a, q.n, q.eps) ? tran(q) : 0; }

function build() {
  models.forEach(m => { if (m !== hero) { m.stop(); m.ro.disconnect(); models.delete(m); } });
  const ex = $("#exam"), ch = $("#chips"); ex.innerHTML = ch.innerHTML = "";
  for (const [p, title, sub] of PARTS) {
    ex.append(el("h2", "", title), el("p", "sub", sub)); ch.append(el("i", "", p));
    for (const q of Q.filter(q => part(q) === p)) {
      const no = q.id.slice(p.length), c = el("button", "chip", no); c.id = "chip-" + q.id; c.setAttribute("aria-label", `Phần ${p} câu ${no}`); c.onclick = () => $("#q-" + q.id).scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" }); ch.append(c);
      const card = el("article", "q"); card.id = "q-" + q.id; ex.append(card); renderQ(q, card, no);
    }
  }
  tally();
}
function renderQ(q, card, no) {
  card.append(el("div", "qh", `<b>Câu ${no}</b>${q.m && !q.o && nbTT.cd !== "lam" ? '<span class="tag">có mô hình</span>' : ""}<span class="res"></span>`), math(el("div", "stem", q.q)));
  if (q.fig) new Model(card, q.fig); if (q.q2) card.append(math(el("div", "stem", q.q2)));
  const lam = nbTT.cd === "lam", done = !lam && S.done[q.id], a = S.a[q.id], finish = st => { if (lam) return nbGhi(q, card); S.done[q.id] = st; save(); lock(q, card); openSol(q, card); tally(); const c = $("#chip-" + q.id), h = $("#chips"); h.scrollTo({ left: c.offsetLeft - h.offsetLeft - h.clientWidth / 2, behavior: "smooth" }); };
  if (q.o) {
    const box = el("div", "opts"); if (q.cot) box.style.gridTemplateColumns = "1fr"; q.o.forEach((t, i) => { const b = math(el("button", "opt", `<b>${"ABCD"[i]}</b><span>${t}</span>`)); b.onclick = () => { S.a[q.id] = i; finish("ok"); }; if (lam) b.setAttribute("aria-pressed", a === i); box.append(b); }); card.append(box);
  }
  let go;
  if (q.d) {
    const ul = el("ul", "ds"), cur = Array.isArray(a) ? a : (S.a[q.id] = [null, null, null, null]);
    q.d.forEach((t, i) => { const li = el("li", "", `<div>${"abcd"[i]}) ${t}</div>`), sg = el("div", "seg"); sg.setAttribute("role", "group"); sg.setAttribute("aria-label", "Ý " + "abcd"[i]); [[1, "Đúng"], [0, "Sai"]].forEach(([v, n]) => { const b = el("button", "", n[0]); b.setAttribute("aria-label", n); b.title = n; b.setAttribute("aria-pressed", cur[i] === v); b.onclick = () => { cur[i] = v;[...sg.children].forEach((x, k) => x.setAttribute("aria-pressed", (k ? 0 : 1) === v)); save(); go.disabled = cur.includes(null); }; sg.append(b); }); li.append(sg); ul.append(math(li)); }); card.append(ul);
  }
  const act = el("div", "act");
  if (q.k) { const cur = Array.isArray(a) ? a : (S.a[q.id] = q.k.flatMap(t => t.n.map(() => ""))), ks = el("div", "ks"); let j = 0; q.k.forEach(t => { const r = el("div", "kr", `<span>${t.l}</span>`), f = el("div", "kf"); if (t.n.length > 1) f.append("("); t.n.forEach((_, c) => { const i = j++, o = el("input"); o.inputMode = banphim(); o.autocomplete = "off"; o.value = cur[i]; o.setAttribute("aria-label", t.l + (t.n.length > 1 ? ", " + ["hoành độ", "tung độ", "cao độ"][c] : "")); o.oninput = () => { cur[i] = o.value; save(); go.disabled = cur.some(v => isNaN(num(v))); }; if (c) f.append(";"); f.append(o); }); if (t.n.length > 1) f.append(")"); if (t.u) f.append(" " + t.u); r.append(f); ks.append(r); }); act.append(ks); }
  if (q.n != null) { const i = el("input"); i.id = "in-" + q.id; i.inputMode = banphim(); i.autocomplete = "off"; i.placeholder = "Đáp số"; i.setAttribute("aria-label", "Đáp số câu " + no); i.value = a ?? ""; i.oninput = () => { S.a[q.id] = i.value; save(); go.disabled = isNaN(num(i.value)); }; i.onkeydown = e => { if (e.key === "Enter" && !go.disabled) go.click(); }; act.append(i); if (q.u) act.append(el("span", "", q.u)); }
  if (!q.o) { go = el("button", "btn", "Chấm câu này"); go.disabled = q.d ? S.a[q.id].includes(null) : q.k ? S.a[q.id].some(v => isNaN(num(v))) : isNaN(num(a)); go.onclick = () => finish("ok"); if (!lam) act.append(go); }
  if (q.hint) { const h = el("button", "btn ghost", "Gợi ý"); h.onclick = () => { h.remove(); act.after(math(el("p", "hint", "<b>Gợi ý.</b> " + q.hint))); }; act.append(h); }
  const sk = el("button", "link", "Chưa làm được, xem lời giải"); sk.onclick = () => finish("skip"); act.append(sk); card.append(act);
  if (lam) {
    sk.onclick = () => { if (S.done[q.id] === "skip") delete S.done[q.id]; else { S.done[q.id] = "skip"; if (q.o) delete S.a[q.id]; } nbGhi(q, card, 1); };
    card.addEventListener("click", e => { if (e.target.closest(".seg")) nbGhi(q, card); }); card.addEventListener("input", () => nbGhi(q, card)); nbHien(q, card);
  }
  if (done) { lock(q, card); const b = el("button", "btn ghost reopen", "Xem lời giải"); b.style.marginTop = "14px"; b.onclick = () => { b.remove(); openSol(q, card); }; card.append(b); }
}
/* ============ Đề đang giao: ghi câu trả lời, không chấm, nộp một lần ============ */
const nbDu = q => { const a = S.a[q.id]; return q.o ? a != null : q.d ? !a.includes(null) : q.k ? a.every(v => !isNaN(num(v))) : !isNaN(num(a)); };
function nbGhi(q, card, bo) {
  if (!bo || S.done[q.id] !== "skip") { if (nbDu(q)) S.done[q.id] = "ok"; else delete S.done[q.id]; }
  save(); nbHien(q, card); tally();
}
function nbHien(q, card) {
  const s = S.done[q.id], r = $(".res", card); r.className = "res" + (s === "skip" ? " half" : ""); r.textContent = s === "skip" ? "Bỏ qua, 0 điểm" : s ? "Đã trả lời" : "";
  card.querySelectorAll(".opt").forEach((b, i) => b.setAttribute("aria-pressed", S.a[q.id] === i)); $(".act .link", card).textContent = s === "skip" ? "Làm câu này" : "Bỏ qua câu này";
}
function nbTong() { let tot = 0; const by = { I: 0, II: 0, III: 0, IV: 0 }; for (const q of Q) { const p = points(q); tot += p; by[part(q)] += p; } return [tot, by]; }
const nbBang = by => `<table>${PARTS.map(([p, , , m]) => `<tr><th>Phần ${p}</th><td>${fmt(by[p], 2)} / ${m}</td></tr>`).join("")}</table>`;
function nbTally() {
  let n = 0; for (const q of Q) { const s = S.done[q.id]; if (s) n++; $("#chip-" + q.id).className = "chip" + (s === "skip" ? " half" : s ? " lam" : ""); }
  $("#score").innerHTML = `${n} <small>/ ${Q.length} câu</small>`;
  const e = $("#end"), con = Q.length - n; let f = $(".send", e);
  if (!f) { e.innerHTML = "<h2>Nộp bài</h2>"; e.append(f = nbHop()); }
  $("p", f).textContent = con ? `Còn ${con} câu chưa làm. Câu nào không làm được thì bấm "Bỏ qua câu này".` : "Em đã làm đủ các câu. Xem lại cho kỹ rồi nộp, chỉ nộp được một lần."; $("button", f).disabled = con > 0;
}
function nbHop() {
  const f = el("form", "send", '<p></p><label>Họ và tên<input id="hs-ten" maxlength="60" autocomplete="name" required></label><label>Lớp<input id="hs-lop" maxlength="20" autocomplete="off" required></label><button class="btn">Nộp bài</button><p class="msg" role="status"></p>');
  const [ten, lop] = f.querySelectorAll("input"), b = $("button", f), msg = $(".msg", f); let arm = 0; ten.value = HS.ten; lop.value = HS.lop;
  ten.oninput = lop.oninput = () => nbTen(ten.value, lop.value);
  f.onsubmit = async e => {
    e.preventDefault(); if (!ten.value.trim() || !lop.value.trim()) { msg.textContent = "Em điền đủ họ tên và lớp nhé."; return; }
    if (!arm) { arm = 1; b.textContent = "Bấm lần nữa để nộp"; setTimeout(() => { arm = 0; if (!b.disabled) b.textContent = "Nộp bài"; }, 5000); return; }
    b.disabled = true; msg.textContent = "Đang nộp..."; await layGio(); if (bayGio() >= nbTT.han) return nbBatDau();
    try { await nbGui(ten.value, lop.value, ...nbTong()); S.nop = ngayGio(bayGio()); save(); nbBatDau(); scrollTo(0, 0); }
    catch (x) { b.disabled = false; b.textContent = "Nộp bài"; msg.textContent = "Chưa nộp được. Em kiểm tra mạng rồi bấm Nộp bài lần nữa."; }
  };
  return f;
}
/* đã nộp mà chưa hết hạn, hoặc hết hạn mà chưa nộp: không hiện câu hỏi */
function nbChan() {
  models.forEach(m => { if (m !== hero) { m.stop(); m.ro.disconnect(); models.delete(m); } });
  $("#exam").innerHTML = $("#chips").innerHTML = ""; const e = $("#end");
  if (nbTT.cd === "nop") { const [t, by] = nbTong(); $("#score").innerHTML = `${fmt(t, 2)} <small>/ 10 điểm</small>`; e.innerHTML = `<h2>Em được ${fmt(t, 2)} điểm</h2>${nbBang(by)}<p>Đã nộp lúc ${S.nop}. Lời giải từng câu và bài giải PDF mở lúc ${nbTT.hanChu}, em quay lại trang này bằng đúng máy này để xem.</p>`; }
  else { $("#score").textContent = "Đã khóa"; e.innerHTML = `<h2>Đề này đã hết hạn nộp</h2><p>Hạn nộp là ${nbTT.hanChu}. Đề mở lại lúc ${nbTT.moChu}, khi đó em làm được và xem lời giải ngay.</p>`; }
}
function lock(q, card) {
  const a = S.a[q.id], pt = points(q), r = $(".res", card), skip = S.done[q.id] === "skip", full = pt === tran(q);
  r.className = "res " + (full ? "ok" : pt ? "half" : "no"); r.textContent = skip ? "Xem giải, 0 điểm" : full ? "Đúng, +" + fmt(pt, 2) : pt ? "+" + fmt(pt, 2) + " điểm" : "Chưa đúng";
  card.querySelectorAll(".opt").forEach((b, i) => { b.disabled = true; if (i === q.a) b.classList.add("ok"); else if (i === a && !skip) b.classList.add("no"); });
  card.querySelectorAll(".seg").forEach((s, i) => { [...s.children].forEach(b => b.disabled = true); if (a[i] != null) s.classList.add(a[i] === q.a[i] ? "ok" : "no"); });
  const act = $(".act", card), inp = act.querySelectorAll("input"), dung = q.k ? tungo(q).flat() : []; if (inp.length) { inp.forEach((e, i) => { e.disabled = true; if (q.k && !skip) e.classList.add(dung[i] ? "ok" : "no"); }); act.querySelectorAll("button").forEach(b => b.remove()); } else act.remove(); $(".hint", card)?.remove();
}
function openSol(q, card) {
  const box = el("section", "sol", "<h3>Lời giải</h3>"); card.append(box);
  const ansT = q.o ? `Đáp án: ${"ABCD"[q.a]}` : q.d ? "Đáp án: " + q.a.map((v, i) => "abcd"[i] + ") " + (v ? "Đúng" : "Sai")).join(", ") : "Đáp án: " + dapso(q);
  const list = () => { const u = el("ol", "all"); q.s.forEach(s => u.append(el("li", "", s.h))); return math(u); };
  if (!q.m) { box.append(list(), el("p", "ans", ansT)); return; }
  const md = new Model(box, M[q.m]), cap = el("div", "step"), nav = el("div", "nav"), prev = el("button", "btn ghost", "Trước"), next = el("button", "btn", "Tiếp"), dots = el("div", "dots"); let i = 0; cap.setAttribute("aria-live", "polite");
  const show = k => { i = k; cap.innerHTML = q.s[i].h + (i === q.s.length - 1 ? `<p class="ans">${ansT}</p>` : ""); math(cap); prev.disabled = !i; next.disabled = i === q.s.length - 1;[...dots.children].forEach((d, j) => j === i ? d.setAttribute("aria-current", "step") : d.removeAttribute("aria-current")); md.tween(q.s[i].to, q.s[i].ms || 1100); };
  q.s.forEach((_, k) => { const d = el("button"); d.setAttribute("aria-label", "Bước " + (k + 1)); d.onclick = () => show(k); dots.append(d); }); prev.onclick = () => show(i - 1); next.onclick = () => show(i + 1); nav.append(prev, dots, next); ($(".drag", md.root) || $("canvas", md.root)).after(cap, nav); show(0);
  if (M[q.m].ctl) { const e = el("div", "explore", "<h4>Tự khám phá</h4>"); box.append(e); md.controls(e); }
  const dt = el("details", "", "<summary>Xem cả lời giải một lượt</summary>"); dt.append(list(), el("p", "ans", ansT)); box.append(dt);
}
/* file bài giải trên Drive, theo KEY của từng đề; nút tải chỉ hiện khi đã làm hết các câu */
const GIAI = { "hcm2601-v1": "19Yb1txFDibjiOJkEwr8JmsHCcP1nqyQi", "hn1205-v1": "1rNXU22viEvDk48H1GoGdVLni4zPzSNHH", "qn0101-v1": "15lCPZKcyk1LFOmVUVtVrEGBPniilNnF9", "dn1202-v1": "1-hs40jwokCvtNe-YZskvn_RK2LhjAQ-M", "ls255-v1": "1QYScCC0qbbNk8xZ6AUACh9zYtJbbR9bF", "tn204-v1": "1W9CTz-XEvZ_fBsGCosg2g_KnCpO2OV7T", "ht2026-v1": "14s1nXhxw3QrbuGwX6P-q7ResfLHR-tyU", "kh1201-v1": "18HRzuRF_sUBPnrzoTw6oVjOCUFU_EZrv", "pt1203-v1": "1G3FYd-6xWXIOfSehM8qgvuopOLIFa9Xx" };
function taiGiai(n) {
  const id = GIAI[KEY], con = Q.length - n, b = el("div", "tai"); if (!id) return b;
  b.innerHTML = con ? `<h3>Bài giải PDF</h3><p>Làm đủ ${Q.length} câu thì tải được, còn ${con} câu.</p>` : `<h3>Bài giải PDF</h3><p>Em đã làm đủ ${Q.length} câu, tải bài giải cả đề về xem lại nhé.</p><a class="btn" href="https://drive.google.com/uc?export=download&id=${id}">Tải bài giải</a>`;
  return b;
}
function tally() {
  if (nbTT.cd === "lam") return nbTally();
  let tot = 0, n = 0; const by = { I: 0, II: 0, III: 0, IV: 0 };
  for (const q of Q) { const c = $("#chip-" + q.id), pt = points(q); c.className = "chip"; if (S.done[q.id]) { n++; tot += pt; by[part(q)] += pt; c.classList.add(pt === tran(q) ? "ok" : pt ? "half" : "no"); } }
  $("#score").innerHTML = `${fmt(tot, 2)} <small>/ 10 điểm</small>`;
  const e = $("#end"); e.innerHTML = `<h2>${n === Q.length ? "Kết quả: " + fmt(tot, 2) + " điểm" : "Em đã làm " + n + " trên " + Q.length + " câu"}</h2><table>${PARTS.map(([p, , , m]) => `<tr><th>Phần ${p}</th><td>${fmt(by[p], 2)} / ${m}</td></tr>`).join("")}</table>`;
  if (nbTT.cd === "xem") { e.append(el("p", "", `Đã nộp lúc ${S.nop}. Bấm "Xem lời giải" ở từng câu.`), taiGiai(n)); return; }
  const b = el("button", "btn ghost", "Làm lại từ đầu"); let arm; b.onclick = () => { if (!arm) { arm = 1; b.textContent = "Bấm lần nữa để xóa bài làm"; setTimeout(() => { arm = 0; b.textContent = "Làm lại từ đầu"; }, 4000); return; } S = { a: {}, done: {} }; save(); build(); scrollTo(0, 0); }; e.append(b);
  e.append(taiGiai(n)); if (window.LINK_THU_DIEM) e.append(sendBox(n, tot, by));
}
/* ============ Nộp điểm về bảng của thầy ============ */
let HS = { ten: "", lop: "" };
try { HS = { ...HS, ...JSON.parse(localStorage.getItem("hs-thong-tin")) }; } catch (e) { }
const nbTen = (ten, lop) => { HS = { ten, lop }; try { localStorage.setItem("hs-thong-tin", JSON.stringify(HS)); } catch (e) { } };
async function nbGui(ten, lop, tot, by) {
  const d = { ten: ten.trim(), lop: lop.trim().replace(/^(?=\d+\s*[\/.\-]\s*\d+$)/, "Lớp "), de: DE, tong: tot.toFixed(2), p1: by.I.toFixed(2), p2: by.II.toFixed(2), p3: (by.III + by.IV).toFixed(2), lam: Q.filter(q => S.done[q.id] === "ok").length, xem: Q.filter(q => S.done[q.id] === "skip").length, sai: Q.filter(q => points(q) < tran(q)).map(q => part(q) + "." + q.id.slice(part(q).length)).join(", "), han: nbTT.han || "", mo: nbTT.mo || "" };
  const k = await (await fetch(window.LINK_THU_DIEM, { method: "POST", body: new URLSearchParams(d) })).json(); if (!k.ok) throw 0;
}
function sendBox(n, tot, by) {
  const f = el("form", "send", '<h3>Nộp điểm cho thầy</h3><p></p><label>Họ và tên<input id="hs-ten" maxlength="60" autocomplete="name" required></label><label>Lớp<input id="hs-lop" maxlength="20" autocomplete="off" required></label><button class="btn">Nộp điểm</button><p class="msg" role="status"></p>');
  const [ten, lop] = f.querySelectorAll("input"), b = $("button", f), msg = $(".msg", f), du = n === Q.length;
  $("p", f).textContent = du ? "Thầy sẽ nhận họ tên, lớp, điểm và những câu em chưa đạt điểm tối đa." : `Em cần làm đủ ${Q.length} câu rồi mới nộp được, còn ${Q.length - n} câu.`;
  ten.value = HS.ten; lop.value = HS.lop; b.disabled = !du || !!S.sent; if (S.sent) msg.textContent = "Đã nộp lúc " + S.sent + ".";
  ten.oninput = lop.oninput = () => nbTen(ten.value, lop.value);
  f.onsubmit = async e => {
    e.preventDefault(); if (!ten.value.trim() || !lop.value.trim()) { msg.textContent = "Em điền đủ họ tên và lớp nhé."; return; }
    b.disabled = true; msg.textContent = "Đang nộp...";
    try {
      await nbGui(ten.value, lop.value, tot, by);
      S.sent = new Date().toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }); save(); msg.textContent = "Đã nộp. Thầy đã nhận được điểm của em.";
    } catch (x) { b.disabled = false; msg.textContent = "Chưa nộp được. Em kiểm tra mạng rồi bấm Nộp điểm lần nữa."; }
  };
  return f;
}

/* ============ Khởi động: đề khai báo KEY, DE, Q, M rồi gọi chay(hình mở đầu, chuỗi chuyển động) ============ */
async function dien(loop) {
  if (calm.matches) return; let vis = true, held = false; const nap = ms => new Promise(r => setTimeout(r, ms));
  new IntersectionObserver(e => vis = e[0].isIntersecting).observe(hero.root); hero.root.addEventListener("pointerdown", () => held = true); await nap(900);
  for (const to of loop) { if (held || !vis) break; await Promise.race([hero.tween(to, 2600), nap(3200)]); await nap(700); }
}
async function chay(def, loop) {
  hero = new Model($("#heroStage"), def); dien(loop); document.fonts?.ready.then(redraw);
  if (window.HAN_NOP?.[KEY]) { $("#exam").innerHTML = "<p>Đang tải đề...</p>"; await layGio(); }
  nbBatDau();
}
let nbHen;
function nbBatDau() {
  nbTT = window.trangThai ? trangThai(KEY) : { cd: "mo" }; S = { a: {}, done: {} };
  const doc = k => { try { const o = JSON.parse(localStorage.getItem(k)); return o && o.a && o.done ? o : null; } catch (e) { return null; } };
  const g = doc(KEY + "-giao"), cu = doc(KEY);
  if (nbTT.cd !== "mo") S = g || S;
  else if (g && !g.chuyen) { S = cu && !g.nop ? cu : { a: g.a, done: g.done, sent: g.nop }; try { localStorage.setItem(KEY + "-giao", JSON.stringify({ ...g, chuyen: 1 })); } catch (e) { } save(); }
  else S = cu || S;
  const gt = $(".hero p:not(.src)"); gt.dataset.goc ??= gt.textContent;
  gt.textContent = { mo: gt.dataset.goc, lam: `Hạn nộp ${nbTT.hanChu}. Em làm hết các câu rồi bấm Nộp bài ở cuối trang, chỉ nộp được một lần. Nộp xong biết điểm ngay, lời giải mở sau hạn nộp.`, nop: "Em đã nộp bài đề này.", xem: "Đã hết hạn nộp. Em đã nộp bài nên xem được lời giải từng câu.", khoa: "Đề đang khóa." }[nbTT.cd];
  $("#end").innerHTML = ""; nbTT.cd === "nop" || nbTT.cd === "khoa" ? nbChan() : build();
  clearTimeout(nbHen); const con = nbTT.cd === "mo" ? 0 : (bayGio() < nbTT.han ? nbTT.han : nbTT.mo) - bayGio(); if (con > 0 && con < 2e9) nbHen = setTimeout(nbBatDau, con + 500);
}
