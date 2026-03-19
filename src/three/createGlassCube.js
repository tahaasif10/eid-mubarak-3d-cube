import * as THREE from 'three'

function makeGlowTexture(r, g, b, innerAlpha = 0.7) {
  const c = document.createElement('canvas')
  c.width = 256; c.height = 256
  const ctx = c.getContext('2d')
  const grd = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  grd.addColorStop(0, `rgba(${r},${g},${b},${innerAlpha})`)
  grd.addColorStop(0.35, `rgba(${r},${g},${b},0.25)`)
  grd.addColorStop(0.7, `rgba(${r},${g},${b},0.06)`)
  grd.addColorStop(1, `rgba(0,0,0,0)`)
  ctx.fillStyle = grd
  ctx.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(c)
}

export function createGlassCube(scene) {
  const group = new THREE.Group()

  // ── Glass body ───────────────────────────────────────────────────
  const size = 1.8
  const cubeGeo = new THREE.BoxGeometry(size, size, size)
  const cubeMat = new THREE.MeshPhysicalMaterial({
    color: 0xaaccff,
    metalness: 0.05,
    roughness: 0.0,
    transmission: 0.92,
    ior: 1.5,
    thickness: 0.8,
    transparent: true,
    opacity: 1.0,
    side: THREE.FrontSide,
    envMapIntensity: 0.5,
  })
  const cubeMesh = new THREE.Mesh(cubeGeo, cubeMat)
  group.add(cubeMesh)

  // Subtle inner tinted cube for depth
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0x2244aa,
    emissive: 0x112266,
    emissiveIntensity: 1.0,
    transparent: true,
    opacity: 0.08,
    side: THREE.BackSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const innerMesh = new THREE.Mesh(cubeGeo, innerMat)
  innerMesh.scale.setScalar(0.98)
  group.add(innerMesh)

  // ── Glowing edges ────────────────────────────────────────────────
  const edgesGeo = new THREE.EdgesGeometry(cubeGeo)
  const edgesMat = new THREE.LineBasicMaterial({
    color: 0x55aaff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const edges = new THREE.LineSegments(edgesGeo, edgesMat)
  group.add(edges)

  // Second edge pass — wider glow (slightly bigger box)
  const edgesGeo2 = new THREE.EdgesGeometry(new THREE.BoxGeometry(size * 1.01, size * 1.01, size * 1.01))
  const edgesMat2 = new THREE.LineBasicMaterial({
    color: 0x2266ff,
    transparent: true,
    opacity: 0.4,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const edges2 = new THREE.LineSegments(edgesGeo2, edgesMat2)
  group.add(edges2)

  // ── Interior light ───────────────────────────────────────────────
  const interiorLight = new THREE.PointLight(0x6699ff, 1.8, 6)
  group.add(interiorLight)

  // ── Glow sprites (back + front) ──────────────────────────────────
  const glowTex = makeGlowTexture(80, 160, 255)
  const glowMat = new THREE.SpriteMaterial({
    map: glowTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.45,
  })
  const glowSprite = new THREE.Sprite(glowMat)
  glowSprite.scale.set(6, 6, 1)
  glowSprite.position.z = -0.1
  group.add(glowSprite)

  // Core bright centre sprite
  const coreTex = makeGlowTexture(180, 220, 255, 1.0)
  const coreMat = new THREE.SpriteMaterial({
    map: coreTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.3,
  })
  const coreSprite = new THREE.Sprite(coreMat)
  coreSprite.scale.set(2.5, 2.5, 1)
  group.add(coreSprite)

  // ── Edge leak particles (hover) ──────────────────────────────────
  const EDGE_P = 300
  const edgePPos = new Float32Array(EDGE_P * 3)
  const edgePGeo = new THREE.BufferGeometry()
  edgePGeo.setAttribute('position', new THREE.BufferAttribute(edgePPos, 3))

  const ptCanvas = document.createElement('canvas')
  ptCanvas.width = 32; ptCanvas.height = 32
  const ptCtx = ptCanvas.getContext('2d')
  const ptGrd = ptCtx.createRadialGradient(16, 16, 0, 16, 16, 16)
  ptGrd.addColorStop(0, 'rgba(200,230,255,1)')
  ptGrd.addColorStop(1, 'rgba(0,50,200,0)')
  ptCtx.fillStyle = ptGrd
  ptCtx.fillRect(0, 0, 32, 32)
  const ptTex = new THREE.CanvasTexture(ptCanvas)

  const edgePMat = new THREE.PointsMaterial({
    map: ptTex,
    size: 0.07,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0,
    color: 0xaaddff,
  })
  const edgeParticles = new THREE.Points(edgePGeo, edgePMat)
  group.add(edgeParticles)

  // cube edge definitions (12 edges, 2 endpoints each)
  const h = size / 2
  const CUBE_EDGES = [
    [[-h,-h,-h],[h,-h,-h]], [[h,-h,-h],[h,-h,h]], [[h,-h,h],[-h,-h,h]], [[-h,-h,h],[-h,-h,-h]],
    [[-h,h,-h],[h,h,-h]],   [[h,h,-h],[h,h,h]],   [[h,h,h],[-h,h,h]],   [[-h,h,h],[-h,h,-h]],
    [[-h,-h,-h],[-h,h,-h]], [[h,-h,-h],[h,h,-h]],  [[h,-h,h],[h,h,h]],   [[-h,-h,h],[-h,h,h]],
  ]

  const particleData = Array.from({ length: EDGE_P }, () => ({
    edgeIdx: Math.floor(Math.random() * 12),
    edgeT: Math.random(),
    life: Math.random(),
    speed: 0.3 + Math.random() * 0.5,
    drift: new THREE.Vector3((Math.random()-0.5)*0.05,(Math.random()-0.5)*0.05,(Math.random()-0.5)*0.05),
  }))

  // ── Invisible hitbox for raycasting ─────────────────────────────
  const hitboxMat = new THREE.MeshBasicMaterial({ visible: false })
  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), hitboxMat)
  group.add(hitbox)

  scene.add(group)

  let isHovered = false
  let isShattered = false
  let shatterProgress = 0

  return {
    group,
    getHitbox: () => hitbox,
    getCubePosition: () => group.position.clone(),
    setHovered(val) { isHovered = val },

    update(elapsed, delta) {
      if (isShattered) return

      // Float & rotate
      group.position.y = Math.sin(elapsed * 0.7) * 0.18
      group.rotation.y = elapsed * 0.28
      group.rotation.x = Math.sin(elapsed * 0.4) * 0.12

      // Pulse glow
      const pulse = Math.sin(elapsed * 2.2) * 0.08
      const baseOpacity = isHovered ? 0.75 : 0.42
      glowMat.opacity = baseOpacity + pulse

      const coreBase = isHovered ? 0.55 : 0.28
      coreMat.opacity = coreBase + pulse * 0.5

      // Edge brightness
      edgesMat.opacity = (isHovered ? 1.0 : 0.7) + Math.sin(elapsed * 3) * 0.08
      edgesMat2.opacity = (isHovered ? 0.6 : 0.3) + pulse

      interiorLight.intensity = (isHovered ? 3.0 : 1.8) + pulse * 2

      // Glow scale breathe
      const targetGS = isHovered ? 9 : 6
      glowSprite.scale.x += (targetGS - glowSprite.scale.x) * 0.06
      glowSprite.scale.y = glowSprite.scale.x

      // Edge leak particles
      if (isHovered) {
        edgePMat.opacity = Math.min(edgePMat.opacity + delta * 1.5, 0.85)

        for (let i = 0; i < EDGE_P; i++) {
          const pd = particleData[i]
          pd.life += pd.speed * delta
          if (pd.life > 1) {
            pd.life = 0
            pd.edgeIdx = Math.floor(Math.random() * 12)
            pd.edgeT = Math.random()
          }
          const [a, b] = CUBE_EDGES[pd.edgeIdx]
          const t = pd.edgeT
          edgePPos[i*3]   = a[0] + (b[0]-a[0])*t + pd.drift.x
          edgePPos[i*3+1] = a[1] + (b[1]-a[1])*t + pd.drift.y + pd.life * 0.5
          edgePPos[i*3+2] = a[2] + (b[2]-a[2])*t + pd.drift.z
        }
        edgePGeo.attributes.position.needsUpdate = true
      } else {
        edgePMat.opacity = Math.max(edgePMat.opacity - delta * 2, 0)
      }
    },

    startShatter() {
      isShattered = true
      shatterProgress = 0
    },

    updateShatter(phaseTime) {
      const t = Math.min(phaseTime / 0.9, 1.0)
      cubeMat.opacity = Math.max(1 - t * 1.2, 0)
      innerMat.opacity = Math.max(0.08 - t * 0.1, 0)
      edgesMat.opacity = Math.max(0.9 - t * 1.1, 0)
      edgesMat2.opacity = Math.max(0.4 - t, 0)
      glowMat.opacity = Math.max(0.75 - t, 0)
      coreMat.opacity = Math.max(0.5 - t, 0)
      edgePMat.opacity = Math.max(0.85 - t * 2, 0)
      interiorLight.intensity = Math.max(3 - t * 3.5, 0)

      if (t >= 1) group.visible = false
    },
  }
}
