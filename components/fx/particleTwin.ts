import * as THREE from 'three'

/* ==========================================================================
   PARTICLE TWIN — a digital double of the real headshot, made of light

   The portrait (public/about/portrait.webp) is sampled into some twenty
   thousand points: each takes its place, colour and brightness from one
   pixel, and a little depth from how bright it is, so the face has relief.
   Dark pixels (the background) are mostly dropped, which is what lets the
   figure stand in the dark with nothing around it.

   play() brings it out of the dark: every point starts scattered far behind
   its place, unlit, and travels forward into it, the top of the head first
   and the shoulders last, each point a little out of step with its
   neighbours. Once formed it breathes (a few hundredths of a unit of drift)
   and the pointer pushes the points near it aside, so it reacts to being
   looked at without ever losing the likeness.

   Reduced motion: formed at once, still, and the pointer does nothing.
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
  // Each point arrives on its own schedule: aDelay is 0 at the crown and 1
  // at the shoulders, plus a little noise, so the face forms top-down.
  float p = clamp((uProgress - aDelay * 0.6) / 0.4, 0.0, 1.0);
  p = p * p * (3.0 - 2.0 * p);
  vec3 from = position + aRand * vec3(1.4, 1.4, 2.0) + vec3(0.0, 0.0, -4.0);
  vec3 pos = mix(from, position, p);
  // Breathing: a few hundredths of drift, each point on its own phase.
  pos += uMotion * 0.014 * vec3(
    sin(uTime * 1.3 + aRand.x * 23.0),
    cos(uTime * 1.1 + aRand.y * 19.0),
    sin(uTime * 0.9 + aRand.z * 17.0)
  );
  // The pointer parts the points near it, and lifts them towards you.
  vec2 d = pos.xy - uMouse;
  float f = uMouseStrength * exp(-dot(d, d) / 0.09);
  pos.xy += normalize(d + 1e-4) * f * 0.32;
  pos.z += f * 0.5;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (0.55 + aLum * 0.8) / -mv.z;
  vColor = aColor;
  vAlpha = p * aMask * (0.5 + 0.5 * aLum);
}
`

const FRAG = `
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.15, d) * vAlpha;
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
  opts: { src: string; reducedMotion: boolean; onReady: () => void },
): ParticleTwin {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' })
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  renderer.setPixelRatio(dpr)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)

  /* The figure is 4 × 5 units (the portrait's 4:5). */
  const FW = 4
  const FH = 5
  const uniforms = {
    uProgress: { value: opts.reducedMotion ? 1 : 0 },
    uTime: { value: 0 },
    uSize: { value: 24 * dpr },
    uMotion: { value: opts.reducedMotion ? 0 : 1 },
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
  const t0 = performance.now()
  let last = t0

  /* --- Sample the portrait ------------------------------------------------ */
  loadImage(opts.src)
    .then((img) => {
      if (disposed) return
      const SW = 210
      const SH = 262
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
      /* Head and shoulders inside a soft oval (the face sits about a third
         of the way down the portrait). Outside it the room falls away; at
         its edge the points thin out and dim, so the figure has no frame. */
      const smooth = (a: number, b: number, x: number) => {
        const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
        return t * t * (3 - 2 * t)
      }
      /* A bust, not an oval: narrow around the head, widening to the
         shoulders, so the room either side of the face (a lit window on
         the right) falls outside it. */
      const maskAt = (x: number, y: number) => {
        const v = y / SH
        const rx = 0.27 + 0.25 * smooth(0.36, 0.78, v)
        const ox = (x / SW - 0.5) / rx
        const oy = (v - 0.47) / 0.56
        return smooth(1, 0.6, ox * ox + oy * oy)
      }
      /* Auto-levels inside the bust: the photo is dark overall, so stretch
         its 3rd to 99th percentile brightness to the full range and the
         features read clearly as light and dark points. */
      const inside: number[] = []
      for (let y = 0; y < SH; y += 2)
        for (let x = 0; x < SW; x += 2) {
          if (maskAt(x, y) < 0.5) continue
          const i = (y * SW + x) * 4
          inside.push(0.299 * data[i]! / 255 + 0.587 * data[i + 1]! / 255 + 0.114 * data[i + 2]! / 255)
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
          /* Dark features (hair, glasses, beard, the jumper) keep a fair
             share of dim points, so the likeness survives; lit skin is
             dense. */
          if (Math.random() > w * Math.min(1, 0.22 + l * 1.6)) continue
          const jx = (Math.random() - 0.5) / SW
          const jy = (Math.random() - 0.5) / SH
          pos.push((x / SW - 0.5 + jx) * FW, (0.5 - y / SH + jy) * FH, (l - 0.4) * 0.7)
          /* Colour: the photo's own, a little desaturated and lifted, with
             a floor so the darkest points still read against the page. */
          const lift = (v: number) => 0.07 + Math.pow(v, 0.9) * 1.05
          const m = 0.6
          col.push(lift(l + (r - l) * m), lift(l + (g - l) * m), lift(l + (b - l) * m))
          lum.push(l)
          mask.push(w)
          rand.push(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random())
          delay.push(Math.min(1, (y / SH) * 0.85 + Math.random() * 0.15))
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
      kick()
    })
    .catch(() => {})

  /* --- Sizing --------------------------------------------------------------- */
  function resize() {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    /* Fit the figure's height (or its width, on a narrow frame) with a margin. */
    const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const byH = (FH * 1.04) / 2 / halfTan
    const byW = (FW * 1.06) / 2 / (halfTan * camera.aspect)
    camera.position.set(0, 0, Math.max(byH, byW))
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    uniforms.uSize.value = 24 * dpr * (h / 900)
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
  const host = canvas.parentElement ?? canvas
  host.addEventListener('pointermove', onMove)
  host.addEventListener('pointerleave', onLeave)

  /* --- Loop ----------------------------------------------------------------- */
  function frame() {
    raf = 0
    if (disposed || !ready) return
    const now = performance.now()
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    uniforms.uTime.value = (now - t0) / 1000
    if (playStart && !opts.reducedMotion) {
      /* About three and a half seconds out of the dark, eased. */
      const p = Math.min(1, (now - playStart) / 3600)
      uniforms.uProgress.value = 1 - Math.pow(1 - p, 2.2)
    }
    const k = 1 - Math.exp(-dt * 6)
    uniforms.uMouse.value.lerp(target, k)
    uniforms.uMouseStrength.value += ((inside ? 1 : 0) - uniforms.uMouseStrength.value) * (1 - Math.exp(-dt * 3))
    renderer.render(scene, camera)
    /* It breathes while on screen, so the loop runs while visible; under
       reduced motion one frame is enough. */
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
      host.removeEventListener('pointermove', onMove)
      host.removeEventListener('pointerleave', onLeave)
      geometry.dispose()
      material.dispose()
      renderer.dispose()
    },
  }
}
