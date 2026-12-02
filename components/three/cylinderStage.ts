import * as THREE from 'three'

/* ==========================================================================
   CYLINDER STAGE — the hero's carousel, in plain three.js

   The four featured projects as cards bent around one giant cylinder. The
   card facing you is the project on stage; the others curve away round the
   sides and the backs of the far ones show, darkened, through the gaps, so
   the drum reads as a solid object rather than a strip of images.

   Who moves it:
     1. Tabs     — the hero's tabs (and its auto-cycle) turn the drum to a
                   card by the shortest way round.
     2. Drag     — the visitor spins it; on release it carries on with the
                   throw, then settles on the nearest card and tells the
                   hero, so the tabs follow the drum.
     3. Scroll   — as the hero scrolls out, the drum turns a little further
                   and tips back.
     4. Pointer  — a few degrees of tilt towards the cursor.
   Under reduced motion the drum still turns to a chosen card, but cuts
   there, and nothing else moves.

   Clicking the card in front opens its case study; clicking one at the side
   brings it round. Rendering stops while the hero is off screen or the tab
   is hidden, and destroy() releases everything it made.
   ========================================================================== */

export type CylinderSlide = {
  slug: string
  /** The project's colour (used by the hero's light, kept for parity). */
  accent: string
  /** The featured artwork, 16:10. */
  image: string
}

export type CylinderStage = {
  setSlide: (index: number) => void
  setScroll: (progress: number) => void
  setVisible: (visible: boolean) => void
  destroy: () => void
}

type Options = {
  slides: CylinderSlide[]
  initial: number
  reducedMotion: boolean
  onReady: () => void
  /** The drum came to rest on a card after a drag or a side-card click. */
  onSettle: (index: number) => void
  /** The front card was clicked. */
  onOpen: (index: number) => void
}

const TAU = Math.PI * 2
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** Wrap an angle to (-π, π]. */
const wrap = (a: number) => a - TAU * Math.round(a / TAU)

/** Draw the artwork into a canvas with rounded corners and a hairline edge,
    so the bent card has a finished border without any extra geometry. */
function cardCanvas(img: HTMLImageElement, w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  const r = Math.round(h * 0.035)
  ctx.beginPath()
  ctx.roundRect(1, 1, w - 2, h - 2, r)
  ctx.save()
  ctx.clip()
  ctx.drawImage(img, 0, 0, w, h)
  ctx.restore()
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.stroke()
  return c
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

export function createCylinderStage(canvas: HTMLCanvasElement, opts: Options): CylinderStage {
  const { slides, reducedMotion } = opts
  const N = slides.length
  const STEP = TAU / N

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)

  /* --- The drum ---------------------------------------------------------- */
  const R = 3.2
  /* Each card takes 78% of its share of the circle; the rest is the gap
     through which the far side of the drum shows. */
  const ARC = STEP * 0.78
  const H = (R * ARC) / 1.6 // keeps the bent card at the artwork's 16:10

  const drum = new THREE.Group()
  const tilt = new THREE.Group() // pointer and scroll tilt, around the drum
  tilt.add(drum)
  scene.add(tilt)

  const disposables: { dispose: () => void }[] = []
  const track = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x)

  /* One bent panel, centred on angle 0 (facing +z, the camera). Cylinder UVs
     run with the angle, which runs left to right as seen from the front, so
     the artwork is not mirrored. */
  const cardGeo = track(new THREE.CylinderGeometry(R, R, H, 64, 1, true, -ARC / 2, ARC))

  /* Opaque with an alpha cut-out for the rounded corners, rather than
     transparent: opaque surfaces are depth-tested, never depth-sorted, so
     the cards cannot swap draw order as the drum turns. */
  const fronts: THREE.MeshBasicMaterial[] = []
  const backs: THREE.MeshBasicMaterial[] = []
  const cards: THREE.Mesh[] = []
  slides.forEach((_, i) => {
    const front = track(new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.FrontSide, toneMapped: false, color: 0x000000 }))
    /* The inside of the drum: the same print seen from behind, dark. */
    const back = track(new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.BackSide, toneMapped: false, color: 0x000000 }))
    const card = new THREE.Mesh(cardGeo, front)
    const inner = new THREE.Mesh(cardGeo, back)
    card.rotation.y = i * STEP
    inner.rotation.y = i * STEP
    card.userData.index = i
    drum.add(inner, card)
    fronts.push(front)
    backs.push(back)
    cards.push(card)
  })

  /* Two hairline rings mark the top and bottom of the cylinder, so its full
     volume is drawn even where there is no card. */
  const ringMat = track(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.14 }))
  for (const y of [H / 2 + 0.16, -H / 2 - 0.16]) {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 160; i++) {
      const a = (i / 160) * TAU
      pts.push(new THREE.Vector3(Math.sin(a) * R, y, Math.cos(a) * R))
    }
    const ring = new THREE.Line(track(new THREE.BufferGeometry().setFromPoints(pts)), ringMat)
    drum.add(ring)
  }

  /* --- Textures, front card first -------------------------------------- */
  const textures: (THREE.Texture | null)[] = slides.map(() => null)
  function load(i: number) {
    if (textures[i]) return Promise.resolve()
    return loadImage(slides[i]!.image).then((img) => {
      if (disposed) return
      const tex = track(new THREE.CanvasTexture(cardCanvas(img, 1600, 1000)))
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
      textures[i] = tex
      fronts[i]!.map = tex
      backs[i]!.map = tex
      fronts[i]!.color.set(0xffffff)
      fronts[i]!.needsUpdate = backs[i]!.needsUpdate = true
    })
  }

  /* --- State ------------------------------------------------------------- */
  let current = opts.initial
  /* `angle` is the drum's rotation; card i faces the camera at -i·STEP. It is
     kept continuous (never wrapped), so turning from the last card to the
     first goes forwards rather than spinning back through the others. */
  let angle = -current * STEP
  let target = angle
  let velocity = 0
  let dragging = false
  let dragMoved = 0
  let lastX = 0
  let lastT = 0
  let scroll = 0
  let pointerX = 0
  let pointerY = 0
  let px = 0
  let py = 0
  let visible = true
  let raf = 0
  let disposed = false
  let ready = false

  /** The equivalent of card i's resting angle nearest to where the drum is. */
  const restFor = (i: number) => {
    const base = -i * STEP
    return base + TAU * Math.round((angle - base) / TAU)
  }
  /** The card nearest the front for a given drum angle. */
  const indexAt = (a: number) => ((Math.round(-a / STEP) % N) + N) % N

  /* --- Sizing ------------------------------------------------------------ */
  function resize() {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    const aspect = w / h
    camera.aspect = aspect
    /* Distance so the front card's chord fills a set share of the width:
       about 60% on a wide screen, nearly all of it on a narrow one. */
    const chord = 2 * R * Math.sin(ARC / 2)
    const share = aspect < 1.2 ? 0.92 : 0.62
    const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const dist = chord / share / (2 * halfTan * aspect)
    /* …and never so close that the card is taller than the frame. */
    const distH = H / 0.66 / (2 * halfTan)
    camera.position.set(0, 0.5, R + Math.max(dist, distH))
    /* Aim between the axis and the front card, so the card in front sits
       in the middle of the frame with the far side of the drum above it. */
    camera.lookAt(0, aspect < 1.2 ? -0.08 : -0.32, R * 0.55)
    camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  resize()

  /* --- Input ------------------------------------------------------------- */
  const ray = new THREE.Raycaster()
  const ndc = new THREE.Vector2()

  function onPointerMove(e: PointerEvent) {
    const r = canvas.getBoundingClientRect()
    pointerX = ((e.clientX - r.left) / r.width) * 2 - 1
    pointerY = ((e.clientY - r.top) / r.height) * 2 - 1
    if (dragging) {
      const now = performance.now()
      const dx = e.clientX - lastX
      dragMoved += Math.abs(dx)
      lastX = e.clientX
      const d = dx * 0.0065
      angle += d
      target = angle
      /* Radians per 16ms frame, smoothed, and capped so a flick turns the
         drum one or two cards rather than an arbitrary number. */
      const v = (d / Math.max(8, now - lastT)) * 16
      velocity = Math.max(-0.09, Math.min(0.09, velocity * 0.6 + v * 0.4))
      lastT = now
      kick()
    } else {
      canvas.style.cursor = hit(e) !== null ? 'pointer' : 'grab'
    }
  }
  function hit(e: PointerEvent): number | null {
    const r = canvas.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1))
    ray.setFromCamera(ndc, camera)
    const found = ray.intersectObjects(cards, false)[0]
    return found ? (found.object.userData.index as number) : null
  }
  function onPointerDown(e: PointerEvent) {
    dragging = true
    dragMoved = 0
    velocity = 0
    lastX = e.clientX
    lastT = performance.now()
    canvas.setPointerCapture(e.pointerId)
    canvas.style.cursor = 'grabbing'
  }
  function onPointerUp(e: PointerEvent) {
    if (!dragging) return
    dragging = false
    canvas.releasePointerCapture?.(e.pointerId)
    canvas.style.cursor = 'grab'
    if (dragMoved < 6) {
      /* A click, not a drag. */
      const i = hit(e)
      if (i === null) return
      if (i === current) opts.onOpen(i)
      else {
        current = i
        target = restFor(i)
        opts.onSettle(i)
        kick()
      }
      return
    }
    /* Carry the throw, then settle on the nearest card. */
    const landing = angle + velocity * 14
    const i = indexAt(landing)
    current = i
    const base = -i * STEP
    target = base + TAU * Math.round((landing - base) / TAU)
    opts.onSettle(i)
    kick()
  }
  canvas.style.cursor = 'grab'
  canvas.style.touchAction = 'pan-y'
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerUp)

  /* --- Loop -------------------------------------------------------------- */
  let last = performance.now()
  function frame() {
    raf = 0
    if (disposed) return
    const now = performance.now()
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now

    if (!dragging) {
      /* Critically damped approach: quick, no overshoot, frame-rate
         independent. Instant under reduced motion. */
      const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 5.5)
      angle += (target - angle) * k
    }

    const motion = reducedMotion ? 0 : 1
    const lk = 1 - Math.exp(-dt * 4)
    px += (pointerX - px) * lk
    py += (pointerY - py) * lk

    drum.rotation.y = angle + motion * scroll * 0.55
    tilt.rotation.x = 0.06 + motion * (py * 0.05 + scroll * 0.28)
    tilt.rotation.z = -0.035 + motion * px * -0.03
    tilt.position.y = -motion * scroll * 0.6

    /* Light falls off round the drum: the front card at full brightness,
       the sides dimming as they turn away, the inside darker still. */
    for (let i = 0; i < N; i++) {
      const facing = Math.cos(wrap(i * STEP + drum.rotation.y))
      if (textures[i]) fronts[i]!.color.setScalar(0.3 + 0.7 * smoothstep(-0.1, 0.95, facing))
      backs[i]!.color.setScalar(textures[i] ? 0.16 : 0)
    }

    renderer.render(scene, camera)

    const settled = !dragging && Math.abs(target - angle) < 0.0005 && Math.abs(px - pointerX) < 0.001 && Math.abs(py - pointerY) < 0.001
    if (visible && !settled) raf = requestAnimationFrame(frame)
  }
  function kick() {
    if (!raf && visible && !disposed) {
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
  }
  canvas.addEventListener('pointermove', kick)

  /* First paint when the front card is in; the rest follow behind it. */
  load(current)
    .then(() => {
      if (disposed) return
      ready = true
      kick()
      opts.onReady()
      return Promise.all(slides.map((_, i) => load(i).then(kick)))
    })
    .catch(() => {})

  return {
    setSlide(index) {
      if (!slides[index] || index === current) return
      current = index
      target = restFor(index)
      if (ready) kick()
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
      canvas.removeEventListener('pointermove', kick)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerUp)
      disposables.forEach((d) => d.dispose())
      renderer.dispose()
    },
  }
}
