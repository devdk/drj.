import * as THREE from 'three'

/* ==========================================================================
   CYLINDER STAGE — the hero's carousel, in plain three.js

   The four featured projects as cards bent around one giant cylinder. The
   card facing you is the project on stage. A card fades out as it turns
   away round the side and is gone by the time it reaches the back, then
   fades in again as it comes round to the front, so only the cards facing
   you are ever seen. The drum itself is a frosted glass body, lit at its
   edges, so its shape comes from light on glass rather than drawn lines.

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
  /** The real live site, 16:10: what the cursor uncovers under the artwork. */
  live?: string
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
  /** Share of the canvas width the front card fills on a wide canvas
      (640px wide and landscape). Smaller canvases always use 0.92. */
  wideShare?: number
  /** Called every frame with the drum's turning speed (radians/second),
      and with 0 once it comes to rest. */
  onSpin?: (speed: number) => void
  /** Once, shortly after the drum lands, draw one stroke across the front
      card by itself, so the reveal shows what it does before anyone has to
      be told. For hover devices; off under reduced motion. */
  demo?: boolean
  /** How many times each slide appears round the drum (default 1). */
  copies?: number
  /** On a wide canvas, dissolve cards as they turn to the left (where the
      hero's text is) instead of showing both neighbours. */
  fadeLeft?: boolean
}

const TAU = Math.PI * 2
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** Wrap an angle to (-π, π]. */
const wrap = (a: number) => a - TAU * Math.round(a / TAU)

/** Draw the artwork into a canvas with rounded corners (no outline: the
    glass behind the card is what frames it). */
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
  return c
}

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

/* The trail the cursor leaves on the front card, in the card's own UV space
   (16:10): advected through a slowly turning curl-noise field so it swirls
   like ink in water, faded each frame, with a soft splat at the pointer that
   grows with its speed. Same method as the About page's reveal. */
const TRAIL_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D prev;
uniform vec2 pointer;
uniform vec2 velocity;
uniform float strength;
uniform float decay;
uniform float time;
${NOISE}
void main() {
  vec2 q = vUv * vec2(1.6, 1.0) * 2.4;
  float e = 0.02;
  float n1 = snoise(q + vec2(0.0, e) + time * 0.07);
  float n2 = snoise(q - vec2(0.0, e) + time * 0.07);
  float n3 = snoise(q + vec2(e, 0.0) + time * 0.07);
  float n4 = snoise(q - vec2(e, 0.0) + time * 0.07);
  vec2 curl = vec2(n1 - n2, -(n3 - n4)) / (2.0 * e);
  vec2 d = (vUv - pointer) * vec2(1.6, 1.0);
  float near = exp(-dot(d, d) / 0.03);
  vec2 flow = curl * 0.0012 + velocity * near * 0.4;
  float v = texture2D(prev, vUv - flow).r * decay;
  float splat = exp(-dot(d, d) / 0.012) * strength;
  gl_FragColor = vec4(min(1.0, v + splat), 0.0, 0.0, 1.0);
}
`

/* A card: the artwork, and under it the live site, uncovered where the
   trail is. The liquid edge is cut with moving noise and traced by a thin
   light rim. The photo layers themselves never move. */
const CARD_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D map;
uniform sampler2D live;
uniform sampler2D trail;
uniform float hasMap;
uniform float hasLive;
uniform float reveal;
uniform float opacity;
uniform float shade;
uniform float time;
uniform float echo;       // 1 for the card's reflection in the floor
${NOISE}
void main() {
  if (hasMap < 0.5) discard;
  vec4 art = texture2D(map, vUv);
  if (art.a < 0.02) discard;
  float mask = 0.0;
  float rim = 0.0;
  if (reveal > 0.001 && hasLive > 0.5) {
    float t = texture2D(trail, vUv).r * reveal;
    vec2 q = vUv * vec2(1.6, 1.0);
    float n = snoise(q * 5.0 + time * 0.25) * 0.5 + snoise(q * 13.0 - time * 0.4) * 0.25;
    float v = t + n * 0.16 * smoothstep(0.0, 0.5, t);
    mask = smoothstep(0.2, 0.28, v);
    rim = smoothstep(0.13, 0.2, v) - smoothstep(0.2, 0.28, v);
  }
  vec3 col = mix(art.rgb, texture2D(live, vUv).rgb, mask) * shade;
  col += rim * vec3(0.55, 0.62, 0.7);
  float a = art.a * opacity;
  if (echo > 0.5) {
    // The reflection: strongest where the card meets the floor, gone
    // within half the card's height, and a little darker than the card.
    col *= 0.7;
    a *= 0.34 * pow(max(0.0, 1.0 - vUv.y * 1.8), 2.0);
    if (a < 0.003) discard;
  }
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}
`

const QUAD_VERT = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`
const CARD_VERT = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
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

export function createCylinderStage(canvas: HTMLCanvasElement, opts: Options): CylinderStage {
  const { slides, reducedMotion } = opts
  const N = slides.length
  /* Each project can go on the drum more than once (`copies`), spaced
     evenly; a slide's copies are PERIOD apart. The hero uses one copy: two
     put the neighbours in view but force the front card down to a third of
     the frame, and the large front card is the point. */
  const COPIES = Math.max(1, Math.round(opts.copies ?? 1))
  const SLOTS = N * COPIES
  const STEP = TAU / SLOTS
  const PERIOD = N * STEP

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)

  /* --- The drum ---------------------------------------------------------- */
  const R = 3.2
  /* Each card takes 78% of its share of the circle; the rest is the gap
     through which the far side of the drum shows. */
  const ARC = STEP * 0.86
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

  /* Outward faces only: there is no inside of the drum to see. The cards
     are transparent so they can fade, with an alpha cut-out for the rounded
     corners. Two visible cards never overlap on screen (a card is gone
     before it could pass behind another), so draw order cannot matter. */
  /* --- The cursor's trail (ping-pong render targets) ---------------------- */
  const TW = 320
  const TH = 200
  const rtOpts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }
  const trailA = track(new THREE.WebGLRenderTarget(TW, TH, rtOpts))
  const trailB = track(new THREE.WebGLRenderTarget(TW, TH, rtOpts))
  let trailRead = trailA
  let trailWrite = trailB
  const trailUniforms = {
    prev: { value: trailRead.texture as THREE.Texture },
    pointer: { value: new THREE.Vector2(0.5, 0.5) },
    velocity: { value: new THREE.Vector2() },
    strength: { value: 0 },
    decay: { value: 0.98 },
    time: { value: 0 },
  }
  const trailScene = new THREE.Scene()
  const trailCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  trailScene.add(
    new THREE.Mesh(
      track(new THREE.PlaneGeometry(2, 2)),
      track(new THREE.ShaderMaterial({ uniforms: trailUniforms, vertexShader: QUAD_VERT, fragmentShader: TRAIL_FRAG, depthTest: false, depthWrite: false })),
    ),
  )
  let trailLive = 0 // time of the last splat; the trail runs for a few seconds after
  let trailDirty = false
  function clearTrail() {
    for (const rt of [trailA, trailB]) {
      renderer.setRenderTarget(rt)
      renderer.setClearColor(0x000000, 1)
      renderer.clear()
    }
    renderer.setRenderTarget(null)
    renderer.setClearColor(0x000000, 0)
    trailDirty = false
  }

  const blank = track(new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1))
  blank.needsUpdate = true
  const fronts: THREE.ShaderMaterial[] = []
  const cards: THREE.Mesh[] = []
  for (let k = 0; k < SLOTS; k++) {
    const front = track(
      new THREE.ShaderMaterial({
        uniforms: {
          map: { value: blank },
          live: { value: blank },
          trail: { value: trailRead.texture },
          hasMap: { value: 0 },
          hasLive: { value: 0 },
          reveal: { value: 0 },
          opacity: { value: 0 },
          shade: { value: 1 },
          time: { value: 0 },
          echo: { value: 0 },
        },
        vertexShader: CARD_VERT,
        fragmentShader: CARD_FRAG,
        transparent: true,
        side: THREE.FrontSide,
      }),
    )
    const card = new THREE.Mesh(cardGeo, front)
    card.rotation.y = k * STEP
    card.userData.index = k % N
    card.userData.slot = k
    drum.add(card)
    fronts.push(front)
    cards.push(card)
  }

  /* The glass body. An open cylinder just inside the cards and a little
     taller than them, drawn before them (so a card always sits on top) and
     without writing depth. Its look is all fresnel: nearly clear where the
     surface faces you, brightening towards the silhouette and along the top
     and bottom rims, with one soft vertical sheen from a fixed light. The
     tint takes the colour of the project in front. Both faces are drawn,
     the far one fainter, so the drum reads as a hollow glass tube. */
  const GH = H + 0.2 // ends at the floor, so the tube stands on it
  const glassUniforms = {
    tint: { value: new THREE.Color(slides[opts.initial]!.accent) },
  }
  const glassMat = track(
    new THREE.ShaderMaterial({
      uniforms: glassUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec3 vN;
        varying vec3 vV;
        varying float vY;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = -mv.xyz;
          vY = uv.y;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 tint;
        varying vec3 vN;
        varying vec3 vV;
        varying float vY;
        void main() {
          vec3 n = normalize(gl_FrontFacing ? vN : -vN);
          vec3 v = normalize(vV);
          float facing = abs(dot(n, v));
          float fres = pow(1.0 - facing, 2.6);
          float edge = pow(1.0 - facing, 7.0);
          // Rims: a soft brightening at the top and bottom edges of the tube.
          float rim = (smoothstep(0.86, 1.0, vY) + smoothstep(0.14, 0.0, vY)) * (gl_FrontFacing ? 1.0 : 0.0);
          // One soft vertical sheen, from a light up and to the left.
          vec3 l = normalize(vec3(-0.55, 0.35, 0.75));
          float sheen = pow(max(dot(reflect(-l, n), v), 0.0), 18.0);
          float back = gl_FrontFacing ? 1.0 : 0.15;
          float a = (0.01 + fres * 0.12 + edge * 0.5 + rim * 0.1 + sheen * 0.12) * back;
          // Fade out at the very top and bottom, so the tube has no hard end.
          a *= smoothstep(0.0, 0.1, vY) * smoothstep(1.0, 0.9, vY);
          vec3 col = mix(vec3(1.0), tint, 0.35) * (0.8 + 0.6 * sheen);
          gl_FragColor = vec4(col, a);
        }
      `,
    }),
  )
  const glass = new THREE.Mesh(track(new THREE.CylinderGeometry(R * 0.985, R * 0.985, GH, 128, 1, true)), glassMat)
  glass.renderOrder = 0
  drum.add(glass)
  cards.forEach((c) => (c.renderOrder = 1))
  const tintTarget = new THREE.Color(slides[opts.initial]!.accent)

  /* --- The floor and the reflection -------------------------------------- *
     The drum stands on a dark, glossy floor just below the cards and is
     reflected in it: each card again, mirrored about the floor, fading out
     within half its height. The reflection's materials share the cards'
     uniforms (images, trail, reveal, shade), so it shows exactly what the
     card shows, live site and all; only its own opacity and the echo flag
     differ. Never picked by the pointer. */
  const FLOOR = -H / 2 - 0.1
  const mirror = new THREE.Group()
  mirror.scale.y = -1
  mirror.position.y = 2 * FLOOR
  tilt.add(mirror)
  const echoes: THREE.Mesh[] = []
  const echoMats: THREE.ShaderMaterial[] = []
  for (let k = 0; k < SLOTS; k++) {
    const src = fronts[k]!
    const mat = track(
      new THREE.ShaderMaterial({
        uniforms: { ...src.uniforms, opacity: { value: 0 }, echo: { value: 1 } },
        vertexShader: CARD_VERT,
        fragmentShader: CARD_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
      }),
    )
    const echo = new THREE.Mesh(cardGeo, mat)
    echo.rotation.y = k * STEP
    echo.renderOrder = 1
    mirror.add(echo)
    echoes.push(echo)
    echoMats.push(mat)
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
      for (let k = i; k < SLOTS; k += N) {
        fronts[k]!.uniforms.map!.value = tex
        fronts[k]!.uniforms.hasMap!.value = 1
      }
    })
  }
  const liveLoader = new THREE.TextureLoader()
  function loadLive(i: number) {
    const src = slides[i]!.live
    if (!src) return Promise.resolve()
    return new Promise<void>((resolve) => {
      liveLoader.load(
        src,
        (tex) => {
          if (disposed) return resolve()
          track(tex)
          tex.colorSpace = THREE.SRGBColorSpace
          tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
          for (let k = i; k < SLOTS; k += N) {
            fronts[k]!.uniforms.live!.value = tex
            fronts[k]!.uniforms.hasLive!.value = 1
          }
          resolve()
        },
        undefined,
        () => resolve(),
      )
    })
  }

  /* --- State ------------------------------------------------------------- */
  let current = opts.initial
  /* `angle` is the drum's rotation; card i faces the camera at -i·STEP. It is
     kept continuous (never wrapped), so turning from the last card to the
     first goes forwards rather than spinning back through the others. */
  let target = -current * STEP
  /* The entrance: the drum starts a card and a half round and spins in,
     cards arriving from the right, to land on the first project as the
     hero's sentence finishes rising. Once, and not under reduced motion. */
  let angle = reducedMotion ? target : target + STEP * 1.5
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
  let fadeLeft = false

  /** The equivalent of card i's resting angle nearest to where the drum is. */
  const restFor = (i: number) => {
    const base = -i * STEP
    return base + PERIOD * Math.round((angle - base) / PERIOD)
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
    /* Phone framing (card filling the width, aimed higher) for a small or
       portrait canvas; the wide framing for anything else. Decided by size
       as well as shape, so a big near-square canvas on a desktop does not
       get the phone framing. */
    const compact = w < 640 || aspect < 1
    fadeLeft = !compact && Boolean(opts.fadeLeft)
    /* Distance so the front card's chord fills a set share of the width:
       about 60% on a wide screen, nearly all of it on a narrow one. */
    const chord = 2 * R * Math.sin(ARC / 2)
    const share = compact ? 0.92 : (opts.wideShare ?? 0.62)
    const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const dist = chord / share / (2 * halfTan * aspect)
    /* …and never so close that the card is taller than the frame. */
    const distH = H / (compact ? 0.66 : 0.72) / (2 * halfTan)
    camera.position.set(0, 0.5, R + Math.max(dist, distH))
    /* Aim between the axis and the front card, so the card in front sits
       in the middle of the frame with the far side of the drum above it. */
    camera.lookAt(0, compact ? -0.08 : -0.32, R * 0.55)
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
      const found = pick(e)
      canvas.style.cursor = found ? 'pointer' : 'grab'
      /* The site cursor's label: LIVE over the card in front (whose live
         site the pointer is uncovering), DRAG elsewhere on the drum. */
      const onFront = Boolean(found && found.object.userData.index === current && frontSlot(found.object.userData.slot as number))
      canvas.dataset.cursor = onFront && slides[current]!.live ? 'LIVE' : 'DRAG'
      /* Over the card in front: paint the trail at that point on the card. */
      if (found && found.object.userData.index === current && found.uv && frontSlot(found.object.userData.slot as number)) {
        const u = found.uv
        const now = performance.now()
        const p = trailUniforms.pointer.value
        const vx = u.x - p.x
        const vy = u.y - p.y
        const fresh = now - lastSplat > 120
        p.set(u.x, u.y)
        trailUniforms.velocity.value.set(fresh ? 0 : vx, fresh ? 0 : vy)
        const speed = Math.hypot(vx * 1.6, vy)
        trailUniforms.strength.value = Math.min(0.9, 0.22 + (fresh ? 0 : speed * 14))
        lastSplat = now
        trailLive = now
        realTouch = now
        kick()
      }
    }
  }
  let realTouch = -1e9
  let demoStart = 0
  let lastSplat = -1e9
  /** True when slot k is the card squarely facing the camera. */
  function frontSlot(k: number) {
    return Math.cos(wrap(k * STEP + drum.rotation.y)) > 0.97
  }
  function pick(e: PointerEvent) {
    const r = canvas.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1))
    ray.setFromCamera(ndc, camera)
    return ray.intersectObjects(cards, false).find((h) => (h.object as THREE.Mesh).visible) ?? null
  }
  function hit(e: PointerEvent): number | null {
    const found = pick(e)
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
        trailDirty = true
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
    if (i !== current) trailDirty = true
    current = i
    const base = -i * STEP
    target = base + PERIOD * Math.round((landing - base) / PERIOD)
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
  const start = last
  let prevRot = 0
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
    mirror.rotation.y = drum.rotation.y
    const spinSpeed = dt > 0 ? (drum.rotation.y - prevRot) / dt : 0
    prevRot = drum.rotation.y
    opts.onSpin?.(spinSpeed)
    tilt.rotation.x = 0.06 + motion * (py * 0.05 + scroll * 0.28)
    tilt.rotation.z = -0.035 + motion * px * -0.03
    tilt.position.y = -motion * scroll * 0.6

    /* The glass takes the colour of the project in front. */
    tintTarget.set(slides[current]!.accent)
    glassUniforms.tint.value.lerp(tintTarget, 1 - Math.exp(-dt * 4))

    /* The demonstration stroke: a pointer that is not there, drawn across
       the card along a gentle S, as if someone had just swept a hand over
       it. It stops the moment a real pointer touches the card. */
    if (demoStart > 0) {
      const p = (now - demoStart) / 1500
      if (p >= 1 || now - realTouch < 1000) demoStart = 0
      else if (p > 0) {
        const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2
        const x = 0.12 + 0.76 * e
        const y = 0.5 + Math.sin(e * Math.PI * 2) * 0.16
        const ptr = trailUniforms.pointer.value
        trailUniforms.velocity.value.set(x - ptr.x, y - ptr.y)
        ptr.set(x, y)
        trailUniforms.strength.value = 0.55
        lastSplat = now
        trailLive = now
      }
    }

    /* The trail: advance it while it is still fading out. */
    const trailOn = now - trailLive < 4500 || demoStart > 0
    if (trailDirty) clearTrail()
    if (trailOn) {
      const t = (now - start) / 1000
      trailUniforms.prev.value = trailRead.texture
      trailUniforms.time.value = t
      trailUniforms.decay.value = Math.pow(0.982, dt * 60)
      if (now - lastSplat > 60) trailUniforms.strength.value = 0
      renderer.setRenderTarget(trailWrite)
      renderer.render(trailScene, trailCam)
      renderer.setRenderTarget(null)
      const swap = trailRead
      trailRead = trailWrite
      trailWrite = swap
      trailUniforms.velocity.value.multiplyScalar(0.8)
    }
    const time = (now - start) / 1000

    /* Each card by how squarely it faces the camera: full in front, dimming
       and fading as it turns away, and gone before it is side-on, so the
       backs of the drum are never seen. Coming round, the same in reverse. */
    for (let k = 0; k < SLOTS; k++) {
      const theta = wrap(k * STEP + drum.rotation.y)
      const facing = Math.cos(theta)
      /* Which side of the drum the card is on, as seen: +1 right, -1 left. */
      const side = Math.sin(theta)
      let o = smoothstep(0.45, 0.98, facing)
      /* On a wide canvas the left of the drum is under the sentence, so a
         card turning that way dissolves before it gets there. */
      if (fadeLeft) o *= smoothstep(-0.42, -0.05, side)
      const m = fronts[k]!
      const u = m.uniforms
      u.opacity!.value = textures[k % N] ? o : 0
      cards[k]!.visible = u.opacity!.value > 0.002
      echoMats[k]!.uniforms.opacity!.value = u.opacity!.value
      echoes[k]!.visible = cards[k]!.visible
      u.shade!.value = 0.4 + 0.6 * smoothstep(0.78, 0.995, facing)
      u.reveal!.value = k % N === current ? smoothstep(0.9, 0.99, facing) : 0
      u.trail!.value = trailRead.texture
      u.time!.value = time
    }

    renderer.render(scene, camera)

    const tint = glassUniforms.tint.value
    const tintDone = Math.abs(tint.r - tintTarget.r) + Math.abs(tint.g - tintTarget.g) + Math.abs(tint.b - tintTarget.b) < 0.004
    const settled = !trailOn && tintDone && !dragging && Math.abs(target - angle) < 0.0005 && Math.abs(px - pointerX) < 0.001 && Math.abs(py - pointerY) < 0.001
    if (visible && !settled) raf = requestAnimationFrame(frame)
    else opts.onSpin?.(0)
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
      clearTrail()
      /* After the entrance has landed: the one demonstration stroke. */
      if (opts.demo && !reducedMotion) {
        window.setTimeout(() => {
          if (disposed) return
          demoStart = performance.now()
          kick()
        }, 1500)
      }
      return Promise.all(slides.map((_, i) => Promise.all([load(i), loadLive(i)]).then(kick)))
    })
    .catch(() => {})

  return {
    setSlide(index) {
      if (!slides[index] || index === current) return
      current = index
      target = restFor(index)
      trailDirty = true
      trailLive = 0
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
