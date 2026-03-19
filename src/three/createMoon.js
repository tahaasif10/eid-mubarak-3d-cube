import * as THREE from 'three'

function makeGlowTex(r, g, b, inner = 0.65) {
  const c = document.createElement('canvas')
  c.width = 256; c.height = 256
  const ctx = c.getContext('2d')
  const grd = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  grd.addColorStop(0,   `rgba(${r},${g},${b},${inner})`)
  grd.addColorStop(0.3, `rgba(${r},${g},${b},0.3)`)
  grd.addColorStop(0.6, `rgba(${r},${g},${b},0.08)`)
  grd.addColorStop(1,   `rgba(0,0,0,0)`)
  ctx.fillStyle = grd
  ctx.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(c)
}

export function createMoon(scene) {
  const group = new THREE.Group()
  group.visible = false

  // ── Crescent shape ─────────────────────────────────────────────────────
  const outerR  = 1.55
  const innerR  = 1.30
  const offsetX = 0.52

  const shape = new THREE.Shape()
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false)

  const hole = new THREE.Path()
  hole.absarc(offsetX, 0.05, innerR, 0, Math.PI * 2, true)
  shape.holes.push(hole)

  const moonGeo = new THREE.ShapeGeometry(shape, 80)

  const moonMat = new THREE.MeshStandardMaterial({
    color: 0xffe060,
    emissive: 0xffaa00,
    emissiveIntensity: 2.2,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const moonMesh = new THREE.Mesh(moonGeo, moonMat)
  group.add(moonMesh)

  // Brighter inner pass
  const moonMat2 = new THREE.MeshStandardMaterial({
    color: 0xffff99,
    emissive: 0xffdd44,
    emissiveIntensity: 3.5,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const moonMesh2 = new THREE.Mesh(moonGeo, moonMat2)
  moonMesh2.scale.setScalar(0.97)
  group.add(moonMesh2)

  // ── Glow halo ──────────────────────────────────────────────────────────
  const haloTex = makeGlowTex(255, 200, 50, 0.6)
  const haloMat = new THREE.SpriteMaterial({
    map: haloTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0,
  })
  const halo = new THREE.Sprite(haloMat)
  halo.scale.set(9, 9, 1)
  group.add(halo)

  // Inner tight glow
  const innerGlowTex = makeGlowTex(255, 240, 120, 0.9)
  const innerGlowMat = new THREE.SpriteMaterial({
    map: innerGlowTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0,
  })
  const innerGlow = new THREE.Sprite(innerGlowMat)
  innerGlow.scale.set(4, 4, 1)
  group.add(innerGlow)

  // ── Lights ─────────────────────────────────────────────────────────────
  const moonLight = new THREE.PointLight(0xffd060, 0, 25)
  moonLight.position.set(0, 0, 1)
  group.add(moonLight)

  const fillLight = new THREE.PointLight(0xff8800, 0, 12)
  fillLight.position.set(-1, 0.5, 0)
  group.add(fillLight)

  scene.add(group)

  let activationTime = -1
  let targetDim      = 1.0   // 1 = full brightness, set to lower when text assembles
  let currentDim     = 1.0

  return {
    group,
    moonLight,

    activate(elapsed) {
      group.visible = true
      activationTime = elapsed
    },

    // Call this when the particle text starts assembling so the moon steps back
    setDim(factor) {
      targetDim = factor
    },

    update(elapsed, delta) {
      if (activationTime < 0) return
      const localTime = elapsed - activationTime

      // Smooth dim transition
      currentDim += (targetDim - currentDim) * Math.min(delta * 1.2, 1)

      // Fade-in envelope (only clamps on first 1.8 s)
      const fadeT = Math.min(localTime / 1.8, 1.0)
      const eased = 1 - Math.pow(1 - fadeT, 2.5)

      const d = eased * currentDim

      moonMat.opacity      = d * 0.88
      moonMat2.opacity     = d * 0.50
      haloMat.opacity      = d * 0.48           // halo dims the most — it's the main culprit
      innerGlowMat.opacity = d * 0.62

      const pulse = Math.sin(elapsed * 1.6) * 0.12
      moonLight.intensity = d * (2.4 + pulse)
      fillLight.intensity = d * (0.75 + pulse * 0.4)

      // Gentle motion
      group.rotation.z = Math.sin(elapsed * 0.18) * 0.08
      group.position.y = Math.sin(elapsed * 0.55) * 0.12
      group.position.x = Math.cos(elapsed * 0.22) * 0.06

      // Halo breathe (smaller when dimmed)
      const haloSize = (9 + Math.sin(elapsed * 0.8) * 0.5) * (0.5 + currentDim * 0.5)
      halo.scale.set(haloSize, haloSize, 1)
    },
  }
}
