/* ==========================================================================
   LIQUID REVEAL — a photo under the page, uncovered by the cursor

   Plain WebGL, no library: two small shaders and a ping-pong framebuffer.

   1. TRAIL. A quarter-resolution buffer that remembers where the pointer has
      been. Every frame it is advected through a slowly turning curl-noise
      field (so old trail drifts and swirls like ink in water), faded, and a
      soft splat is added at the pointer, stronger the faster it moves.
   2. COMPOSITE. The photo, drawn only where the trail is. The trail's edge is
      cut with moving noise so it reads as a liquid surface rather than a
      soft brush, the photo is refracted a little along that edge, and a
      thin light rim traces it.

   The loop runs only while there is something to draw: it stops a few
   seconds after the last movement and starts again on the next. On a device
   with no hover, a slow wandering point paints instead, so the photo is
   still glimpsed.
   ========================================================================== */

export type LiquidReveal = { destroy: () => void }

const VERT = `
attribute vec2 p;
varying vec2 uv;
void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }
`

/* 2D simplex noise (Ashima Arts / Stefan Gustavson, MIT). */
const NOISE = `
vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m; m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}
`

const TRAIL_FRAG = `
precision highp float;
varying vec2 uv;
uniform sampler2D prev;
uniform vec2 pointer;     // 0..1
uniform vec2 velocity;    // uv per frame
uniform float strength;
uniform float aspect;
uniform float decay;
uniform float time;
${NOISE}
void main() {
  // Curl of a noise field: divergence-free, so the trail swirls without
  // bunching up or thinning out.
  vec2 q = uv * vec2(aspect, 1.0) * 2.2;
  float e = 0.02;
  float n1 = snoise(q + vec2(0.0, e) + time * 0.06);
  float n2 = snoise(q - vec2(0.0, e) + time * 0.06);
  float n3 = snoise(q + vec2(e, 0.0) + time * 0.06);
  float n4 = snoise(q - vec2(e, 0.0) + time * 0.06);
  vec2 curl = vec2(n1 - n2, -(n3 - n4)) / (2.0 * e);
  // Near the pointer the trail is also dragged along with the hand.
  vec2 d = (uv - pointer) * vec2(aspect, 1.0);
  float near = exp(-dot(d, d) / 0.02);
  vec2 flow = curl * 0.0009 + velocity * near * 0.35;
  float v = texture2D(prev, uv - flow).r * decay;
  float splat = exp(-dot(d, d) / 0.006) * strength;
  gl_FragColor = vec4(min(1.0, v + splat), 0.0, 0.0, 1.0);
}
`

const VIEW_FRAG = `
precision highp float;
varying vec2 uv;
uniform sampler2D trail;
uniform sampler2D photo;
uniform vec2 cover;       // scale applied to uv to cover-fit the photo
uniform vec2 offset;
uniform vec2 texel;
uniform float time;
uniform float aspect;
uniform float ghost;      // how much of the photo shows untouched
${NOISE}
void main() {
  float t = texture2D(trail, uv).r;
  // A ragged, moving edge: noise pushes the threshold in and out.
  float n = snoise(uv * vec2(aspect, 1.0) * 5.0 + time * 0.25) * 0.5
          + snoise(uv * vec2(aspect, 1.0) * 13.0 - time * 0.4) * 0.25;
  float v = t + n * 0.16 * smoothstep(0.0, 0.5, t);
  float mask = smoothstep(0.20, 0.28, v);
  // Refraction: bend the photo along the trail's slope.
  float tx = texture2D(trail, uv + vec2(texel.x, 0.0)).r - texture2D(trail, uv - vec2(texel.x, 0.0)).r;
  float ty = texture2D(trail, uv + vec2(0.0, texel.y)).r - texture2D(trail, uv - vec2(0.0, texel.y)).r;
  vec2 bend = vec2(tx, ty) * 0.06;
  vec2 puv = (uv - 0.5) * cover + 0.5 + offset + bend;
  // A thin light rim along the liquid edge.
  float rim = smoothstep(0.14, 0.20, v) - smoothstep(0.20, 0.28, v);
  // The screen: near the liquid edge the red and blue channels separate,
  // like a display caught mid-refresh; inside, it settles to a clean image.
  vec2 split = (bend * 3.0 + vec2(0.0025, 0.0)) * (rim + 0.25 * (1.0 - mask));
  vec2 p0 = vec2(puv.x, 1.0 - puv.y);
  vec3 col = vec3(
    texture2D(photo, p0 + vec2(split.x, -split.y)).r,
    texture2D(photo, p0).g,
    texture2D(photo, p0 - vec2(split.x, -split.y)).b
  );
  // Faint scanlines and a slow refresh band, at the canvas's pixel scale.
  float lines = 0.94 + 0.06 * sin(gl_FragCoord.y * 3.14159 / 1.5);
  float band = 1.0 + 0.05 * smoothstep(0.0, 0.08, 0.08 - abs(fract(uv.y * 0.6 - time * 0.07) - 0.5));
  col *= lines * band;
  // Outside the liquid, a faint grey ghost of the photo, so the screen hints
  // at what is on it before anyone touches it.
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  vec3 color = mix(vec3(lum) * 0.9, col, mask) + rim * vec3(0.24, 0.3, 0.34);
  float alpha = max(mix(ghost, 1.0, mask), rim * 0.6);
  gl_FragColor = vec4(color * alpha, alpha); // premultiplied
}
`

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
  return s
}
function program(gl: WebGLRenderingContext, frag: string) {
  const p = gl.createProgram()!
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERT))
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, frag))
  gl.bindAttribLocation(p, 0, 'p')
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link')
  return p
}

export function createLiquidReveal(
  canvas: HTMLCanvasElement,
  opts: { src: string; target: HTMLElement; hover: boolean; focusX?: number; ghost?: number; maxDpr?: number },
): LiquidReveal | null {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false })
  if (!gl) return null

  const trailProg = program(gl, TRAIL_FRAG)
  const viewProg = program(gl, VIEW_FRAG)
  const quad = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, quad)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  const u = (p: WebGLProgram, name: string) => gl.getUniformLocation(p, name)

  /* --- Trail buffers ------------------------------------------------------ */
  type Target = { tex: WebGLTexture; fb: WebGLFramebuffer }
  let trail: [Target, Target] | null = null
  let tw = 1
  let th = 1
  function makeTarget(w: number, h: number): Target {
    const tex = gl!.createTexture()!
    gl!.bindTexture(gl!.TEXTURE_2D, tex)
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, w, h, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE)
    const fb = gl!.createFramebuffer()!
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, fb)
    gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, tex, 0)
    gl!.clearColor(0, 0, 0, 1)
    gl!.clear(gl!.COLOR_BUFFER_BIT)
    return { tex, fb }
  }
  function freeTrail() {
    trail?.forEach((t) => {
      gl!.deleteTexture(t.tex)
      gl!.deleteFramebuffer(t.fb)
    })
    trail = null
  }

  /* --- Photo -------------------------------------------------------------- */
  const photo = gl.createTexture()
  let photoW = 1
  let photoH = 1
  let photoReady = false
  const img = new Image()
  img.decoding = 'async'
  img.onload = () => {
    if (disposed) return
    photoW = img.naturalWidth
    photoH = img.naturalHeight
    gl.bindTexture(gl.TEXTURE_2D, photo)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    photoReady = true
    kick()
  }
  img.src = opts.src

  /* --- Size ----------------------------------------------------------------- */
  let W = 1
  let Hh = 1
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, opts.maxDpr ?? 1.5)
    W = Math.max(1, Math.round(canvas.clientWidth * dpr))
    Hh = Math.max(1, Math.round(canvas.clientHeight * dpr))
    canvas.width = W
    canvas.height = Hh
    const nw = Math.max(2, Math.round(W / 4))
    const nh = Math.max(2, Math.round(Hh / 4))
    if (!trail || nw !== tw || nh !== th) {
      freeTrail()
      tw = nw
      th = nh
      trail = [makeTarget(tw, th), makeTarget(tw, th)]
    }
    kick()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)

  /* --- Input ---------------------------------------------------------------- */
  let px = 0.5
  let py = 0.5
  let vx = 0
  let vy = 0
  let strength = 0
  let lastMove = -1e9
  function onMove(e: PointerEvent) {
    const r = canvas.getBoundingClientRect()
    const nx = (e.clientX - r.left) / r.width
    const ny = 1 - (e.clientY - r.top) / r.height
    vx = nx - px
    vy = ny - py
    px = nx
    py = ny
    const speed = Math.hypot(vx * (r.width / r.height), vy)
    strength = Math.min(0.9, 0.22 + speed * 16)
    lastMove = performance.now()
    kick()
  }
  if (opts.hover) opts.target.addEventListener('pointermove', onMove)

  /* --- Loop ----------------------------------------------------------------- */
  let raf = 0
  let disposed = false
  let visible = true
  let flip = 0
  const start = performance.now()
  let last = start

  function frame() {
    raf = 0
    if (disposed || !trail) return
    const now = performance.now()
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    const time = (now - start) / 1000
    const aspect = W / Hh

    /* No hover: a slow wandering point, so touch visitors see it too. */
    if (!opts.hover) {
      const nx = 0.62 + Math.sin(time * 0.35) * 0.22 + Math.sin(time * 0.9) * 0.05
      const ny = 0.5 + Math.sin(time * 0.5 + 1.3) * 0.28
      vx = nx - px
      vy = ny - py
      px = nx
      py = ny
      strength = 0.32
      lastMove = now
    }

    const a = trail[flip]!
    const b = trail[1 - flip]!

    gl!.disable(gl!.BLEND)
    gl!.useProgram(trailProg)
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, b.fb)
    gl!.viewport(0, 0, tw, th)
    gl!.activeTexture(gl!.TEXTURE0)
    gl!.bindTexture(gl!.TEXTURE_2D, a.tex)
    gl!.uniform1i(u(trailProg, 'prev'), 0)
    gl!.uniform2f(u(trailProg, 'pointer'), px, py)
    gl!.uniform2f(u(trailProg, 'velocity'), vx, vy)
    gl!.uniform1f(u(trailProg, 'strength'), now - lastMove < 80 ? strength : 0)
    gl!.uniform1f(u(trailProg, 'aspect'), aspect)
    gl!.uniform1f(u(trailProg, 'decay'), Math.pow(0.985, dt * 60))
    gl!.uniform1f(u(trailProg, 'time'), time)
    gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4)
    flip = 1 - flip
    vx *= 0.8
    vy *= 0.8

    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
    gl!.viewport(0, 0, W, Hh)
    gl!.clearColor(0, 0, 0, 0)
    gl!.clear(gl!.COLOR_BUFFER_BIT)
    if (photoReady) {
      gl!.useProgram(viewProg)
      gl!.activeTexture(gl!.TEXTURE0)
      gl!.bindTexture(gl!.TEXTURE_2D, b.tex)
      gl!.uniform1i(u(viewProg, 'trail'), 0)
      gl!.activeTexture(gl!.TEXTURE1)
      gl!.bindTexture(gl!.TEXTURE_2D, photo)
      gl!.uniform1i(u(viewProg, 'photo'), 1)
      /* Cover-fit: the photo fills the canvas, cropped, anchored towards
         `focusX` horizontally (the subject sits to the right of the text). */
      const ca = W / Hh
      const pa = photoW / photoH
      const sx = ca > pa ? 1 : ca / pa
      const sy = ca > pa ? pa / ca : 1
      const fx = opts.focusX ?? 0.5
      gl!.uniform2f(u(viewProg, 'cover'), sx, sy)
      gl!.uniform2f(u(viewProg, 'offset'), (fx - 0.5) * (1 - sx), 0)
      gl!.uniform2f(u(viewProg, 'texel'), 1.5 / tw, 1.5 / th)
      gl!.uniform1f(u(viewProg, 'time'), time)
      gl!.uniform1f(u(viewProg, 'aspect'), aspect)
      gl!.uniform1f(u(viewProg, 'ghost'), opts.ghost ?? 0.13)
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4)
    }

    /* Keep going while the trail is still fading out (about six seconds). */
    if (visible && now - lastMove < 6000) raf = requestAnimationFrame(frame)
  }
  function kick() {
    if (!raf && visible && !disposed) {
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
  }

  const io = new IntersectionObserver(([e]) => {
    visible = Boolean(e?.isIntersecting) && document.visibilityState === 'visible'
    if (visible) kick()
  })
  io.observe(canvas)

  resize()

  return {
    destroy() {
      disposed = true
      if (raf) cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      opts.target.removeEventListener('pointermove', onMove)
      freeTrail()
      gl.deleteTexture(photo)
      gl.deleteProgram(trailProg)
      gl.deleteProgram(viewProg)
      gl.deleteBuffer(quad)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
