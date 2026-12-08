<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import * as THREE from 'three'
import cardPhotoUrl from '../../挂件.jpg'

const props = defineProps({
  speed: { type: Number, default: 36 },
  cardSpin: { type: Boolean, default: true },
  cardSpinSpeed: { type: Number, default: 36 },
})

const canvasHost = ref(null)

let renderer
let scene
let camera
let treeGroup
let star
let starGlow
let treeAura
let floorGlow
let snow
let snowPositions
let snowVelocities
let fireflies
let resizeObserver
let animationFrame
let clock
let currentRotationSpeed = 0
let currentCardSpinSpeed = 0
let elapsed = 0
let destroyed = false
const cardSpinners = []
const cardGlows = []

const TREE_BOTTOM = -2.42
const TREE_HEIGHT = 4.9
const TREE_RADIUS = 2.48
const TAU = Math.PI * 2

function makeRadialTexture(stops, size = 128) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  stops.forEach(([offset, color]) => gradient.addColorStop(offset, color))
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function makeCardTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 640
  const ctx = canvas.getContext('2d')
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8

  const draw = (image) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    const radius = 30
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(4, 4, 504, 632, radius)
    ctx.clip()
    const bg = ctx.createLinearGradient(0, 0, 512, 640)
    bg.addColorStop(0, '#103c30')
    bg.addColorStop(0.55, '#09251f')
    bg.addColorStop(1, '#061711')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 512, 640)
    ctx.restore()

    ctx.save()
    ctx.beginPath()
    ctx.roundRect(4, 4, 504, 632, radius)
    ctx.lineWidth = 10
    const border = ctx.createLinearGradient(0, 0, 512, 640)
    border.addColorStop(0, '#f8dc8b')
    border.addColorStop(0.35, '#b98536')
    border.addColorStop(0.65, '#ffe7a4')
    border.addColorStop(1, '#8b5e24')
    ctx.strokeStyle = border
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(23, 23, 466, 594, 20)
    ctx.lineWidth = 2
    ctx.strokeStyle = 'rgba(255, 226, 148, .55)'
    ctx.stroke()
    ctx.restore()

    ctx.save()
    ctx.beginPath()
    ctx.roundRect(52, 56, 408, 408, 15)
    ctx.clip()
    ctx.fillStyle = '#0b1714'
    ctx.fillRect(52, 56, 408, 408)
    if (image) {
      ctx.drawImage(image, 0, 0, image.naturalWidth, image.naturalHeight, 52, 56, 408, 408)
    }
    const sheen = ctx.createLinearGradient(52, 56, 460, 464)
    sheen.addColorStop(0, 'rgba(255,255,255,.16)')
    sheen.addColorStop(0.45, 'rgba(255,255,255,0)')
    sheen.addColorStop(1, 'rgba(0,0,0,.18)')
    ctx.fillStyle = sheen
    ctx.fillRect(52, 56, 408, 408)
    ctx.restore()

    ctx.strokeStyle = 'rgba(255, 224, 144, .62)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(52, 56, 408, 408, 15)
    ctx.stroke()

    ctx.save()
    ctx.translate(256, 505)
    ctx.fillStyle = '#f8d988'
    ctx.beginPath()
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? 12 : 5
      const a = -Math.PI / 2 + (i * Math.PI) / 5
      const x = Math.cos(a) * r
      const y = Math.sin(a) * r
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    ctx.save()
    ctx.textAlign = 'center'
    ctx.fillStyle = '#f9e7b4'
    ctx.font = '600 28px Georgia, "Times New Roman", serif'
    ctx.fillText('MERRY CHRISTMAS', 256, 561)
    ctx.fillStyle = 'rgba(211, 237, 226, .65)'
    ctx.font = '500 15px "Segoe UI", Arial, sans-serif'
    ctx.fillText('A LITTLE MOMENT OF LIGHT', 256, 593)
    ctx.restore()

    texture.needsUpdate = true
  }

  draw(null)
  const image = new Image()
  image.onload = () => {
    if (!destroyed) draw(image)
  }
  image.src = cardPhotoUrl
  return texture
}

function makeGlowTexture() {
  return makeRadialTexture([
    [0, 'rgba(255,255,255,1)'],
    [0.18, 'rgba(255,255,255,.92)'],
    [0.48, 'rgba(255,255,255,.28)'],
    [1, 'rgba(255,255,255,0)'],
  ])
}

function addTreeLights() {
  const glowTexture = makeGlowTexture()
  const palette = [
    new THREE.Color('#b9ffdc'),
    new THREE.Color('#64f7ab'),
    new THREE.Color('#ffe3a0'),
    new THREE.Color('#ff9e94'),
    new THREE.Color('#ffffff'),
  ]

  // Soft star-dust that reveals the conical silhouette.
  const dustCount = 2100
  const dustPositions = new Float32Array(dustCount * 3)
  const dustColors = new Float32Array(dustCount * 3)
  for (let i = 0; i < dustCount; i += 1) {
    const t = Math.pow(Math.random(), 0.72)
    const radius = TREE_RADIUS * (1 - t) * (0.92 + Math.random() * 0.12)
    const angle = Math.random() * TAU
    dustPositions[i * 3] = Math.cos(angle) * radius
    dustPositions[i * 3 + 1] = TREE_BOTTOM + t * TREE_HEIGHT
    dustPositions[i * 3 + 2] = Math.sin(angle) * radius
    const pick = Math.random()
    const color = pick < 0.67 ? palette[0] : pick < 0.82 ? palette[1] : pick < 0.93 ? palette[2] : palette[3]
    dustColors[i * 3] = color.r
    dustColors[i * 3 + 1] = color.g
    dustColors[i * 3 + 2] = color.b
  }
  const dustGeometry = new THREE.BufferGeometry()
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3))
  dustGeometry.setAttribute('color', new THREE.BufferAttribute(dustColors, 3))
  const dustMaterial = new THREE.PointsMaterial({
    map: glowTexture,
    size: 0.062,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  treeGroup.add(new THREE.Points(dustGeometry, dustMaterial))

  // Twelve luminous garlands spiralling around the tree form.
  const strandCount = 12
  const pointsPerStrand = 72
  const bulbPositions = new Float32Array(strandCount * pointsPerStrand * 3)
  const bulbColors = new Float32Array(strandCount * pointsPerStrand * 3)
  let bulbIndex = 0
  for (let strand = 0; strand < strandCount; strand += 1) {
    const offset = (strand / strandCount) * TAU
    for (let i = 0; i < pointsPerStrand; i += 1) {
      const t = i / (pointsPerStrand - 1)
      const radius = TREE_RADIUS * (1 - t) * 1.01
      const angle = offset + t * TAU * 3.7
      bulbPositions[bulbIndex * 3] = Math.cos(angle) * radius
      bulbPositions[bulbIndex * 3 + 1] = TREE_BOTTOM + t * TREE_HEIGHT
      bulbPositions[bulbIndex * 3 + 2] = Math.sin(angle) * radius
      const color = i % 11 === 0 ? palette[2] : i % 17 === 0 ? palette[3] : i % 3 === 0 ? palette[4] : palette[0]
      bulbColors[bulbIndex * 3] = color.r
      bulbColors[bulbIndex * 3 + 1] = color.g
      bulbColors[bulbIndex * 3 + 2] = color.b
      bulbIndex += 1
    }
  }
  const bulbGeometry = new THREE.BufferGeometry()
  bulbGeometry.setAttribute('position', new THREE.BufferAttribute(bulbPositions, 3))
  bulbGeometry.setAttribute('color', new THREE.BufferAttribute(bulbColors, 3))
  const bulbMaterial = new THREE.PointsMaterial({
    map: glowTexture,
    size: 0.14,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  treeGroup.add(new THREE.Points(bulbGeometry, bulbMaterial))

  // Faint rings give the eye a clear tree outline without any foliage.
  const ringMaterial = new THREE.LineBasicMaterial({
    color: '#62e6a1',
    transparent: true,
    opacity: 0.2,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  for (let level = 1; level <= 10; level += 1) {
    const t = level / 11
    const radius = TREE_RADIUS * (1 - t) + 0.03
    const ringPoints = []
    for (let i = 0; i <= 80; i += 1) {
      const angle = (i / 80) * TAU
      ringPoints.push(new THREE.Vector3(Math.cos(angle) * radius, TREE_BOTTOM + t * TREE_HEIGHT, Math.sin(angle) * radius))
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(ringPoints)
    treeGroup.add(new THREE.Line(geometry, ringMaterial))
  }

  // A barely-there geometric cone makes the silhouette legible, without foliage.
  const coneWire = new THREE.Mesh(
    new THREE.ConeGeometry(TREE_RADIUS, TREE_HEIGHT, 20, 8, true),
    new THREE.MeshBasicMaterial({
      color: '#62e6a1',
      wireframe: true,
      transparent: true,
      opacity: 0.075,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  coneWire.position.y = TREE_BOTTOM + TREE_HEIGHT / 2
  treeGroup.add(coneWire)

  // A soft emerald aura separates the tree from the midnight sky.
  const auraTexture = makeRadialTexture([
    [0, 'rgba(95, 255, 177, .26)'],
    [0.3, 'rgba(50, 197, 130, .12)'],
    [0.68, 'rgba(25, 110, 93, .035)'],
    [1, 'rgba(10, 40, 42, 0)'],
  ])
  treeAura = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: auraTexture,
      color: '#70f6b6',
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    }),
  )
  treeAura.position.set(0, -0.05, 0)
  treeAura.scale.set(6.5, 6.8, 1)
  treeAura.renderOrder = -2
  treeGroup.add(treeAura)

  const baseRing = new THREE.Mesh(
    new THREE.TorusGeometry(TREE_RADIUS * 0.9, 0.018, 8, 100),
    new THREE.MeshBasicMaterial({
      color: '#f7cf74',
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  baseRing.rotation.x = Math.PI / 2
  baseRing.position.y = TREE_BOTTOM + 0.03
  treeGroup.add(baseRing)
}

function addStar() {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? 0.38 : 0.155
    const angle = -Math.PI / 2 + (i * Math.PI) / 5
    const x = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025,
  })
  geometry.center()

  star = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({ color: '#ffdc83', toneMapped: false }),
  )
  star.position.y = TREE_BOTTOM + TREE_HEIGHT + 0.24
  treeGroup.add(star)

  const glowTexture = makeRadialTexture([
    [0, 'rgba(255,245,205,.96)'],
    [0.18, 'rgba(255,215,112,.55)'],
    [0.52, 'rgba(255,180,65,.12)'],
    [1, 'rgba(255,170,60,0)'],
  ])
  starGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color: '#ffd271',
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  starGlow.position.copy(star.position)
  starGlow.scale.set(2.25, 2.25, 1)
  treeGroup.add(starGlow)
}

function addCards() {
  const cardTexture = makeCardTexture()
  const glowTexture = makeRadialTexture([
    [0, 'rgba(255,215,128,.28)'],
    [0.5, 'rgba(255,185,75,.08)'],
    [1, 'rgba(255,170,50,0)'],
  ])
  const cardSpecs = [
    { t: 0.25, angle: 0.55, size: 0.93, phase: 0.2 },
    { t: 0.32, angle: 2.7, size: 0.84, phase: 1.9 },
    { t: 0.41, angle: 4.7, size: 0.91, phase: 3.4 },
    { t: 0.49, angle: 1.15, size: 0.92, phase: 5.1 },
    { t: 0.58, angle: 3.5, size: 0.84, phase: 0.8 },
    { t: 0.66, angle: 5.45, size: 0.88, phase: 2.6 },
    { t: 0.74, angle: 0.15, size: 0.79, phase: 4.4 },
    { t: 0.81, angle: 2.25, size: 0.71, phase: 1.2 },
  ]

  cardSpecs.forEach((spec) => {
    const radius = TREE_RADIUS * (1 - spec.t) + 0.34
    const anchorY = TREE_BOTTOM + spec.t * TREE_HEIGHT
    const cardRoot = new THREE.Group()
    cardRoot.position.set(Math.cos(spec.angle) * radius, anchorY, Math.sin(spec.angle) * radius)
    cardRoot.rotation.y = spec.angle
    treeGroup.add(cardRoot)

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    glow.position.y = -0.78
    glow.scale.set(1.8 * spec.size, 2.05 * spec.size, 1)
    cardRoot.add(glow)
    cardGlows.push(glow)

    const hangerMaterial = new THREE.LineBasicMaterial({
      color: '#e8bd67',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
    const hangerGeometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.23, 0),
    ])
    cardRoot.add(new THREE.Line(hangerGeometry, hangerMaterial))

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.045 * spec.size, 0.011 * spec.size, 8, 18),
      new THREE.MeshBasicMaterial({ color: '#f2ca72' }),
    )
    ring.position.y = -0.23
    cardRoot.add(ring)

    const spinner = new THREE.Group()
    spinner.position.y = -0.78
    spinner.rotation.y = spec.phase
    cardRoot.add(spinner)
    cardSpinners.push(spinner)

    const width = 0.91 * spec.size
    const height = width * 1.25
    const geometry = new THREE.PlaneGeometry(width, height)
    const frontMaterial = new THREE.MeshBasicMaterial({
      map: cardTexture,
      side: THREE.FrontSide,
      transparent: true,
      alphaTest: 0.04,
      toneMapped: false,
    })
    const backMaterial = frontMaterial.clone()
    const front = new THREE.Mesh(geometry, frontMaterial)
    front.position.z = 0.005
    const back = new THREE.Mesh(geometry, backMaterial)
    back.rotation.y = Math.PI
    back.position.z = -0.005
    spinner.add(front, back)

    const edge = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 0.035, height + 0.035),
      new THREE.MeshBasicMaterial({
        color: '#9d7130',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      }),
    )
    edge.position.z = 0
    spinner.add(edge)
  })
}

function addSnow() {
  const snowTexture = makeRadialTexture([
    [0, 'rgba(255,255,255,1)'],
    [0.25, 'rgba(245,251,255,.82)'],
    [0.6, 'rgba(220,242,255,.18)'],
    [1, 'rgba(220,242,255,0)'],
  ])
  const count = 520
  snowPositions = new Float32Array(count * 3)
  snowVelocities = new Float32Array(count)

  for (let i = 0; i < count; i += 1) {
    snowPositions[i * 3] = (Math.random() - 0.5) * 16
    snowPositions[i * 3 + 1] = (Math.random() - 0.5) * 11
    snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 10 - 1
    snowVelocities[i] = 0.16 + Math.random() * 0.36
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3))
  const material = new THREE.PointsMaterial({
    map: snowTexture,
    color: '#f4fbff',
    size: 0.075,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  snow = new THREE.Points(geometry, material)
  scene.add(snow)
}

function addFireflies() {
  const glowTexture = makeRadialTexture([
    [0, 'rgba(255,255,255,1)'],
    [0.25, 'rgba(255,236,170,.75)'],
    [0.65, 'rgba(255,215,120,.12)'],
    [1, 'rgba(255,200,90,0)'],
  ])
  const count = 115
  const positions = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 9
    positions[i * 3 + 1] = (Math.random() - 0.5) * 7.5
    positions[i * 3 + 2] = (Math.random() - 0.5) * 4 - 1
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  fireflies = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      map: glowTexture,
      color: '#ffd876',
      size: 0.052,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  scene.add(fireflies)
}

function addBackgroundStars() {
  const count = 220
  const positions = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 30
    positions[i * 3 + 1] = (Math.random() - 0.3) * 18
    positions[i * 3 + 2] = -8 - Math.random() * 10
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const stars = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color: '#d7f2ff',
      size: 0.035,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  scene.add(stars)
}

function addFloorGlow() {
  const texture = makeRadialTexture([
    [0, 'rgba(72, 230, 157, .32)'],
    [0.26, 'rgba(42, 170, 120, .18)'],
    [0.62, 'rgba(24, 95, 82, .06)'],
    [1, 'rgba(10, 40, 42, 0)'],
  ])
  floorGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(7.5, 4.5),
    new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  )
  floorGlow.rotation.x = -Math.PI / 2
  floorGlow.position.y = TREE_BOTTOM - 0.13
  floorGlow.position.z = 0.1
  floorGlow.renderOrder = -1
  scene.add(floorGlow)
}

function init() {
  const host = canvasHost.value
  if (!host) return

  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100)
  camera.position.set(0, 0.28, 9.3)
  camera.lookAt(0, 0.05, 0)

  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  host.appendChild(renderer.domElement)

  treeGroup = new THREE.Group()
  scene.add(treeGroup)
  addTreeLights()
  addStar()
  addCards()
  addSnow()
  addFireflies()
  addBackgroundStars()
  addFloorGlow()

  clock = new THREE.Clock()
  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(host)
  resize()
  animate()
}

function resize() {
  const host = canvasHost.value
  if (!host || !renderer || !camera) return
  const width = host.clientWidth
  const height = host.clientHeight
  renderer.setSize(width, height, false)
  camera.aspect = width / Math.max(height, 1)
  const compact = width < 920
  const tablet = width < 1120
  camera.fov = compact ? 46 : 42
  camera.position.z = compact ? 13.8 : tablet ? 10 : 9.3
  camera.position.x = 0
  camera.position.y = compact ? 0.4 : 0.28
  camera.lookAt(0, compact ? 0.95 : 0.02, 0)
  camera.updateProjectionMatrix()

  if (treeGroup) {
    treeGroup.position.x = compact ? 0 : tablet ? 0.95 : 1.62
    treeGroup.position.y = 0
  }
  if (floorGlow) {
    floorGlow.position.x = treeGroup.position.x
  }
}

function animate() {
  animationFrame = requestAnimationFrame(animate)
  const dt = Math.min(clock.getDelta(), 0.05)
  elapsed += dt

  const targetSpeed = (props.speed / 100) * 1.18
  currentRotationSpeed += (targetSpeed - currentRotationSpeed) * Math.min(1, dt * 4.5)
  treeGroup.rotation.y += currentRotationSpeed * dt

  const targetCardSpeed = props.cardSpin ? (props.cardSpinSpeed / 100) * 1.05 : 0
  currentCardSpinSpeed += (targetCardSpeed - currentCardSpinSpeed) * Math.min(1, dt * 5)
  cardSpinners.forEach((spinner, index) => {
    spinner.rotation.y += dt * currentCardSpinSpeed * (0.88 + (index % 3) * 0.075)
  })

  if (star) {
    const pulse = 1 + Math.sin(elapsed * 2.2) * 0.055
    star.scale.setScalar(pulse)
    star.rotation.z = Math.sin(elapsed * 0.8) * 0.04
  }
  if (starGlow) {
    starGlow.material.opacity = 0.66 + Math.sin(elapsed * 2.2) * 0.12
    const glowScale = 2.2 + Math.sin(elapsed * 1.7) * 0.12
    starGlow.scale.set(glowScale, glowScale, 1)
  }
  if (treeAura) {
    treeAura.material.opacity = 0.54 + Math.sin(elapsed * 0.9) * 0.07
  }
  cardGlows.forEach((glow, index) => {
    glow.material.opacity = 0.66 + Math.sin(elapsed * 1.6 + index) * 0.13
  })

  if (snow) {
    const positionAttribute = snow.geometry.attributes.position
    for (let i = 0; i < snowVelocities.length; i += 1) {
      snowPositions[i * 3 + 1] -= snowVelocities[i] * dt
      snowPositions[i * 3] += Math.sin(elapsed * 0.28 + i) * 0.018 * dt
      if (snowPositions[i * 3 + 1] < -5.8) {
        snowPositions[i * 3 + 1] = 5.8
        snowPositions[i * 3] = (Math.random() - 0.5) * 16
      }
    }
    positionAttribute.needsUpdate = true
  }

  if (fireflies) {
    fireflies.rotation.y = Math.sin(elapsed * 0.07) * 0.06
    fireflies.material.opacity = 0.48 + Math.sin(elapsed * 1.2) * 0.12
  }

  renderer.render(scene, camera)
}

onMounted(init)

onBeforeUnmount(() => {
  destroyed = true
  cancelAnimationFrame(animationFrame)
  resizeObserver?.disconnect()
  clock = null
  if (renderer) {
    renderer.dispose()
    renderer.domElement.remove()
  }
  scene?.traverse((object) => {
    if (object.geometry) object.geometry.dispose()
    if (object.material) {
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach((material) => {
        material.map?.dispose()
        material.dispose()
      })
    }
  })
  scene = null
})
</script>

<template>
  <div ref="canvasHost" class="tree-canvas" aria-hidden="true"></div>
</template>

<style scoped>
.tree-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 1;
  animation: scene-in 1600ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes scene-in {
  from { opacity: 0; transform: scale(1.018); }
  to { opacity: 1; transform: scale(1); }
}

.tree-canvas :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
