import * as THREE from 'three'

/* ==========================================================================
   PARTICLE TWIN — a digital double of the real headshot, drawn out of chaos

   The portrait (public/about/portrait.webp) is sampled into some forty
   thousand points inside a bust-shaped mask: each takes its place, colour
   and brightness from one pixel, and a little depth from how bright it is.

   Two states, and the journey between them:
     CHAOS  every point somewhere across the whole width of the section,
            drifting, dim and grey: a swarm with no shape.
     FORM   every point in its place, in the photo's colour: the likeness.
   play() runs the journey over about six and a half seconds. Points do not
   all leave at once: the eyes and face go first and the edges of the
   shoulders last, so the face is recognisable early and the rest gathers
   round it. Each point curves in on its own arc rather than flying straight.

   Once formed it barely breathes, and the pointer parts the points near it.
   Reduced motion: formed at once and still; the pointer does nothing.
   ========================================================================== */

export type ParticleTwin = {
  play: () => void
  setVisible: (visible: boolean) => void
  destroy: () => void
}

const VERT = `
uniform float uProgress;
uniform float uTime;
uniform float uSize;
uniform float uMotion;
uniform vec2 uSpread;
uniform vec2 uMouse;
uniform float uMouseStrength;
attribute vec3 aRand;
attribute float aDelay;
attribute float aLum;
attribute float aMask;
attribute vec3 aColor;
varying vec3 vColor;
varying float vAlpha;
void main() {
  // Chaos: anywhere across the frame, each point drifting on its own loop.
  vec2 c = vec2(aRand.x * uSpread.x, aRand.y * uSpread.y);
  c += vec2(sin(uTime * 0.45 + aRand.y * 11.0), cos(uTime * 0.38 + aRand.x * 9.0)) * 0.45;
  vec3 chaos = vec3(c, (aRand.z - 0.5) * 3.0);

  // This point's share of the journey (face first, edges last), smootherstep.
  float p = clamp((uProgress - aDelay * 0.55) / 0.45, 0.0, 1.0);
  float e = p * p * p * (p * (p * 6.0 - 15.0) + 10.0);
  vec3 pos = mix(chaos, position, e);
  // Each point curves in on its own arc instead of flying straight.
  vec2 dir = position.xy - chaos.xy;
  pos.xy += vec2(-dir.y, dir.x) * sin(e * 3.14159) * 0.3 * (aRand.z - 0.5);

  // Restless while scattered, nearly still once in place.
  float drift = uMotion * mix(0.06, 0.005, e);
  pos += drift * vec3(
    sin(uTime * 1.3 + aRand.x * 23.0),
    cos(uTime * 1.1 + aRand.y * 19.0),
    sin(uTime * 0.9 + aRand.z * 17.0)
  );

  // The pointer parts the points near it, and lifts them towards you.
  vec2 d = pos.xy - uMouse;
  float f = uMouseStrength * e * exp(-dot(d, d) / 0.08);
  pos.xy += normalize(d + 1e-4) * f * 0.28;
  pos.z += f * 0.45;

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * mix(0.85, 0.6 + aLum * 0.6, e) / -mv.z;
  vColor = mix(vec3(0.62, 0.68, 0.74), aColor, e);
  // Below the chin the formed figure falls away, so the words over the
  // shoulders read; while scattered every point is equally visible.
  float fall = mix(1.0, 0.25 + 0.75 * smoothstep(-1.6, 0.1, position.y), e);
  vAlpha = mix(0.62, aMask * (0.55 + 0.45 * aLum), e) * fall;
}
`

const FRAG = `
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.2, d) * vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor, a);
}
`

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

export function createParticleTwin(
  canvas: HTMLCanvasElement,
  opts: {
    src: string
    reducedMotion: boolean
    /** Element whose pointer movement moves the points (the whole section). */
    host: HTMLElement
    onReady: () => void
    /** The likeness has fully formed. */
    onFormed?: () => void
    durationMs?: number
  },
): ParticleTwin {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' })
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  renderer.setPixelRatio(dpr)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
  const DURATION = opts.durationMs ?? 6500

  /* The figure is 4 × 5 units (the portrait's 4:5). */
  const FW = 4
  const FH = 5
  const uniforms = {
    uProgress: { value: opts.reducedMotion ? 1 : 0 },
    uTime: { value: 0 },
    uSize: { value: 20 * dpr },
    uMotion: { value: opts.reducedMotion ? 0 : 1 },
    uSpread: { value: new THREE.Vector2(6, 3) },
    uMouse: { value: new THREE.Vector2(99, 99) },
    uMouseStrength: { value: 0 },
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
  })
  const geometry = new THREE.BufferGeometry()
  const points = new THREE.Points(geometry, material)
  scene.add(points)

  let disposed = false
  let visible = true
  let ready = false
  let raf = 0
  let playStart = 0
  let formed = opts.reducedMotion
  const t0 = performance.now()
  let last = t0

  /* --- Sample the portrait ------------------------------------------------ */
  loadImage(opts.src)
    .then((img) => {
      if (disposed) return
      const SW = 250
      const SH = 312
      const c = document.createElement('canvas')
      c.width = SW
      c.height = SH
      const ctx = c.getContext('2d', { willReadFrequently: true })!
      ctx.drawImage(img, 0, 0, SW, SH)
      const data = ctx.getImageData(0, 0, SW, SH).data
      const pos: number[] = []
      const col: number[] = []
      const lum: number[] = []
      const mask: number[] = []
      const rand: number[] = []
      const delay: number[] = []
      const smooth = (a: number, b: number, x: number) => {
        const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
        return t * t * (3 - 2 * t)
      }
      /* A bust: narrow around the head, widening to the shoulders, so the
         room either side of the face falls outside it. */
      const maskAt = (x: number, y: number) => {
        const v = y / SH
        const rx = 0.27 + 0.25 * smooth(0.36, 0.78, v)
        const ox = (x / SW - 0.5) / rx
        const oy = (v - 0.47) / 0.56
        return smooth(1, 0.6, ox * ox + oy * oy)
      }
      /* Auto-levels inside the bust (3rd to 99th percentile). */
      const inside: number[] = []
      for (let y = 0; y < SH; y += 2)
        for (let x = 0; x < SW; x += 2) {
          if (maskAt(x, y) < 0.5) continue
          const i = (y * SW + x) * 4
          inside.push((0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!) / 255)
        }
      inside.sort((p, q) => p - q)
      const lo = inside[Math.floor(inside.length * 0.03)] ?? 0
      const hi = inside[Math.floor(inside.length * 0.99)] ?? 1
      const level = (v: number) => Math.min(1, Math.max(0, (v - lo) / Math.max(0.05, hi - lo)))
      for (let y = 0; y < SH; y++) {
        for (let x = 0; x < SW; x++) {
          const w = maskAt(x, y)
          if (w <= 0) continue
          const i = (y * SW + x) * 4
          const r = level(data[i]! / 255)
          const g = level(data[i + 1]! / 255)
          const b = level(data[i + 2]! / 255)
          const l = 0.299 * r + 0.587 * g + 0.114 * b
          /* Dark features keep a share of dim points so the likeness
             survives; lit skin is dense. */
          if (Math.random() > w * Math.min(1, 0.2 + l * 1.5)) continue
          const jx = (Math.random() - 0.5) / SW
          const jy = (Math.random() - 0.5) / SH
          pos.push((x / SW - 0.5 + jx) * FW, (0.5 - y / SH + jy) * FH, (l - 0.4) * 0.6)
          const lift = (v: number) => 0.06 + Math.pow(v, 0.9) * 1.05
          const m = 0.65
          col.push(lift(l + (r - l) * m), lift(l + (g - l) * m), lift(l + (b - l) * m))
          lum.push(l)
          mask.push(w)
          rand.push(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random())
          /* Face first: the earliest points are those nearest the eyes. */
          const fd = Math.hypot((x / SW - 0.5) * 1.25, y / SH - 0.3)
          delay.push(Math.min(1, fd * 1.25 + Math.random() * 0.3))
        }
      }
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      geometry.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3))
      geometry.setAttribute('aLum', new THREE.Float32BufferAttribute(lum, 1))
      geometry.setAttribute('aMask', new THREE.Float32BufferAttribute(mask, 1))
      geometry.setAttribute('aRand', new THREE.Float32BufferAttribute(rand, 3))
      geometry.setAttribute('aDelay', new THREE.Float32BufferAttribute(delay, 1))
      ready = true
      opts.onReady()
      if (formed) opts.onFormed?.()
      kick()
    })
    .catch(() => {})

  /* --- Sizing --------------------------------------------------------------- *
     The canvas spans the section's full width; the figure is fitted to its
     height and centred. The swarm uses the whole visible width. */
  function resize() {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const byH = (FH * 1.02) / 2 / halfTan
    const byW = (FW * 1.04) / 2 / (halfTan * camera.aspect)
    const dist = Math.max(byH, byW)
    camera.position.set(0, 0, dist)
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    uniforms.uSpread.value.set(halfTan * dist * camera.aspect * 0.96, halfTan * dist * 0.92)
    uniforms.uSize.value = 20 * dpr * (h / 700)
    kick()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  resize()

  /* --- Pointer -------------------------------------------------------------- */
  const target = new THREE.Vector2(99, 99)
  let inside = false
  const ndc = new THREE.Vector3()
  function onMove(e: PointerEvent) {
    if (opts.reducedMotion) return
    const r = canvas.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1), 0.5)
    ndc.unproject(camera)
    const dir = ndc.sub(camera.position).normalize()
    const t = -camera.position.z / dir.z
    target.set(camera.position.x + dir.x * t, camera.position.y + dir.y * t)
    inside = true
    kick()
  }
  function onLeave() {
    inside = false
  }
  opts.host.addEventListener('pointermove', onMove)
  opts.host.addEventListener('pointerleave', onLeave)

  /* --- Loop ----------------------------------------------------------------- */
  function frame() {
    raf = 0
    if (disposed || !ready) return
    const now = performance.now()
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    uniforms.uTime.value = (now - t0) / 1000
    if (playStart && !opts.reducedMotion) {
      uniforms.uProgress.value = Math.min(1, (now - playStart) / DURATION)
      if (uniforms.uProgress.value >= 1 && !formed) {
        formed = true
        opts.onFormed?.()
      }
    }
    const k = 1 - Math.exp(-dt * 6)
    uniforms.uMouse.value.lerp(target, k)
    uniforms.uMouseStrength.value += ((inside ? 1 : 0) - uniforms.uMouseStrength.value) * (1 - Math.exp(-dt * 3))
    renderer.render(scene, camera)
    if (visible && !opts.reducedMotion) raf = requestAnimationFrame(frame)
  }
  function kick() {
    if (!raf && visible && !disposed) {
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
  }

  return {
    play() {
      if (!playStart) playStart = performance.now()
      kick()
    },
    setVisible(v) {
      visible = v
      if (v) kick()
      else if (raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
    },
    destroy() {
      disposed = true
      if (raf) cancelAnimationFrame(raf)
      ro.disconnect()
      opts.host.removeEventListener('pointermove', onMove)
      opts.host.removeEventListener('pointerleave', onLeave)
      geometry.dispose()
      material.dispose()
      renderer.dispose()
    },
  }
}
