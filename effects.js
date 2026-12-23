// Visual effects, all decoration: the page is complete without this file.
// Adapted to plain JavaScript from React Bits (https://reactbits.dev): Threads, DecryptedText, CountUp, ScrollStack.
// Copyright (c) 2026 David Haz, MIT + Commons Clause. Full text in licenses/react-bits.txt.

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp01 = (v) => Math.min(1, Math.max(0, v));

// ---------- Threads: WebGL lines behind the hero ----------
(function threads() {
  const box = document.querySelector('.threads');
  const button = document.querySelector('.motion-btn');
  if (!box) return;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return;
  const LINE_VERTEX = `#version 300 es
precision highp float;
in vec2 aPoint;
uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uFrame;
uniform float uAmplitude;
uniform float uDistance;
uniform vec2 uMouse;
uniform float uCount;
uniform float uThickness;
uniform float uSoftness;
uniform float uWaves;
uniform float uSplit;
uniform float uFray;
uniform float uSeed;
uniform vec2 uTurn;
uniform vec4 uPart;
uniform float uTaper;
out float vEdge;
out float vBand;
out float vDraw;
out float vAlpha;
out float vIndex;

float Perlin2D(vec2 P) {
  vec2 Pi = floor(P);
  vec4 Pf_Pfmin1 = P.xyxy - vec4(Pi, Pi + 1.0);
  vec4 Pt = vec4(Pi.xy, Pi.xy + 1.0);
  Pt = Pt - floor(Pt * (1.0 / 71.0)) * 71.0;
  Pt += vec2(26.0, 161.0).xyxy;
  Pt *= Pt;
  Pt = Pt.xzxz * Pt.yyww;
  vec4 hash_x = fract(Pt * (1.0 / 951.135664));
  vec4 hash_y = fract(Pt * (1.0 / 642.949883));
  vec4 grad_x = hash_x - 0.49999;
  vec4 grad_y = hash_y - 0.49999;
  vec4 grad_results = inversesqrt(grad_x * grad_x + grad_y * grad_y) * (grad_x * Pf_Pfmin1.xzxz + grad_y * Pf_Pfmin1.yyww);
  grad_results *= 1.4142135623730950;
  vec2 blend = Pf_Pfmin1.xy * Pf_Pfmin1.xy * Pf_Pfmin1.xy * (Pf_Pfmin1.xy * (Pf_Pfmin1.xy * 6.0 - 15.0) + 10.0);
  vec4 blend2 = vec4(blend, vec2(1.0 - blend));
  return dot(grad_results, blend2.zxzx * blend2.wwyy);
}

void main() {
  float perc = float(gl_InstanceID) / uCount;
  float x = aPoint.x;
  float pixel = 1.0 / max(uResolution.x, uResolution.y);
  float splitPoint = uSplit + perc * uFray;
  float amplitudeNormal = smoothstep(splitPoint, max(0.7, splitPoint + 0.2), x);
  float finalAmplitude = amplitudeNormal * 0.5 * uAmplitude * (1.0 + (uMouse.y - 0.5) * 0.2);
  float timeScaled = uTime / 10.0 + (uMouse.x - 0.5);
  float blur = smoothstep(splitPoint, splitPoint + 0.05, x) * perc;
  float xnoise = mix(
    Perlin2D(vec2(timeScaled * 2.5 + uSeed, (x * uWaves + perc) * 2.5)),
    Perlin2D(vec2(timeScaled * 3.5 + uSeed, (x * uWaves + timeScaled) * 3.5)) / 1.5,
    x * 0.3
  );
  float y = 0.5 + (perc - 0.5) * uDistance + xnoise / 2.0 * finalAmplitude;
  vec2 local = vec2((x - 0.5) * uFrame.x, (y - 0.5) * uFrame.y);
  if (uPart.z > 0.0) {
    vec2 delta = local - uPart.xy;
    float reach = uPart.w;
    float pull = exp(-dot(delta, delta) / (reach * reach));
    local.y += delta.y * pull * uPart.z;
  }
  float width = 7.0 * uThickness * pixel * (1.0 - perc);
  float band = (width / 2.0 + 10.0 * uSoftness * pixel * blur) * uFrame.y;
  float draw = max(band, 1.0);
  local.y += aPoint.y * draw;
  vec2 turned = vec2(local.x * uTurn.x - local.y * uTurn.y, local.x * uTurn.y + local.y * uTurn.x);
  gl_Position = vec4(turned / (uResolution * 0.5), 0.0, 1.0);
  vEdge = aPoint.y * draw;
  vBand = band;
  vDraw = draw;
  vAlpha = 1.0 - smoothstep(0.0, 1.0, pow(perc, 0.3)) * uTaper;
  vIndex = perc;
}`;
  const LINE_FRAGMENT = `#version 300 es
precision highp float;
in float vEdge;
in float vBand;
in float vDraw;
in float vAlpha;
in float vIndex;
uniform vec3 uColor;
uniform vec3 uAccent;
out vec4 outColor;
void main() {
  float coverage = (1.0 - smoothstep(0.0, vDraw, abs(vEdge))) * (vBand / vDraw) * vAlpha;
  outColor = vec4(mix(uColor, uAccent, vIndex) * coverage, coverage);
}`;
  const SCREEN_VERTEX = `#version 300 es
in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;
  const SCREEN_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uLines;
uniform vec2 uResolution;
uniform float uFade;
uniform float uOpacity;
uniform float uCurve;
out vec4 outColor;

float smootherstep(float edge, float x) {
  float t = clamp(x / edge, 0.0, 1.0);
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

void main() {
  vec4 lines = texture(uLines, vUv);
  float alpha = lines.a;
  vec3 color = alpha > 0.0001 ? lines.rgb / alpha : vec3(0.0);
  float mask = uOpacity;
  if (uFade > 0.0) {
    vec2 px = vUv * uResolution;
    float edge = uFade * min(uResolution.x, uResolution.y) * 0.5;
    mask *= smootherstep(edge, px.x) * smootherstep(edge, uResolution.x - px.x);
    mask *= smootherstep(edge, px.y) * smootherstep(edge, uResolution.y - px.y);
  }
  outColor = vec4(color * pow(alpha, uCurve), alpha) * mask;
}`;

  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, text); gl.compileShader(sh); gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  };
  const lines = program(LINE_VERTEX, LINE_FRAGMENT), screen = program(SCREEN_VERTEX, SCREEN_FRAGMENT);
  if (!lines || !screen) return;
  const locate = (p) => new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = gl.getUniformLocation(p, k))) });
  const L = locate(lines), F = locate(screen);

  const strip = (p, name) => {
    const vao = gl.createVertexArray(), buffer = gl.createBuffer(), at = gl.getAttribLocation(p, name);
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    return { vao, buffer };
  };
  const line = strip(lines, 'aPoint'), quad = strip(screen, 'aPosition');
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const target = gl.createTexture(), buffer = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, target);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);

  // page colours, so the lines follow the palette in style.css
  const rgb = (name) => {
    const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name);
    c.fillRect(0, 0, 1, 1);
    return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v / 255);
  };
  const color = rgb('--a1'), accent = rgb('--a2');
  const small = () => box.clientWidth < 860;
  const pointer = [0, 0], aim = [0, 0], mouse = [0.5, 0.5], aimMouse = [0.5, 0.5];
  let segments = 0, w = 1, h = 1, scale = 1, presence = 0, inside = false, time = 6, raf = 0, last = 0, visible = true, paused = calm;

  function render() {
    const angle = ((small() ? 62 : 24) * Math.PI) / 180, cos = Math.cos(angle), sin = Math.sin(angle);
    const px = pointer[0] * scale, py = pointer[1] * scale, count = small() ? 48 : 84;
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(lines);
    gl.uniform1f(L.uTime, time); gl.uniform2f(L.uResolution, w, h);
    gl.uniform2f(L.uFrame, Math.abs(w * cos) + Math.abs(h * sin), Math.abs(w * sin) + Math.abs(h * cos));
    gl.uniform1f(L.uAmplitude, 1.9); gl.uniform1f(L.uDistance, 0.34); gl.uniform2f(L.uMouse, mouse[0], mouse[1]);
    gl.uniform1f(L.uCount, count); gl.uniform1f(L.uThickness, 0.55); gl.uniform1f(L.uSoftness, 1.1);
    gl.uniform1f(L.uWaves, 1.05); gl.uniform1f(L.uSplit, 0.12); gl.uniform1f(L.uFray, 0.45); gl.uniform1f(L.uSeed, 0);
    gl.uniform2f(L.uTurn, cos, sin); gl.uniform4f(L.uPart, px * cos + py * sin, -px * sin + py * cos, presence, Math.min(w, h) * 0.17);
    gl.uniform1f(L.uTaper, 0.8); gl.uniform3f(L.uColor, ...color); gl.uniform3f(L.uAccent, ...accent);
    gl.bindVertexArray(line.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (segments + 1) * 2, count);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.BLEND); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(screen); gl.bindTexture(gl.TEXTURE_2D, target);
    gl.uniform1i(F.uLines, 0); gl.uniform2f(F.uResolution, w, h); gl.uniform1f(F.uFade, 0);
    gl.uniform1f(F.uOpacity, 1); gl.uniform1f(F.uCurve, 1.45);
    gl.bindVertexArray(quad.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function resize() {
    const cw = Math.max(1, box.clientWidth), ch = Math.max(1, box.clientHeight), d = Math.min(devicePixelRatio || 1, 2);
    scale = Math.min(d, 1920 / Math.max(cw, ch)); // never draws more than 1920px on the long side
    w = canvas.width = Math.round(cw * scale); h = canvas.height = Math.round(ch * scale);
    gl.bindTexture(gl.TEXTURE_2D, target);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
    const n = Math.min(640, Math.max(96, Math.round(cw / 3)));
    if (n !== segments) {
      segments = n;
      const pts = new Float32Array((n + 1) * 4);
      for (let i = 0; i <= n; i++) pts.set([i / n, -1, i / n, 1], i * 4);
      gl.bindBuffer(gl.ARRAY_BUFFER, line.buffer); gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW);
    }
    render();
  }
  function frame(now) {
    raf = 0;
    if (!visible || paused || document.hidden) { last = 0; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now; time += dt * 0.55;
    for (const i of [0, 1]) {
      mouse[i] += (aimMouse[i] - mouse[i]) * (1 - Math.exp(-dt * 3));
      pointer[i] += (aim[i] - pointer[i]) * (1 - Math.exp(-dt * 10));
    }
    presence += ((inside ? 0.9 : 0) - presence) * (1 - Math.exp(-dt * 4));
    render();
    raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };

  box.append(canvas);
  new ResizeObserver(resize).observe(box);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(box);
  document.addEventListener('visibilitychange', wake);
  canvas.addEventListener('webglcontextlost', () => { paused = true; box.remove(); button.hidden = true; });
  box.parentElement.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = box.getBoundingClientRect();
    aimMouse[0] = (e.clientX - r.left) / r.width; aimMouse[1] = 1 - (e.clientY - r.top) / r.height;
    aim[0] = e.clientX - r.left - r.width / 2; aim[1] = r.height / 2 - (e.clientY - r.top);
    if (!inside && presence < 0.01) { pointer[0] = aim[0]; pointer[1] = aim[1]; }
    inside = true;
  }, { passive: true });
  box.parentElement.addEventListener('pointerleave', () => { inside = false; aimMouse[0] = aimMouse[1] = 0.5; });

  // reduced motion gets one still frame; everyone else can pause it
  if (!calm) {
    button.hidden = false;
    button.addEventListener('click', () => {
      paused = !paused;
      button.setAttribute('aria-pressed', paused);
      document.documentElement.classList.toggle('is-paused', paused);
      wake();
    });
  }
  requestAnimationFrame(() => box.classList.add('is-on'));
})();

// ---------- DecryptedText: one phrase per heading scrambles when it is first seen, then settles ----------
function decrypt(el) {
  const text = el.textContent, heading = el.closest('h1, h2');
  const pool = 'abcdefghkmnopqrstuvxyz0123456789%#$?';
  let timer = 0;
  function run() {
    if (timer) return;
    heading.setAttribute('aria-label', heading.textContent.trim()); // screen readers never hear the scramble
    el.textContent = '';
    const cells = text.split(/( )/).flatMap((part) => {
      if (part === ' ') { el.append(' '); return []; }
      const word = document.createElement('span');
      word.style.whiteSpace = 'nowrap';
      el.append(word);
      return [...part].map((ch) => {
        const s = document.createElement('span');
        s.className = 'decrypt__char'; s.textContent = ch;
        word.append(s);
        return { s, ch };
      });
    });
    const widths = cells.map((c) => c.s.getBoundingClientRect().width);
    cells.forEach((c, i) => { c.s.style.width = widths[i] + 'px'; c.s.classList.add('is-loose'); });
    let step = 0;
    const tick = () => {
      const settled = (step++ - 7) / 2.6;
      cells.forEach((c, i) => {
        const done = i < settled;
        c.s.textContent = done ? c.ch : pool[Math.floor(Math.random() * pool.length)];
        c.s.classList.toggle('is-loose', !done);
      });
      if (settled > cells.length) { clearInterval(timer); timer = 0; el.textContent = text; heading.removeAttribute('aria-label'); }
    };
    timer = setInterval(tick, 48);
    tick();
  }
  el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') run(); });
  return run;
}
if (!calm) {
  document.fonts.ready.then(() => {
    const first = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        first.unobserve(target);
        setTimeout(runs.get(target), 250);
      }
    }, { rootMargin: '0px 0px -15% 0px', threshold: 1 });
    const runs = new Map([...document.querySelectorAll('.decrypt')].map((el) => [el, decrypt(el)]));
    for (const el of runs.keys()) first.observe(el);
  });
}

// ---------- Hero words: letters get knocked loose, scramble, and tidy themselves up ----------
(function messy() {
  const big = document.querySelector('.hero__big');
  if (!big || calm) return;
  const pool = 'acdeknosuvxz0235689%#$?&';
  const pick = (spread) => (Math.random() - 0.5) * 2 * spread;
  function knock(letter, hold) {
    if (letter.busy) return;
    letter.busy = true;
    const { el, ch } = letter;
    const scramble = () => { el.textContent = pool[Math.floor(Math.random() * pool.length)]; };
    el.classList.add('is-loose');
    el.style.translate = `${pick(0.06)}em ${pick(0.14)}em`;
    el.style.rotate = `${pick(16)}deg`;
    scramble();
    const timer = setInterval(scramble, 60);
    setTimeout(() => {
      clearInterval(timer);
      el.textContent = ch;
      el.classList.remove('is-loose');
      el.style.translate = el.style.rotate = '';
      setTimeout(() => { letter.busy = false; }, 250);
    }, hold);
  }
  document.fonts.ready.then(() => {
    const heading = big.closest('h1'), letters = [];
    heading.setAttribute('aria-label', heading.textContent.trim()); // screen readers get the sentence, not the letters
    for (const word of big.children) {
      const text = word.firstChild, size = parseFloat(getComputedStyle(word).fontSize), range = document.createRange();
      const lefts = [...text.data].map((_, i) => { range.setStart(text, i); range.setEnd(text, i + 1); return range.getBoundingClientRect(); });
      const cells = [...text.data].map((ch, i) => {
        const el = document.createElement('span');
        el.className = 'hero__letter'; el.textContent = ch;
        // the spacing the font gave this pair, in em so it follows every resize
        el.style.width = `${((lefts[i + 1]?.left ?? lefts[i].right) - lefts[i].left) / size}em`;
        const letter = { el, ch };
        el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') knock(letter, 420); });
        letters.push(letter);
        return el;
      });
      word.replaceChildren(...cells);
    }
    setTimeout(() => letters.forEach((l, i) => knock(l, 500 + i * 110)), 600);
  });
})();

// ---------- CountUp: project numbers run up once, the first time they are seen ----------
if (!calm) {
  const number = /\d[\d,]*(?:\.\d+)?/g;
  const seen = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      seen.unobserve(target);
      const final = target.textContent, start = performance.now();
      target.style.minHeight = `${target.offsetHeight}px`;
      const step = (now) => {
        const t = clamp01((now - start) / 1300), k = 1 - (1 - t) ** 4;
        target.textContent = t === 1 ? final : final.replace(number, (n) => {
          const places = (n.split('.')[1] || '').length;
          return (Number(n.replaceAll(',', '')) * k).toLocaleString('en-CA', { minimumFractionDigits: places, maximumFractionDigits: places, useGrouping: n.includes(',') });
        });
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  }, { threshold: 1 });
  document.querySelectorAll('.project .facts dd').forEach((dd) => seen.observe(dd));
}

// ---------- ScrollStack: covered project cards shrink and dim ----------
(function stack() {
  const list = document.querySelector('.projects');
  const on = matchMedia('(min-width: 1024px) and (min-height: 740px) and (prefers-reduced-motion: no-preference)');
  if (!list) return;
  const cards = [...list.children];
  cards.forEach((c, i) => c.style.setProperty('--i', i));
  list.classList.add('stack');
  let queued = false;
  const update = () => {
    queued = false;
    if (!on.matches) return;
    const tops = cards.map((c) => c.getBoundingClientRect().top);
    cards.forEach((c, i) => {
      const next = tops[i + 1];
      const covered = next === undefined ? 0 : clamp01(1 - (next - tops[i] - 12) / c.offsetHeight);
      const depth = cards.length - 1 - i;
      c.style.setProperty('--shrink', (1 - covered * 0.018 * depth).toFixed(4));
      c.style.setProperty('--shade', (covered * 0.55).toFixed(3));
    });
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  update();
  // Tabbing to a card that is under the pile scrolls back to where it is on top.
  list.addEventListener('focusin', (e) => {
    const i = cards.findIndex((c) => c.contains(e.target));
    if (!on.matches || i < 0 || i === cards.length - 1 || !e.target.matches(':focus-visible')) return;
    const covered = cards[i + 1].getBoundingClientRect().top < e.target.getBoundingClientRect().bottom;
    if (!covered) return;
    const gap = parseFloat(getComputedStyle(list).rowGap);
    const natural = cards.slice(0, i).reduce((y, c) => y + c.offsetHeight + gap, list.getBoundingClientRect().top + scrollY);
    scrollTo({ top: natural - 88 - i * 12, behavior: 'instant' });
  });
})();
