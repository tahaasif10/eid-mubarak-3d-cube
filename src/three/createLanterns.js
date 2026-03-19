import * as THREE from 'three'

function makeLanternGlow(r, g, b) {
  const c = document.createElement('canvas')
  c.width = 128; c.height = 128
  const ctx = c.getContext('2d')
  const grd = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  grd.addColorStop(0,   `rgba(${r},${g},${b},1)`)
  grd.addColorStop(0.4, `rgba(${r},${g},${b},0.35)`)
  grd.addColorStop(1,   `rgba(0,0,0,0)`)
  ctx.fillStyle = grd
  ctx.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

function buildLanternMesh() {
  const group = new THREE.Group()

  const mats = {
    body:   new THREE.MeshStandardMaterial({ color: 0xff4400, emissive: 0xff2200, emissiveIntensity: 1.5, transparent: true, opacity: 0 }),
    top:    new THREE.MeshStandardMaterial({ color: 0xdd2200, emissive: 0xbb1100, emissiveIntensity: 1.2, transparent: true, opacity: 0 }),
    bottom: new THREE.MeshStandardMaterial({ color: 0xcc2200, emissive: 0xaa1100, emissiveIntensity: 1.0, transparent: true, opacity: 0 }),
    panel:  new THREE.MeshStandardMaterial({ color: 0xff8800, emissive: 0xff6600, emissiveIntensity: 2.0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
  }

  // Body cylinder
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.38, 8), mats.body)
  group.add(body)

  // Top cone hat
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.22, 8), mats.top)
  top.position.y = 0.30
  group.add(top)

  // Bottom cap
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.10, 0.07, 8), mats.bottom)
  bottom.position.y = -0.23
  group.add(bottom)

  // Glowing panels (4 translucent sides) — all share the same material so opacity updates propagate
  for (let i = 0; i < 4; i++) {
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, 0.32),
      mats.panel
    )
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4
    panel.position.set(Math.cos(angle) * 0.115, 0, Math.sin(angle) * 0.115)
    panel.rotation.y = -angle
    group.add(panel)
  }

  // Tassel (thin cylinder + small sphere)
  const tasselMat = new THREE.MeshStandardMaterial({ color: 0xffaa00, emissive: 0xff6600, emissiveIntensity: 1.0, transparent: true, opacity: 0 })
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 4), tasselMat)
  tassel.position.y = -0.37
  group.add(tassel)
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), tasselMat)
  bead.position.y = -0.48
  group.add(bead)

  return { group, mats, tasselMat }
}

export function createLanterns(scene) {
  const group = new THREE.Group()
  group.visible = false

  const NUM = 7
  const lanterns = []

  const glowTex  = makeLanternGlow(255, 130, 40)
  const glowTex2 = makeLanternGlow(255, 200, 80)

  for (let i = 0; i < NUM; i++) {
    const { group: lg, mats, tasselMat } = buildLanternMesh()

    // Outer glow halo
    const glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0,
    }))
    glowSprite.scale.set(1.8, 1.8, 1)
    lg.add(glowSprite)

    // Inner bright core
    const coreSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex2,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0,
    }))
    coreSprite.scale.set(0.7, 0.7, 1)
    lg.add(coreSprite)

    // Point light
    const light = new THREE.PointLight(0xff6600, 0, 5)
    lg.add(light)

    const baseAngle = (i / NUM) * Math.PI * 2
    const orbitR    = 3.2 + (i % 3) * 0.4
    const orbitH    = Math.sin(i * 1.3) * 0.6
    const orbitSpd  = 0.18 + (i % 4) * 0.04
    const swayPhase = Math.random() * Math.PI * 2

    lanterns.push({
      group: lg,
      mats, tasselMat,
      glowSprite, coreSprite, light,
      baseAngle, orbitR, orbitH, orbitSpd, swayPhase,
      spawnDelay: i * 0.28,
    })

    group.add(lg)
  }

  scene.add(group)

  let activationTime = -1

  return {
    group,

    activate(elapsed) {
      group.visible = true
      activationTime = elapsed
    },

    update(elapsed, delta) {
      if (activationTime < 0) return
      const localTime = elapsed - activationTime

      for (const l of lanterns) {
        const t = Math.max(localTime - l.spawnDelay, 0)
        const fade = Math.min(t / 1.2, 1.0)
        const eased = 1 - Math.pow(1 - fade, 2.5)

        // Fade in all materials
        for (const mat of Object.values(l.mats)) {
          mat.opacity = eased
        }
        l.tasselMat.opacity = eased
        l.glowSprite.material.opacity  = eased * 0.65
        l.coreSprite.material.opacity  = eased * 0.85

        // Flicker light
        const flicker = 0.85 + Math.sin(elapsed * 8 + l.baseAngle) * 0.08 + Math.sin(elapsed * 13.7 + l.spawnDelay) * 0.07
        l.light.intensity = eased * 1.8 * flicker

        // Orbit moon
        const angle = l.baseAngle + elapsed * l.orbitSpd
        l.group.position.set(
          Math.cos(angle) * l.orbitR,
          l.orbitH + Math.sin(elapsed * 0.6 + l.swayPhase) * 0.22,
          Math.sin(angle) * l.orbitR
        )

        // Sway
        l.group.rotation.z = Math.sin(elapsed * 1.8 + l.swayPhase) * 0.12
        l.group.rotation.x = Math.cos(elapsed * 1.3 + l.swayPhase) * 0.05
      }
    },
  }
}
