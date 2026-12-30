// Presentación con movimiento: el avance de la página corta el pelo y luego esmalta las uñas.
const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
const $ = (q, r = document) => r.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
const rec = $('.rec'), cua = $('.cua'), cv = $('canvas', cua), hd = $('.hd'), pasos = $$('.pa'), tel = $$('.tel');
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), tr = (p, a, b) => lim((p - a) / (b - a));
const su = t => t * t * (3 - 2 * t), mez = (a, b, t) => a + (b - a) * t;
const azar = s => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
const foto = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `img/muestra/${n}.webp`; });
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// Cada pasada de la máquina: centro y borde derecho de la franja (en proporción de la foto)
const PAS = [{ x: .27, b: .355, d: .085, h: .165 }, { x: .42, b: .495, d: .175, h: .255 }, { x: .565, b: .64, d: .265, h: .345 }, { x: .715, b: 1.02, d: .355, h: .43 }];
const YA = .80, YB = .07;                       // desde la nuca hasta pasar la coronilla
// Uñas: cutícula, punta y ancho (en proporción de la foto de 760 x 560)
const UNA = [[143, 435, 118, 186, 112], [258, 376, 248, 111, 116], [380, 358, 380, 81, 122], [505, 374, 511, 109, 116], [617, 433, 637, 206, 106]].map((u, i) => ({ u, d: .64 + i * .06, h: .69 + i * .06 }));

async function partir() {
  const [an, de, ma, ua, ud, pi] = await Promise.all(['corte-antes', 'corte-despues', 'maquina', 'unas-antes', 'unas-despues', 'pincel'].map(foto));
  const x = cv.getContext('2d'); let W, H, D, movil, p = -1, meta = 0, corre = 0;
  const N = Math.min(1200, an.width), capa = lienzo(N, N), cx = capa.getContext('2d'), tapa = lienzo(N, N), tx = tapa.getContext('2d');
  const UW = Math.min(1300, ua.width), UH = Math.round(UW * 560 / 760), uc = lienzo(UW, UH), ux = uc.getContext('2d'), ut = lienzo(UW, UH), uy = ut.getContext('2d');
  // Bordes irregulares, siempre iguales
  const r = azar(7), dien = PAS.map(() => Array.from({ length: 64 }, () => [r(), r()]));
  const mec = Array.from({ length: 46 }, (_, i) => { const k = i % 4, q = PAS[k], t = .12 + .72 * r(); return { k, n: mez(q.d, q.h, t), y: mez(YA, YB, su(t)), x: q.x + (r() - .5) * .13, vx: (r() - .5) * .22, g: r() * 6.28, vg: (r() - .5) * 5, l: .022 + r() * .034, c: (r() - .5) * .9, w: 5 + r() * 6 | 0 }; });
  const medir = () => { D = Math.min(2, devicePixelRatio || 1); W = cua.clientWidth; H = cua.clientHeight; movil = W <= 860; cv.width = W * D; cv.height = H * D; p = -1; pedir(); };

  function mascara(q) { // lo que ya se cortó
    tx.clearRect(0, 0, N, N); tx.fillStyle = '#000'; tx.beginPath();
    PAS.forEach((a, i) => {
      const t = tr(q, a.d, a.h); if (!t) return; const iz = i ? PAS[i - 1].b - .03 : -.02, y = mez(YA + .05, YB - .02, su(Math.min(1, t / .82))), dd = dien[i];
      tx.moveTo(iz * N, N); tx.lineTo(iz * N, y * N);
      for (let j = 0; j <= 30; j++) tx.lineTo((iz + (a.b - iz) * j / 30) * N, (y + dd[j][0] * .022) * N);
      for (let j = 0; j < 34; j++) { const yy = y + (1 - y) * j / 33; tx.lineTo((a.b + dd[30 + j][0] * .012) * N, yy * N); tx.lineTo((a.b - .004) * N, (yy + .008) * N); }
      tx.lineTo(a.b * N, N); tx.closePath();
    });
    tx.fill();
  }
  function cabeza(q) {
    mascara(q); cx.globalCompositeOperation = 'source-over'; cx.clearRect(0, 0, N, N); cx.drawImage(an, 0, 0, N, N);
    cx.globalCompositeOperation = 'destination-out'; cx.drawImage(tapa, 0, 0);
    tx.globalCompositeOperation = 'source-in'; tx.drawImage(de, 0, 0, N, N); tx.globalCompositeOperation = 'source-over';
    cx.globalCompositeOperation = 'lighter'; cx.drawImage(tapa, 0, 0); cx.globalCompositeOperation = 'source-over';
  }
  function corte(q) {
    const fin = su(tr(q, .44, .48)), S = movil ? Math.min(W * 1.3, H * .68) : Math.min(H * 1.04, W * .62), X = movil ? (W - S) / 2 : mez(W * .70, W * .625, fin) - S / 2, Y = H - S * (movil ? .97 : .985) + S * .03;
    cabeza(q); x.globalAlpha = movil ? 1 - fin * .72 : 1; x.drawImage(capa, X, Y, S, S); x.globalAlpha = 1;
    // Mechones que caen
    for (const m of mec) {
      const t = (q - m.n) / .055; if (t <= 0 || t >= 1) continue; const px = X + (m.x + m.vx * t) * S, py = Y + (m.y + .02 * t + 1.15 * t * t) * S;
      x.save(); x.translate(px, py); x.rotate(m.g + m.vg * t); x.globalAlpha = lim((1 - t) * 4) * .95; x.lineCap = 'round';
      for (let j = 0; j < m.w; j++) { const o = (j - m.w / 2) * S * .0014, l = m.l * S * (1 - Math.abs(j / m.w - .5) * .5); x.lineWidth = S * .0012; x.strokeStyle = j % 3 ? '#2b221e' : '#5b463b'; x.beginPath(); x.moveTo(o, -l / 2); x.quadraticCurveTo(o + m.c * l * .6, 0, o * .3, l / 2); x.stroke(); }
      x.restore();
    }
    // La máquina
    const an_ = .178 * S, al = an_ * ma.height / ma.width; let mx, my, g = 0, z = 1;
    const i = PAS.findIndex(a => q < a.h), a = PAS[i];
    if (i < 0) { const t = su(tr(q, .43, .465)); mx = mez(PAS[3].x, movil ? 1.4 : 1.9, t); my = mez(YB - .03, .75, t); g = t * .5; }
    else {
      const t = tr(q, a.d, a.h); mx = a.x; my = mez(YA + .05, YB - .02, su(Math.min(1, t / .82))); g = (a.x - .49) * .22;
      if (!t) { const o = i ? PAS[i - 1] : null, v = su(tr(q, o ? o.h : 0, a.d)); if (o) { mx = mez(o.x, a.x, v); my = mez(YB - .02, YA + .05, v); g = mez((o.x - .49) * .22, g, v); z = 1 + Math.sin(v * Math.PI) * .09; } else { mx = mez(.12, a.x, v); my = mez(movil ? .86 : .80, YA + .05, v); g = mez(-.42, g, v); } }
      else if (t > .82) z = 1 + tr(t, .82, 1) * .0;
    }
    x.save(); x.translate(X + mx * S, Y + my * S); x.rotate(g); x.scale(z, z); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = S * .035 * D; x.shadowOffsetX = S * .012 * D; x.shadowOffsetY = S * .02 * D; x.drawImage(ma, -an_ / 2, -al * .035, an_, al); x.restore();
  }
  function brochazos(q) { // tres pasadas anchas de esmalte cambian el fondo
    const n = 3, col = '#f3e7e1';
    for (let i = 0; i < n; i++) {
      const t = su(tr(q, .525 + i * .01, .553 + i * .01)); if (!t) continue; const h = H / n, y0 = i * h - 2, dir = i % 2 ? -1 : 1, f = -W * .12 + t * W * 1.3;
      for (const [ad, c] of [[W * .035, '#5f1522'], [0, col]]) {
        const px = v => dir > 0 ? v : W - v, m = 30, bo = Array.from({ length: m + 1 }, (_, j) => { const u = j / m, arc = Math.sqrt(Math.max(0, 1 - Math.abs(u * 2 - 1) ** 5)); return [px(f + ad - W * .10 + W * .06 * arc + (Math.sin(u * 23 + i * 2) * .5 + Math.sin(u * 51 + i) * .3 + Math.sin(u * 97) * .2) * W * .010), y0 + u * (h + 4)]; });
        x.fillStyle = c; x.beginPath(); x.moveTo(px(-10), y0); x.lineTo(...bo[0]); for (let j = 1; j < m; j++) x.quadraticCurveTo(...bo[j], (bo[j][0] + bo[j + 1][0]) / 2, (bo[j][1] + bo[j + 1][1]) / 2); x.lineTo(...bo[m]); x.lineTo(px(-10), y0 + h + 4); x.closePath(); x.fill();
      }
    }
  }
  function unas(q) {
    const en = su(tr(q, .56, .60)), fin = su(tr(q, .93, .965)), w = movil ? Math.min(W * 1.06, H * .58) : Math.min(W * .60, H * 1.12) * (1 - fin * .24), h = w * 560 / 760, X = movil ? (W - w) / 2 : mez(W * .69, W * .60, fin) - w / 2, Y = movil ? H * (H < 720 ? .79 : .765) - h / 2 : H * .55 - h / 2, e = UW / 760;
    uy.globalCompositeOperation = 'source-over'; uy.clearRect(0, 0, UW, UH); uy.fillStyle = '#000'; let br = null;
    UNA.forEach(({ u, d, h: hh }, i) => {
      const t = tr(q, d, hh); if (!t) return; const [cxx, cy, px, py, an_] = u, L = Math.hypot(px - cxx, py - cy), ang = Math.atan2(px - cxx, cy - py), v = su(Math.min(1, t / .8)), f = mez(-14, L + 26, v), s = an_ * .60 * lim(.55 + v * 3, 0, 1.1);
      uy.save(); uy.scale(e, e);
      const li = k => { const a = UNA[k]?.u, b = UNA[k + 1]?.u; if (!a) return [[-40, 600], [-40, -40]]; if (!b) return [[800, 600], [800, -40]]; const xa = (a[0] + b[0]) / 2, ya = (a[1] + b[1]) / 2, xb = (a[2] + b[2]) / 2, yb = (a[3] + b[3]) / 2, en = y => xa + (xb - xa) * (y - ya) / (yb - ya); return [[en(600), 600], [en(-40), -40]]; };
      const [i1, i2] = li(i - 1), [d1, d2] = li(i); uy.beginPath(); uy.moveTo(...i1); uy.lineTo(...i2); uy.lineTo(...d2); uy.lineTo(...d1); uy.clip(); uy.translate(cxx, cy); uy.rotate(ang); uy.beginPath(); uy.moveTo(-s, 22);
      for (let j = 0; j <= 20; j++) { const k = j / 20 * 2 - 1; uy.lineTo(k * s, Math.min(20, -f + (k * k) * 26 + Math.sin(j * 1.9) * 1.6 + Math.sin(j * .8) * 1.8)); }
      uy.lineTo(s, 22); uy.closePath(); uy.fill(); uy.restore();
      if (t < 1) br = { x: cxx + Math.sin(ang) * f, y: cy - Math.cos(ang) * f, g: ang };
    });
    ux.globalCompositeOperation = 'source-over'; ux.clearRect(0, 0, UW, UH); ux.drawImage(ua, 0, 0, UW, UH); 
    uy.globalCompositeOperation = 'source-in'; uy.drawImage(ud, 0, 0, UW, UH); ux.drawImage(ut, 0, 0);
    x.globalAlpha = en * (movil ? 1 - fin * .75 : 1); x.drawImage(uc, X, Y + (1 - en) * H * .05, w, h);
    // El pincel: entre uña y uña se levanta y vuelve a bajar
    if (!br) { const i = UNA.findIndex(a => q < a.d), pos = (a, f) => { const [c1, c2, p1, p2] = a.u; return [mez(c1, p1, f), mez(c2, p2, f)]; };
      if (i < 0) { const t = su(tr(q, .93, .955)), [a, b] = pos(UNA[4], 1.1); br = { x: a + t * 260, y: b - t * 520, g: .2 }; }
      else { const [b1, b2] = pos(UNA[i], -.05), v = su(tr(q, i ? UNA[i - 1].h : .60, UNA[i].d)), [a1, a2] = i ? pos(UNA[i - 1], 1.1) : movil ? [b1 + 760, b2 - 60] : [b1 + 120, b2 - 460]; br = { x: mez(a1, b1, v), y: mez(a2, b2, v) - Math.sin(v * Math.PI) * 30, g: 0 }; } }
    const k = w / 760, bw = (movil ? (H < 720 ? 46 : 64) : 74) * k, bh = bw * pi.height / pi.width; x.globalAlpha = q > .598 ? 1 : 0;
    x.save(); x.translate(X + br.x * k, Y + br.y * k); x.rotate(.30 + br.g * .5); x.shadowColor = 'rgba(80,40,36,.38)'; x.shadowBlur = 20 * k * D; x.shadowOffsetX = 16 * k * D; x.shadowOffsetY = 18 * k * D; x.drawImage(pi, -bw / 2, -bh, bw, bh); x.restore(); x.globalAlpha = 1;
  }
  function textos(q) {
    for (const s of pasos) { const d = +s.dataset.d, h = +s.dataset.h, o = d ? tr(q, d - .002, d + .011) : 1, f = h > 1 ? 1 : 1 - tr(q, h, h + .010), v = o * f; s.style.opacity = v; s.style.visibility = v > .02 ? 'visible' : 'hidden'; s.style.pointerEvents = v > .6 ? '' : 'none'; }
    for (const e of tel) { const c = e.dataset.t === 'c', a = su(c ? tr(q, .445, .48) : tr(q, .94, .975)), b = c ? su(tr(q, .512, .53)) : 0; e.style.visibility = a && b < 1 ? 'visible' : 'hidden'; e.style.transform = movil ? `translateY(${(1 - a + b) * 80}vh)` : `translateY(calc(-50% + ${(1 - a + b * -1) * 100}vh))`; }
    hd.classList.toggle('cl', q > .537); const e = $('.pr', hd), u = q > .537 ? 'comprar?t=glow' : 'comprar'; if (e && e.getAttribute('href') !== u) e.setAttribute('href', u);
  }
  function pintar() {
    x.setTransform(D, 0, 0, D, 0, 0); x.fillStyle = '#08090b'; x.fillRect(0, 0, W, H);
    if (p < .565) { corte(p); if (p > .52) { brochazos(p); } } else { x.fillStyle = '#f3e7e1'; x.fillRect(0, 0, W, H); }
    if (p < .58 && p >= .565) brochazos(p); if (p >= .56) unas(p); textos(p);
  }
  const avance = () => lim(-rec.getBoundingClientRect().top / (rec.offsetHeight - H));
  function cuadro() { const dif = meta - p; if (p < 0 || Math.abs(dif) < .00008) { p = meta; pintar(); corre = 0; return; } p += dif * .16; pintar(); corre = requestAnimationFrame(cuadro); }
  function pedir() { meta = avance(); hd.classList.toggle('fu', rec.getBoundingClientRect().bottom < 60); if (!corre) corre = requestAnimationFrame(cuadro); }
  $$('[data-ir]').forEach(b => b.onclick = () => scrollTo({ top: rec.offsetTop + b.dataset.ir * (rec.offsetHeight - H), behavior: 'instant' }));
  addEventListener('scroll', pedir, { passive: true }); addEventListener('resize', () => { if (cua.clientWidth !== W || Math.abs(cua.clientHeight - H) > 1) medir(); }); medir();
  if (location.hash) $(location.hash)?.scrollIntoView();
}
// Sin movimiento, los botones llevan a la parte de cada rubro
$$('[data-ir]').forEach((b, i) => b.onclick = () => $$('.pa.' + (i ? 'gl' : 'cu'))[i ? 0 : 1].scrollIntoView());
if (!quieto) partir().catch(() => document.body.classList.add('quieto'));
