import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

/* ==========================================================================
   DEVICE STAGE — the hero's 3D scene, in plain three.js

   A laptop and a phone, modelled here in code rather than loaded as files:
   rounded aluminium and titanium bodies, glass screens showing real captures
   of each featured project. Nothing cartoonish — the brief was the opposite.

   Motion, in order of who is driving it:
     1. Drag     — the visitor spins the devices; on release they ease back.
     2. Slide    — choosing a project turns the pair away, swaps both screens
                   while they face off, and brings them back; the rim light
                   takes the project's colour.
     3. Scroll   — as the hero scrolls out, the pair turns and settles.
     4. Pointer  — a few degrees of parallax towards the cursor.
     5. Idle     — a slow float, so a still page is not a still image.
   Under reduced motion only 1 and 2 remain, and 2 swaps without the turn.

   It renders only while on screen and the tab is visible, and everything it
   creates is disposed in destroy().
   ========================================================================== */

export type StageSlide = {
  slug: string
  /** Rim-light colour for this project. */
  accent: string
  laptop: string
  phone: string
}

export type DeviceStage = {
  setSlide: (index: number) => void
  setScroll: (progress: number) => void
  setVisible: (visible: boolean) => void
  destroy: () => void
}

type Options = {
  slides: StageSlide[]
  initial: number
  reducedMotion: boolean
  onReady: () => void
}

/* --- Small helpers ------------------------------------------------------- */

/** A rounded rectangle as flat geometry with 0..1 UVs, for screens. */
function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r)
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h)
  s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  const g = new THREE.ShapeGeometry(s, 12)
  const pos = g.attributes.position!
  const uv = new Float32Array(pos.count * 2)
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) - x) / w
    uv[i * 2 + 1] = (pos.getY(i) - y) / h
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return g
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/* --- The stage ----------------------------------------------------------- */

export function createDeviceStage(canvas: HTMLCanvasElement, opts: Options): DeviceStage {
  const { slides, reducedMotion } = opts

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = envTexture
  /* The studio is bright; the products are dark. Keep reflections as
     highlights rather than a wash of grey. */
  scene.environmentIntensity = 0.42

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100)
  const LOOK = new THREE.Vector3(0.25, 0.75, 0)
  camera.position.set(0.3, 2.7, 8.6)
  camera.lookAt(LOOK)

  /* Lights: a soft key, and a coloured rim that carries the project's hue. */
  const key = new THREE.DirectionalLight(0xffffff, 1.4)
  key.position.set(-3, 5, 6)
  scene.add(key)
  const rim = new THREE.PointLight(new THREE.Color(slides[opts.initial]!.accent), 40, 14, 1.6)
  rim.position.set(3.2, 2.4, -2.6)
  scene.add(rim)
  const rim2 = new THREE.PointLight(new THREE.Color(slides[opts.initial]!.accent), 18, 12, 1.6)
  rim2.position.set(-3.6, 0.6, -2)
  scene.add(rim2)
  /* A neutral kicker from above and behind: it traces the top edges of the
     lid and the phone frame in white, so the outlines separate from the
     dark page whatever the project colour is. */
  const kicker = new THREE.DirectionalLight(0xffffff, 1.6)
  kicker.position.set(1.5, 6, -5)
  scene.add(kicker)

  /* Materials. */
  /* Space-grey aluminium and a lighter titanium phone frame: dark enough to
     sit in the page, light enough that the silhouettes and edges read
     against it (the first, near-black finish merged into the background).
     The deck is a step darker than the shell and the keys darker again, so
     the keyboard reads as a recess rather than a flat grey slab. */
  const aluminium = new THREE.MeshPhysicalMaterial({ color: 0x6a6e75, metalness: 1, roughness: 0.34, clearcoat: 0.35, clearcoatRoughness: 0.35, envMapIntensity: 1.25 })
  const deck = new THREE.MeshStandardMaterial({ color: 0x3a3d42, metalness: 0.85, roughness: 0.42, envMapIntensity: 0.9 })
  const keyMat = new THREE.MeshStandardMaterial({ color: 0x0a0b0d, metalness: 0.1, roughness: 0.62, envMapIntensity: 0.5 })
  const padMat = new THREE.MeshStandardMaterial({ color: 0x4a4e54, metalness: 0.8, roughness: 0.28, envMapIntensity: 1 })
  const titanium = new THREE.MeshPhysicalMaterial({ color: 0x8b8e94, metalness: 1, roughness: 0.26, clearcoat: 0.6, envMapIntensity: 1.3 })
  /* Glossy black, like the glass-covered border of a real screen. */
  const bezel = new THREE.MeshPhysicalMaterial({ color: 0x020203, metalness: 0, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 0.5 })
  /* The cover glass. Transparent, and drawn last WITHOUT writing depth: when
     it wrote depth, a rotation that changed the draw order let the glass
     land first and hide the screen behind it, which is the "screen goes
     blank after scrolling" bug. */
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.05,
    transmission: 0,
    transparent: true,
    opacity: 0.1,
    clearcoat: 1,
    envMapIntensity: 1.2,
    depthWrite: false,
  })

  const disposables: { dispose: () => void }[] = [envTexture, pmrem, aluminium, deck, keyMat, padMat, titanium, bezel, glass]
  const track = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x)

  /* Screens: two materials each so a slide change can cross-fade. */
  const loader = new THREE.TextureLoader()
  const textures = new Map<string, THREE.Texture>()
  function texture(url: string): Promise<THREE.Texture> {
    const cached = textures.get(url)
    if (cached) return Promise.resolve(cached)
    return new Promise((resolve, reject) => {
      loader.load(
        url,
        (t) => {
          t.colorSpace = THREE.SRGBColorSpace
          t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
          textures.set(url, track(t))
          resolve(t)
        },
        undefined,
        reject,
      )
    })
  }
  const screenMat = () =>
    track(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 1, depthWrite: false }))

  /* --- Laptop ------------------------------------------------------------ */
  const laptop = new THREE.Group()
  const LW = 3.3
  const LD = 2.25
  const base = new THREE.Mesh(track(new RoundedBoxGeometry(LW, 0.1, LD, 4, 0.06)), aluminium)
  laptop.add(base)
  const deckPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(LW - 0.24, LD * 0.52)), deck)
  deckPlane.rotation.x = -Math.PI / 2
  deckPlane.position.set(0, 0.051, -LD * 0.14)
  laptop.add(deckPlane)
  /* Keys: one instanced mesh, 6 rows × 14. */
  const keyGeo = track(new RoundedBoxGeometry(0.17, 0.02, 0.15, 2, 0.02))
  const keys = new THREE.InstancedMesh(keyGeo, keyMat, 6 * 14)
  const m = new THREE.Matrix4()
  let k = 0
  for (let r = 0; r < 6; r++)
    for (let c = 0; c < 14; c++) {
      m.makeTranslation(-1.3 + c * 0.2, 0.06, -LD * 0.14 - 0.5 + r * 0.2)
      keys.setMatrixAt(k++, m)
    }
  laptop.add(keys)
  const pad = new THREE.Mesh(track(new RoundedBoxGeometry(1.1, 0.01, 0.62, 2, 0.04)), padMat)
  pad.position.set(0, 0.053, LD * 0.29)
  laptop.add(pad)

  const lid = new THREE.Group()
  lid.position.set(0, 0.05, -LD / 2 + 0.02)
  const lidShell = new THREE.Mesh(track(new RoundedBoxGeometry(LW, LD - 0.04, 0.06, 4, 0.05)), aluminium)
  lidShell.position.set(0, (LD - 0.04) / 2, -0.03)
  lid.add(lidShell)
  const lidBezel = new THREE.Mesh(track(roundedRect(LW - 0.06, LD - 0.1, 0.06)), bezel)
  lidBezel.position.set(0, (LD - 0.04) / 2, 0.0015)
  lid.add(lidBezel)
  const SW = LW - 0.22
  const SH = SW / 1.6
  const laptopA = new THREE.Mesh(track(roundedRect(SW, SH, 0.025)), screenMat())
  const laptopB = new THREE.Mesh(laptopA.geometry, screenMat())
  for (const [i, s] of [laptopA, laptopB].entries()) {
    s.position.set(0, (LD - 0.04) / 2 + 0.03, 0.003 + i * 0.0005)
    lid.add(s)
  }
  /* Fixed draw order on top of the opaque bodies: screen A, then B (the
     one fading in), then the glass. Never left to depth sorting. */
  laptopA.renderOrder = 1
  laptopB.renderOrder = 2
  const laptopGlass = new THREE.Mesh(lidBezel.geometry, glass)
  laptopGlass.renderOrder = 3
  laptopGlass.position.set(0, (LD - 0.04) / 2, 0.005)
  lid.add(laptopGlass)
  lid.rotation.x = -0.3 // opened to roughly 107°
  laptop.add(lid)

  /* --- Phone ------------------------------------------------------------- */
  const phone = new THREE.Group()
  const PW = 0.82
  const PH = 1.72
  const body = new THREE.Mesh(track(new RoundedBoxGeometry(PW, PH, 0.085, 6, 0.11)), titanium)
  phone.add(body)
  const phoneBezel = new THREE.Mesh(track(roundedRect(PW - 0.03, PH - 0.03, 0.1)), bezel)
  phoneBezel.position.z = 0.0435
  phone.add(phoneBezel)
  const phoneA = new THREE.Mesh(track(roundedRect(PW - 0.07, PH - 0.07, 0.085)), screenMat())
  const phoneB = new THREE.Mesh(phoneA.geometry, screenMat())
  for (const [i, s] of [phoneA, phoneB].entries()) {
    s.position.z = 0.044 + i * 0.0004
    phone.add(s)
  }
  const island = new THREE.Mesh(track(roundedRect(0.22, 0.06, 0.03)), bezel)
  island.position.set(0, PH / 2 - 0.1, 0.0452)
  phone.add(island)
  phoneA.renderOrder = 1
  phoneB.renderOrder = 2
  const phoneGlass = new THREE.Mesh(phoneBezel.geometry, glass)
  phoneGlass.renderOrder = 3
  phoneGlass.position.z = 0.0455
  phone.add(phoneGlass)

  /* --- Composition ------------------------------------------------------- */
  const rig = new THREE.Group()
  laptop.position.set(-0.45, 0, -0.2)
  laptop.rotation.y = 0.38
  phone.scale.setScalar(1.22)
  phone.position.set(1.55, 1.02, 1.05)
  phone.rotation.set(-0.08, -0.42, 0.04)
  rig.add(laptop, phone)
  /* Wide frames lay the two devices side by side; narrow ones tuck the phone
     in front of the laptop's corner, so the pair is less wide and can be
     drawn larger. Set in resize(). */
  let phoneBaseY = 1.02

  /* A soft contact shadow: a radial gradient on a plane, cheaper and calmer
     than real shadow maps for two objects that never move apart. */
  const sc = document.createElement('canvas')
  sc.width = sc.height = 128
  const sctx = sc.getContext('2d')!
  const grad = sctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, 'rgba(0,0,0,0.55)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  sctx.fillStyle = grad
  sctx.fillRect(0, 0, 128, 128)
  const shadowTex = track(new THREE.CanvasTexture(sc))
  const shadow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(6.2, 3.4)),
    track(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.set(0.2, -0.06, 0.2)
  rig.add(shadow)
  scene.add(rig)

  /* --- State ------------------------------------------------------------- */
  let current = opts.initial
  let front: 'A' | 'B' = 'A'
  let transition: { from: number; to: number; start: number } | null = null
  const TRANSITION_MS = reducedMotion ? 0 : 1100
  let scroll = 0
  let pointerX = 0
  let pointerY = 0
  let dragYaw = 0
  let dragVel = 0
  let dragging = false
  let lastX = 0
  let visible = true
  let raf = 0
  let disposed = false
  const accentFrom = new THREE.Color(slides[current]!.accent)
  const accentTo = accentFrom.clone()

  function setScreens(index: number, which: 'A' | 'B') {
    const s = slides[index]!
    const lm = (which === 'A' ? laptopA : laptopB).material as THREE.MeshBasicMaterial
    const pm = (which === 'A' ? phoneA : phoneB).material as THREE.MeshBasicMaterial
    return Promise.all([texture(s.laptop), texture(s.phone)]).then(([lt, pt]) => {
      lm.map = lt
      pm.map = pt
      lm.needsUpdate = pm.needsUpdate = true
    })
  }

  function opacity(which: 'A' | 'B', o: number) {
    ;((which === 'A' ? laptopA : laptopB).material as THREE.MeshBasicMaterial).opacity = o
    ;((which === 'A' ? phoneA : phoneB).material as THREE.MeshBasicMaterial).opacity = o
    ;(which === 'A' ? laptopA : laptopB).visible = o > 0.001
    ;(which === 'A' ? phoneA : phoneB).visible = o > 0.001
  }

  /* --- Sizing ------------------------------------------------------------ */
  function resize() {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const aspect = w / h
    const compact = aspect < 1.2
    if (compact) {
      phone.position.set(1.05, 0.8, 1.45)
      phoneBaseY = 0.8
    } else {
      phone.position.set(1.55, 1.02, 1.05)
      phoneBaseY = 1.02
    }
    /* Far enough back that the pair's width (about 5.4 units side by side,
       4.5 tucked) fits the frame: z = halfWidth / (tan(fov/2) * aspect). */
    const halfWidth = compact ? 2.25 : 2.7
    camera.position.z = Math.max(8.6, halfWidth / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect))
    camera.lookAt(LOOK)
    camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  resize()

  /* --- Input ------------------------------------------------------------- */
  function onPointerMove(e: PointerEvent) {
    const r = canvas.getBoundingClientRect()
    pointerX = ((e.clientX - r.left) / r.width) * 2 - 1
    pointerY = ((e.clientY - r.top) / r.height) * 2 - 1
    if (dragging) {
      const dx = e.clientX - lastX
      lastX = e.clientX
      dragYaw += dx * 0.008
      dragVel = dx * 0.008
    }
  }
  function onPointerDown(e: PointerEvent) {
    dragging = true
    lastX = e.clientX
    canvas.setPointerCapture(e.pointerId)
    canvas.style.cursor = 'grabbing'
  }
  function onPointerUp(e: PointerEvent) {
    dragging = false
    canvas.releasePointerCapture?.(e.pointerId)
    canvas.style.cursor = 'grab'
  }
  canvas.style.cursor = 'grab'
  canvas.style.touchAction = 'pan-y'
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerUp)

  /* Ends any slide change in progress at once, so a new one always starts
     from a settled state: one screen fully shown, the other hidden. Without
     this, a second change arriving mid-fade (or while the stage was paused
     off screen) loaded its screens into the material still fading in. */
  function settle() {
    if (!transition) return
    front = front === 'A' ? 'B' : 'A'
    opacity(front, 1)
    opacity(front === 'A' ? 'B' : 'A', 0)
    accentFrom.copy(accentTo)
    rim.color.copy(accentTo)
    rim2.color.copy(accentTo)
    transition = null
  }

  /* --- Loop -------------------------------------------------------------- */
  const clock = new THREE.Timer()
  let px = 0
  let py = 0

  function frame() {
    raf = 0
    if (disposed) return
    clock.update()
    const t = clock.getElapsed()
    const now = performance.now()

    /* Slide transition: turn away, swap at the midpoint, turn back. */
    let turn = 0
    if (transition) {
      const p = TRANSITION_MS ? Math.min(1, (now - transition.start) / TRANSITION_MS) : 1
      turn = Math.sin(p * Math.PI) * 0.9
      const back = front === 'A' ? 'B' : 'A'
      const fade = easeInOut(Math.min(1, Math.max(0, (p - 0.35) / 0.3)))
      opacity(back, fade)
      opacity(front, 1 - fade)
      rim.color.copy(accentFrom).lerp(accentTo, easeInOut(p))
      rim2.color.copy(rim.color)
      if (p >= 1) {
        front = back
        opacity(front, 1)
        opacity(front === 'A' ? 'B' : 'A', 0)
        accentFrom.copy(accentTo)
        transition = null
      }
    }

    /* Drag: follow the hand; on release, drift back to rest. */
    if (!dragging) {
      dragYaw *= 0.92
      dragYaw += dragVel
      dragVel *= 0.85
    }

    const motion = reducedMotion ? 0 : 1
    px = lerp(px, pointerX, 0.06)
    py = lerp(py, pointerY, 0.06)
    rig.rotation.y = -0.18 + dragYaw + turn + motion * (px * 0.12 + scroll * 0.6)
    rig.rotation.x = motion * (py * 0.05 + scroll * 0.12)
    rig.position.y = motion * (Math.sin(t * 0.8) * 0.06 - scroll * 0.5)
    phone.position.y = phoneBaseY + motion * Math.sin(t * 0.8 + 1.2) * 0.05

    renderer.render(scene, camera)
    if (visible) raf = requestAnimationFrame(frame)
  }

  function kick() {
    if (!raf && visible && !disposed) raf = requestAnimationFrame(frame)
  }

  /* First paint once the first slide's screens are in. If the visitor (or
     the auto-cycle) chose another slide while they loaded, paint that one. */
  let ready = false
  const first = current
  setScreens(first, 'A').then(async () => {
    if (disposed) return
    if (current !== first) {
      await setScreens(current, 'A')
      if (disposed) return
      accentFrom.set(slides[current]!.accent)
      accentTo.copy(accentFrom)
      rim.color.copy(accentFrom)
      rim2.color.copy(accentFrom)
    }
    ready = true
    opacity('A', 1)
    opacity('B', 0)
    kick()
    opts.onReady()
    /* Warm the rest in the background so later slides switch instantly. */
    slides.forEach((s, i) => {
      if (i !== current) void Promise.all([texture(s.laptop), texture(s.phone)]).catch(() => {})
    })
  })

  return {
    setSlide(index) {
      if (index === current || !slides[index]) return
      current = index
      if (!ready) return // the first paint picks up `current`
      settle()
      const back = front === 'A' ? 'B' : 'A'
      void setScreens(index, back).then(() => {
        if (disposed || current !== index) return
        settle()
        /* The back screen may have been re-targeted by a newer change that
           then lost the race; make sure it shows this slide. */
        return setScreens(index, front === 'A' ? 'B' : 'A').then(() => {
          if (disposed || current !== index) return
          accentTo.set(slides[index]!.accent)
          transition = { from: 0, to: index, start: performance.now() }
          kick()
        })
      })
    },
    setScroll(progress) {
      scroll = Math.max(0, Math.min(1, progress))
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
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerUp)
      disposables.forEach((d) => d.dispose())
      renderer.dispose()
    },
  }
}
