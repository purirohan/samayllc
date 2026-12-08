/* DeftKey site: small looping demos beside the highlights. No libraries, no network.
   Each demo runs only while it's on screen; with Reduce Motion on, each shows one still frame. */
(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

  /* Calls `loop(sleep)` over and over while `root` is on screen. `sleep` also waits out any
     time the demo is scrolled away or the tab is hidden. */
  function whileVisible(root, loop) {
    let inView = false, wake = null;
    const on = () => inView && !document.hidden;
    const check = () => { if (on() && wake) { const w = wake; wake = null; w(); } };
    new IntersectionObserver(e => { inView = e[0].isIntersecting; check(); }, { threshold: 0.25 }).observe(root);
    document.addEventListener('visibilitychange', check);
    const hold = () => (on() ? Promise.resolve() : new Promise(r => { wake = r; }));
    const sleep = ms => new Promise(r => setTimeout(r, ms)).then(hold);
    (async () => { await hold(); for (;;) await loop(sleep); })();
  }

  /* An iPhone-style keyboard (dark). Returns the letter keys by character, plus space. */
  function keyboard(host) {
    const keys = {};
    const key = (label, cls, ch) => {
      const k = el('span', 'k' + (cls ? ' ' + cls : ''), label);
      k.dataset.c = label;
      if (ch) keys[ch] = k;
      return k;
    };
    ROWS.forEach((r, i) => {
      const row = el('div', 'kr');
      if (i === 2) row.append(key('⇧', 'fn side shift'));
      for (const c of r) row.append(key(c, '', c));
      if (i === 2) row.append(key('⌫', 'fn side del'));
      host.append(row);
    });
    const last = el('div', 'kr');
    last.append(key('123', 'fn small'), key('☺︎', 'fn small'), key('space', 'space', ' '), key('return', 'fn ret'));
    host.append(last);
    return keys;
  }

  /* The bar above the keys: three words, or one or two buttons / a note across it. */
  function bar(host) {
    host.append(el('span', 'logo', 'd'));
    const slots = [0, 1, 2].map(() => host.appendChild(el('span', 's')));
    const acts = host.appendChild(el('span', 'acts'));
    return {
      words(w, hi = -1) {
        host.classList.remove('action');
        slots.forEach((s, i) => { s.textContent = w[i] || ''; s.classList.toggle('hi', i === hi); });
      },
      action(items) {
        host.classList.add('action');
        acts.replaceChildren(...items.map(t => el('span', t.note ? 'a note' : 'a', t.text)));
        return [...acts.children];
      },
      slot: i => slots[i],
    };
  }

  /* A finger tap (or hold) on an element inside `root`. */
  function tap(root, target, hold = false) {
    const r = root.getBoundingClientRect(), t = target.getBoundingClientRect();
    const dot = el('span', hold ? 'touch hold' : 'touch');
    dot.style.left = t.left - r.left + t.width / 2 + 'px';
    dot.style.top = t.top - r.top + t.height / 2 + 'px';
    root.append(dot);
    target.classList.add('pressed');
    setTimeout(() => target.classList.remove('pressed'), hold ? 700 : 220);
    setTimeout(() => dot.remove(), hold ? 1000 : 600);
  }

  function press(k, ms = 110) {
    if (!k) return;
    k.classList.add('down');
    setTimeout(() => k.classList.remove('down'), ms);
  }

  /* ---------- 1. No lag: the same taps, DeftKey beside a keyboard that lags ---------- */

  function demoFast(root) {
    const [fast, slow] = [...root.querySelectorAll('.lane .ftext')];
    const keys = keyboard($('.kb-keys', root)), b = bar($('.bar', root));
    const line = [
      ['On', ['I', 'On', 'Be']], ['my', ['my', 'the', 'it']], ['way,', ['way', 'own', 'phone']],
      ['save', ['save', 'see', 'grab']], ['me', ['me', 'us', 'a']], ['a', ['a', 'the', 'my']],
      ['seat', ['seat', 'spot', 'plate']],
    ];
    const all = line.map(w => w[0]).join(' ');
    if (reduce) { fast.textContent = all; slow.textContent = all.slice(0, 12); b.words(['🙏', 'thanks', 'please']); return; }
    // The laggy one shows each letter ~0.4 s late, and only redraws in clumps.
    let due = '', ticker = 0;
    const draw = () => { slow.textContent += due; due = ''; ticker = 0; };
    const later = c => setTimeout(() => { due += c; ticker ||= setTimeout(draw, 190 + Math.random() * 150); }, 420);
    whileVisible(root, async sleep => {
      fast.textContent = slow.textContent = ''; due = '';
      b.words(['I', 'The', 'On']);
      await sleep(700);
      for (const [w, sug] of line) {
        for (let i = 0; i < w.length; i++) {
          const c = w[i];
          press(keys[c.toLowerCase()]);
          fast.textContent += c; later(c);
          const part = w.slice(0, i + 1).replace(',', '');
          b.words(i === 0 ? sug : [part === sug[1] ? sug[0] : part, sug[1], sug[2]]);
          await sleep(90 + Math.random() * 50);
        }
        press(keys[' ']);
        fast.textContent += ' '; later(' ');
        b.words(['the', 'a', 'and']);
        await sleep(130);
      }
      b.words(['🙏', 'thanks', 'please']);
      await sleep(3100);
    });
  }

  /* ---------- 2. Autocorrect that learns you ---------- */

  function demoLearn(root) {
    const text = $('.ftext', root), keysHost = $('.kb-keys', root), keys = keyboard(keysHost);
    const b = bar($('.bar', root)), tag = $('.tag', root), dots = el('span', 'dots');
    keysHost.append(dots);
    const words = [
      { t: 'omw', sug: ['omw', 'own', 'one'], tag: 'Your slang stays as you type it' },
      { t: 'tell', sug: ['tell', 'tells', 'yell'] },
      { t: 'Siobahn', fix: 'Siobhan', sug: ['“Siobahn”', 'Siobhan', 'Siobhan’s'], tag: 'Names from your contacts and messages' },
      { t: 'teh', fix: 'the', sug: ['“teh”', 'the', 'tech'], tag: 'Typos fixed as you type' },
      { t: 'plan', sug: ['plan', 'plans', 'place'], tag: 'Tuned to where your thumbs land' },
    ];
    const showTag = s => { tag.textContent = s; tag.classList.add('on'); };
    // Where this thumb lands: a little low and to the right of each key's center.
    const dot = k => {
      const d = el('span', 'tapdot');
      d.style.left = k.offsetLeft + k.offsetWidth * (0.62 + (Math.random() - 0.5) * 0.3) + 'px';
      d.style.top = k.offsetTop + k.offsetHeight * (0.66 + (Math.random() - 0.5) * 0.3) + 'px';
      dots.append(d);
      setTimeout(() => d.remove(), 6000);
    };
    if (reduce) {
      text.innerHTML = 'omw, tell <span class="w fixed">Siobhan</span> <span class="w fixed">the</span> plan';
      b.words(['and', 'at', 'for']);
      showTag('Names from your contacts and messages');
      return;
    }
    whileVisible(root, async sleep => {
      text.replaceChildren();
      tag.classList.remove('on');
      b.words(['I', 'Hey', 'On']);
      await sleep(800);
      for (const w of words) {
        const span = text.appendChild(el('span', 'w'));
        for (let i = 0; i < w.t.length; i++) {
          const k = keys[w.t[i].toLowerCase()];
          press(k); dot(k);
          span.textContent += w.t[i];
          const last = i === w.t.length - 1;
          b.words(i < 1 ? ['I', 'the', 'a'] : last ? w.sug : [span.textContent, w.sug[1], w.sug[2]], last && w.fix ? 1 : -1);
          await sleep(95 + Math.random() * 60);
        }
        if (w.t === 'omw') { span.textContent += ','; }
        await sleep(160);
        press(keys[' ']);
        if (w.fix) { span.textContent = w.fix; span.classList.add('fixed'); }
        text.append(' ');
        b.words(['the', 'and', 'to']);
        if (w.tag) { tag.classList.remove('on'); await sleep(60); showTag(w.tag); await sleep(w.fix ? 1500 : 1100); }
        else await sleep(140);
      }
      await sleep(2200);
    });
  }

  /* ---------- 3. Swipe styles: the same physics as the keyboard, in a canvas ---------- */

  function demoSwipe(root) {
    const canvas = $('canvas', root), g = canvas.getContext('2d');
    const chips = [...root.querySelectorAll('.chip')], caption = $('.swipe-caption', root), word = $('.swipe-word', root);
    const names = chips.map(c => c.dataset.style);
    let style = 0, picked = false;

    let W = 0, H = 0, P = 40, U = 1, keys = [], nb = [], cx = 0, cy = 0, hw = 1, hh = 1, letterW = 36;
    function layout() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = canvas.clientWidth || 360;
      const pad = W * 0.014, gap = W * 0.015;
      P = (W - 2 * pad + gap) / 10;
      U = P / 40;                                    // the app's numbers are in points, pitch ≈ 40
      const kw = P - gap, kh = kw * 1.32, rg = kw * 0.34, top = kw * 0.45;
      letterW = kw;
      H = Math.round(top * 2 + kh * 4 + rg * 3);
      canvas.style.height = H + 'px';
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      keys = [];
      const add = (label, x, y, w, letter) => keys.push({ label, x, y, w, h: kh, letter, z: 1, zv: 0, tz: 1, ox: 0, oy: 0, vx: 0, vy: 0, tx: 0, ty: 0, fh: 0, fv: 0 });
      let y = top;
      ROWS.forEach((r, i) => {
        const x0 = pad + (10 - r.length) * P / 2;
        if (i === 2) add('⇧', pad, y, kw * 1.32, false);
        [...r].forEach((c, j) => add(c, x0 + j * P, y, kw, true));
        if (i === 2) add('⌫', W - pad - kw * 1.32, y, kw * 1.32, false);
        y += kh + rg;
      });
      const small = kw * 1.32, ret = kw * 2.5;
      add('123', pad, y, small, false);
      add('☺︎', pad + small + gap, y, small, false);
      add('space', pad + 2 * (small + gap), y, W - 2 * pad - 2 * (small + gap) - ret - gap, false);
      add('return', W - pad - ret, y, ret, false);
      // Keys that touch (for Flex), like the keyboard's own lattice.
      const ex = gap * 1.5 + 1, ey = rg * 1.5 + 1;
      nb = keys.map((a, i) => keys.flatMap((k, j) => j !== i && a.x - ex < k.x + k.w && k.x < a.x + a.w + ex && a.y - ey < k.y + k.h && k.y < a.y + a.h + ey ? [j] : []));
      cx = W / 2; cy = H / 2; hw = W / 2; hh = H / 2;
      buildPath();
    }

    // The finger's path for "hello": h, e, l (a short stop), o — a smooth curve through them.
    let path = [], pathLen = 0;
    function buildPath() {
      const c = ch => { const k = keys.find(k => k.label === ch); return [k.x + k.w / 2, k.y + k.h / 2]; };
      const pts = [c('h'), c('e'), c('l'), c('l'), c('o')];
      path = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
        for (let s = 0; s < 1; s += 0.04) {
          const t = s, t2 = t * t, t3 = t2 * t;
          const f = (a, b, c2, d) => 0.5 * (2 * b + (-a + c2) * t + (2 * a - 5 * b + 4 * c2 - d) * t2 + (-a + 3 * b - 3 * c2 + d) * t3);
          path.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
        }
      }
      path.push(pts[pts.length - 1]);
      let L = 0;
      path = path.map((p, i) => { if (i) L += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]); return [p[0], p[1], L]; });
      pathLen = L;
    }
    function at(d) {
      let i = 1;
      while (i < path.length - 1 && path[i][2] < d) i++;
      const a = path[i - 1], b2 = path[i], s = (d - a[2]) / Math.max(1e-6, b2[2] - a[2]);
      return [a[0] + (b2[0] - a[0]) * s, a[1] + (b2[1] - a[1]) * s];
    }

    // Swipe state
    let t0 = 0, finger = null, fv = [0, 0], comet = [], rings = [], crest = null, under = -1, edge = -1, marks = [];
    let plate = [0, 0, 0, 0], pv = [0, 0, 0, 0], dimple = new Map();
    const speed = () => 11 * P;                      // points per second along the path

    function reset() {
      for (const k of keys) Object.assign(k, { z: 1, zv: 0, tz: 1, ox: 0, oy: 0, vx: 0, vy: 0, tx: 0, ty: 0, fh: 0, fv: 0 });
      plate = [0, 0, 0, 0]; pv = [0, 0, 0, 0]; dimple.clear(); comet = []; rings = []; crest = null; under = -1; edge = -1; marks = [];
      finger = null; t0 = performance.now(); word.classList.remove('on');
    }
    function select(i) {
      style = i;
      chips.forEach((c, j) => c.setAttribute('aria-pressed', String(j === i)));
      caption.textContent = chips[i].dataset.blurb;
      reset();
    }
    chips.forEach((c, i) => c.addEventListener('click', () => { picked = true; select(i); }));

    const hit = (k, p, m = 0) => p[0] >= k.x - m && p[0] <= k.x + k.w + m && p[1] >= k.y - m && p[1] <= k.y + k.h + m;
    function crested(p) {
      let now = under >= 0 && hit(keys[under], p, 4 * U) ? under : keys.findIndex(k => k.letter && hit(k, p));
      under = now;
      const dist = i => Math.hypot(p[0] - keys[i].x - keys[i].w / 2, p[1] - keys[i].y - keys[i].h / 2);
      if (crest && crest.k !== now) {           // left a key before the finger turned away from it
        const c = crest;
        crest = now >= 0 ? { k: now, best: dist(now), fired: false } : null;
        return c.fired ? -1 : c.k;
      }
      if (now < 0) return -1;
      if (!crest) { crest = { k: now, best: dist(now), fired: false }; return -1; }
      const d = dist(now);
      if (d < crest.best) { crest.best = d; return -1; }
      if (crest.fired || d <= crest.best + 2 * U) return -1;
      crest.fired = true;
      return now;
    }
    function pop(i) {
      dimple.set(i, 1.1);
      const k = keys[i];
      k.tz = 0.9; k.zv -= 2.5;
      const r = P * 1.7;
      keys.forEach((o, j) => {
        if (j === i || !o.letter) return;
        const d = Math.hypot(o.x - k.x, o.y - k.y);
        if (d < r) o.zv += 0.9 * (1 - d / r);
      });
    }

    // Directional haptics, as in the app: off a key, a soft drop; onto the next, a crisp catch on
    // its near edge, firmer going up a row. Each shows as a mark on the edge where it plays.
    function edges(f, now) {
      const at = keys.findIndex(k => k.letter && f[0] >= k.x && f[0] <= k.x + k.w && f[1] >= k.y && f[1] <= k.y + k.h);
      if (at === edge) return;
      const across = Math.abs(fv[1]) <= Math.abs(fv[0]) * 0.6, up = fv[1] < 0;
      const side = (into) => across ? ((fv[0] > 0) === into ? 'l' : 'r') : (up === into ? 'b' : 't');
      if (edge >= 0) marks.push({ k: edge, side: side(false), catch: false, s: 1, t: now });
      if (at >= 0) marks.push({ k: at, side: side(true), catch: true, s: across ? 0.7 : up ? 0.9 : 0.5, t: now });
      edge = at;
    }

    function aim(f) {
      const name = names[style];
      if (name === 'elastic') {                     // rubber bands: lean toward the finger; the key under it grows
        const radius = P * 2.2;
        for (const k of keys) {
          k.tz = 1; k.tx = 0; k.ty = 0;
          if (!k.letter || !f) continue;
          const ex = f[0] - k.x - k.w / 2, ey = f[1] - k.y - k.h / 2, d = Math.hypot(ex, ey), on = hit(k, f);
          if (d >= radius && !on) continue;
          const t = Math.max(0, 1 - d / radius), gg = on ? Math.max(0.55, 0.5 * t * t) : 0.5 * t * t;
          k.tz = on ? 1.2 : 1; k.tx = ex * gg; k.ty = ey * gg;
        }
        return;
      }
      if (name === 'terrain' || name === 'keycaps') {
        const s = P * (name === 'terrain' ? 1.3 : 0.62), cut = s * (name === 'terrain' ? 2.5 : 2.6);
        const sp = Math.hypot(fv[0], fv[1]), lean = Math.min(1, sp / (500 * U)) * 3.5 * U / Math.max(sp, 1);
        for (const k of keys) {
          if (!k.letter || !f) { k.tz = 1; k.tx = 0; k.ty = 0; continue; }
          const ex = k.x + k.w / 2 - f[0], ey = k.y + k.h / 2 - f[1], d2 = ex * ex + ey * ey;
          if (d2 >= cut * cut) { k.tz = 1; k.tx = 0; k.ty = 0; continue; }
          const q = Math.exp(-d2 / (2 * s * s));
          if (name === 'terrain') { k.tz = 1 + 0.3 * q; k.tx = 0; k.ty = -5 * U * q; }
          else { k.tz = 1 - 0.1 * q; k.tx = fv[0] * lean * q; k.ty = fv[1] * lean * q + 1.5 * U * q; }
        }
      }
    }

    function stepSprings(dt, stiff, zeta) {
      const damp = 2 * zeta * Math.sqrt(stiff), n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
      for (const k of keys) for (let s = 0; s < n; s++) {
        k.vx += (stiff * (k.tx - k.ox) - damp * k.vx) * h; k.vy += (stiff * (k.ty - k.oy) - damp * k.vy) * h;
        k.ox += k.vx * h; k.oy += k.vy * h;
        k.zv += (stiff * (k.tz - k.z) - damp * k.zv) * h; k.z += k.zv * h;
      }
    }
    function stepFlex(dt, f) {
      const n = keys.length, sp = P * 0.7;
      const gg = keys.map(k => f ? Math.exp(-((k.x + k.w / 2 - f[0]) ** 2 + (k.y + k.h / 2 - f[1]) ** 2) / (2 * sp * sp)) : 0);
      const mean = gg.reduce((a, b) => a + b, 0) / n;
      const [k0, kc, c, cc, push] = [90, 300, 7, 5, 800];
      const steps = Math.max(1, Math.ceil(dt * 240)), h = dt / steps, acc = new Array(n);
      for (let s = 0; s < steps; s++) {
        for (let i = 0; i < n; i++) {
          let a = -k0 * keys[i].fh - c * keys[i].fv - push * (gg[i] - mean);
          for (const j of nb[i]) a += kc * (keys[j].fh - keys[i].fh) + cc * (keys[j].fv - keys[i].fv);
          acc[i] = a;
        }
        for (let i = 0; i < n; i++) { keys[i].fv += acc[i] * h; keys[i].fh += keys[i].fv * h; }
      }
      for (const k of keys) {
        const amp = Math.min(1, letterW / k.w) * k.fh;
        k.z = 1 + 0.12 * amp; k.ox = 0; k.oy = -2 * U * amp;
      }
    }
    function stepRaft(dt, f) {
      const goal = f ? [0.35, 0.9 * (f[0] - cx) / hw, 0.9 * (f[1] - cy) / hh, 1] : [0, 0, 0, 0];
      const steps = Math.max(1, Math.ceil(dt * 240)), h = dt / steps;
      for (let s = 0; s < steps; s++) for (let i = 0; i < 4; i++) {
        const kk = i === 3 ? 360 : 60, z = i === 3 ? 0.45 : 0.3;
        pv[i] += (kk * (goal[i] - plate[i]) - 2 * z * Math.sqrt(kk) * pv[i]) * h;
        plate[i] += pv[i] * h;
      }
      const sd = P * 0.55;
      for (const k of keys) {
        const kx = k.x + k.w / 2, ky = k.y + k.h / 2;
        const d2 = f ? (kx - f[0]) ** 2 + (ky - f[1]) ** 2 : 1e9;
        const up = -(plate[0] + plate[1] * (kx - cx) / hw + plate[2] * (ky - cy) / hh) - plate[3] * 0.9 * Math.exp(-d2 / (2 * sd * sd));
        k.z = 1 + 0.07 * up; k.ox = (kx - cx) * 0.03 * up; k.oy = (ky - cy) * 0.03 * up;
      }
    }

    function rr(x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
    function draw(now) {
      g.clearRect(0, 0, W, H);
      g.fillStyle = '#2B2B2E'; rr(0, 0, W, H, 14 * U); g.fill();
      const order = keys.map((k, i) => i).sort((a, b) => keys[a].z - keys[b].z);
      for (const i of order) {
        const k = keys[i], z = Math.min(1.4, Math.max(names[style] === 'elastic' ? 1 : 0.82, k.z));
        const w = k.w * z, h = k.h * z, x = k.x + k.w / 2 - w / 2 + k.ox, y = k.y + k.h / 2 - h / 2 + k.oy, r = 5 * U * z;
        const lift = Math.min(1, Math.max(0, (z - 1) / 0.25)), sink = Math.min(1, Math.max(0, (1 - z) / 0.1));
        if (lift > 0.01) {
          g.fillStyle = `rgba(0,0,0,${0.18 * lift})`; rr(x - 2 * lift, y + (2 + 9 * lift) * U, w + 4 * lift, h, r + 2); g.fill();
          g.fillStyle = `rgba(0,0,0,${0.12 + 0.18 * lift})`; rr(x, y + (1 + 4 * lift) * U, w, h, r); g.fill();
        } else if (sink < 0.3) {
          g.fillStyle = 'rgba(0,0,0,0.35)'; rr(x, y + 1.2 * U, w, h, r); g.fill();
        }
        g.fillStyle = k.letter ? '#68686D' : '#47474B'; rr(x, y, w, h, r); g.fill();
        if (sink > 0) { g.fillStyle = `rgba(0,0,0,${0.22 * sink})`; rr(x, y, w, h, r); g.fill(); }
        for (const m of marks) {
          if (m.k !== i) continue;
          const age = (now - m.t) / 420, a = (1 - age) * (m.catch ? 0.95 : 0.45);
          g.strokeStyle = m.catch ? `rgba(204,255,41,${a})` : `rgba(255,255,255,${a})`;
          g.lineWidth = (m.catch ? 1.5 + 3 * m.s : 1.5) * U; g.lineCap = 'round';
          const inset = r * 0.9;
          g.beginPath();
          if (m.side === 'l') { g.moveTo(x + 1, y + inset); g.lineTo(x + 1, y + h - inset); }
          else if (m.side === 'r') { g.moveTo(x + w - 1, y + inset); g.lineTo(x + w - 1, y + h - inset); }
          else if (m.side === 't') { g.moveTo(x + inset, y + 1); g.lineTo(x + w - inset, y + 1); }
          else { g.moveTo(x + inset, y + h - 1); g.lineTo(x + w - inset, y + h - 1); }
          g.stroke();
        }
        g.fillStyle = '#fff';
        g.font = `${k.letter ? 400 : 400} ${(k.letter ? 19 : k.label.length > 1 ? 12 : 16) * U * z}px -apple-system, system-ui, sans-serif`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(k.label, x + w / 2, y + h / 2 + (k.letter ? -1 : 0) * U);
      }
      marks = marks.filter(m => now - m.t < 420);
      // Bubble Wrap's pops: a faint ring where each one played.
      rings = rings.filter(r => now - r.t < 380);
      for (const r of rings) {
        const s = (now - r.t) / 380;
        g.strokeStyle = `rgba(204,255,41,${0.55 * (1 - s)})`; g.lineWidth = 2 * U;
        g.beginPath(); g.arc(r.x, r.y, P * (0.25 + 0.5 * s), 0, Math.PI * 2); g.stroke();
      }
      // The comet trail: the last third of a second of the finger, thinning with age.
      comet = comet.filter(c => now - c.t < 320);
      if (comet.length) {
        g.strokeStyle = 'rgba(10,132,255,0.6)'; g.lineCap = 'round';
        for (let i = 1; i < comet.length; i++) {
          const a = comet[i - 1], b2 = comet[i], age = (now - b2.t) / 320;
          g.lineWidth = Math.max(0.5, 7 * U * (1 - age)); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b2.x, b2.y); g.stroke();
        }
        if (finger) { g.fillStyle = 'rgba(10,132,255,0.6)'; g.beginPath(); g.arc(finger[0], finger[1], 3.5 * U, 0, Math.PI * 2); g.fill(); }
      }
    }

    // One loop: swipe (about 1.2 s), lift, let it settle, show the word, next style.
    let last = 0, running = false, raf = 0;
    function frame(now) {
      raf = 0;
      if (!running) return;
      const dt = Math.min(1 / 30, (now - last) / 1000 || 0); last = now;
      const el2 = (now - t0) / 1000, lead = 0.35, dur = pathLen / speed();
      const name = names[style];
      let f = null;
      if (el2 > lead && el2 < lead + dur) {
        f = at((el2 - lead) * speed());
        if (finger) { const a = Math.min(1, dt / 0.05); fv = [fv[0] + ((f[0] - finger[0]) / dt - fv[0]) * a, fv[1] + ((f[1] - finger[1]) / dt - fv[1]) * a]; }
        finger = f;
        comet.push({ x: f[0], y: f[1], t: now });
        if (name === 'bubble') {                   // Bubble Wrap pops at the top of each key instead
          const k = crested(f);
          if (k >= 0) { rings.push({ x: keys[k].x + keys[k].w / 2, y: keys[k].y + keys[k].h / 2, t: now }); pop(k); }
        } else edges(f, now);
      } else if (finger) {
        finger = null; fv = [0, 0]; crest = null; under = -1; edge = -1;
        word.classList.add('on');
      }
      aim(f);
      if (name === 'flex') stepFlex(dt, f);
      else if (name === 'raft') stepRaft(dt, f);
      else {
        for (const [i, left] of dimple) {
          if (left - dt > 0) { dimple.set(i, left - dt); continue; }
          dimple.delete(i); keys[i].tz = 1; keys[i].zv += 2;
        }
        for (const [i] of dimple) keys[i].tz = 0.9;
        const [st, ze] = name === 'elastic' ? [520, 0.55] : name === 'keycaps' ? [700, 0.28] : name === 'bubble' ? [800, 0.3] : [240, 0.5];
        stepSprings(dt, st, ze);
      }
      draw(now);
      if (el2 > lead + dur + 2.2) {
        if (!picked) select((style + 1) % names.length); else reset();
      }
      raf = requestAnimationFrame(frame);
    }

    layout();
    select(0);
    new ResizeObserver(() => { const w = canvas.clientWidth; if (w && Math.abs(w - W) > 1) { layout(); if (!running) still(); } }).observe(canvas);
    function still() {                                    // Reduce Motion: one frame, mid-swipe
      const f = at(pathLen * 0.45);
      finger = null; aim(f);
      for (const k of keys) { k.z = k.tz; k.ox = k.tx; k.oy = k.ty; }
      for (let d = 0; d <= pathLen * 0.45; d += P * 0.3) { const p = at(d); comet.push({ x: p[0], y: p[1], t: performance.now() }); }
      draw(performance.now());
    }
    if (reduce) { chips.forEach((c, i) => c.addEventListener('click', () => { select(i); still(); })); still(); return; }
    let inView = false;
    const sync = () => {
      const want = inView && !document.hidden;
      if (want && !running) { running = true; last = performance.now(); t0 = last; reset(); raf = requestAnimationFrame(frame); }
      if (!want) { running = false; if (raf) cancelAnimationFrame(raf), raf = 0; }
    };
    new IntersectionObserver(e => { inView = e[0].isIntersecting; sync(); }, { threshold: 0.25 }).observe(root);
    document.addEventListener('visibilitychange', sync);
  }

  /* ---------- 4. Go back to an earlier copy ---------- */

  function demoBack(root) {
    const b = bar($('.bar', root)), nodes = [...root.querySelectorAll('.tl-node')], ring = $('.tl-ring', root);
    const sheet = $('.sheet', root), opt = $('.sheet .opt', root), undo = $('.undo', root), track = $('.tl-track', root);
    const monthAgo = new Date(); monthAgo.setMonth(monthAgo.getMonth() - 1);
    const date = monthAgo.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const placeRing = i => { const n = nodes[i]; ring.style.left = n.offsetLeft + n.offsetWidth / 2 + 'px'; };
    const end = () => {
      placeRing(2); track.classList.add('back'); undo.classList.add('on');
      b.action([{ text: 'Back to what it knew on ' + date, note: true }]);
    };
    if (reduce) { requestAnimationFrame(end); return; }
    whileVisible(root, async sleep => {
      track.classList.remove('back'); undo.classList.remove('on'); sheet.classList.remove('on');
      placeRing(3);
      b.words(['bruhhh', 'lmaooo', 'yesss']);
      await sleep(1700);
      sheet.classList.add('on');
      await sleep(900);
      tap(root, opt);
      await sleep(350);
      sheet.classList.remove('on');
      await sleep(250);
      track.classList.add('back');
      placeRing(2);
      await sleep(900);
      b.action([{ text: 'Back to what it knew on ' + date, note: true }]);
      await sleep(1800);
      b.words(['the', 'I', 'and']);
      undo.classList.add('on');
      await sleep(2600);
    });
  }

  /* ---------- 5. You decide: learn a selected word, stop a correction, hide a suggestion ---------- */

  function demoControl(root) {
    const text = $('.ftext', root), b = bar($('.bar', root)), cap = $('.ctl-caption', root);
    const say = s => { cap.classList.remove('on'); void cap.offsetWidth; cap.textContent = s; cap.classList.add('on'); };
    const sel = w => `<span class="sel">${w}</span>`;
    if (reduce) {
      text.innerHTML = 'Dinner at ' + sel('Nopalito') + ' tonight?';
      b.action([{ text: 'Learn “Nopalito”' }, { text: 'Never suggest' }]);
      say('Select a word: learn it or hide it');
      return;
    }
    whileVisible(root, async sleep => {
      // Select a word → Learn
      text.innerHTML = 'Dinner at Nopalito tonight?';
      b.words(['I', 'The', 'We']);
      say('Select a word: learn it or hide it');
      await sleep(900);
      text.innerHTML = 'Dinner at ' + sel('Nopalito') + ' tonight?';
      let btns = b.action([{ text: 'Learn “Nopalito”' }, { text: 'Never suggest' }]);
      await sleep(1500);
      tap(root, btns[0]);
      await sleep(250);
      b.action([{ text: 'Got it. DeftKey learned “Nopalito”.', note: true }]);
      await sleep(2000);

      // Undo a correction → Stop correcting
      say('Undo once, stop it for good');
      text.innerHTML = 'I’m <span class="w fixed">going</span> be late';
      b.words(['to', 'a', 'and']);
      await sleep(1300);
      text.innerHTML = 'I’m gonna be late';
      btns = b.action([{ text: 'Stop correcting “gonna”' }]);
      await sleep(1300);
      tap(root, btns[0]);
      await sleep(250);
      b.action([{ text: 'Got it. “gonna” stays as typed.', note: true }]);
      await sleep(2000);

      // Hold a suggestion → Never suggest
      say('Hold a suggestion to hide it');
      text.innerHTML = 'What the duck';
      b.words(['“duck”', 'ducking', 'ducks'], 1);
      await sleep(1100);
      tap(root, b.slot(1), true);
      await sleep(700);
      btns = b.action([{ text: 'Never suggest “ducking”' }]);
      await sleep(1100);
      tap(root, btns[0]);
      await sleep(250);
      b.action([{ text: 'Got it. “ducking” won’t be suggested.', note: true }]);
      await sleep(2200);
    });
  }

  const demos = { fast: demoFast, learn: demoLearn, swipe: demoSwipe, back: demoBack, control: demoControl };
  document.querySelectorAll('[data-demo]').forEach(r => demos[r.dataset.demo]?.(r));
})();
