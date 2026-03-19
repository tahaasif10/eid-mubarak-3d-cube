import * as THREE from 'three'

export function createAmbientParticles(scene) {
  const COUNT = 600

  const positions  = new Float32Array(COUNT * 3)
  const velocities = []
  const lifetimes  = new Float32Array(COUNT)
  const maxLife    = new Float32Array(COUNT)
  const orbitPhase = new Float32Array(COUNT)

  for (let i = 0; i < COUNT; i++) {
    // Start scattered around origin
    const theta = Math.random() * Math.PI * 2
    const r = Math.random() * 2.5
    positions[i*3]   = Math.cos(theta) * r
    positions[i*3+1] = (Math.random()-0.5) * 2
    positions[i*3+2] = Math.sin(theta) * r

    velocities.push({
      x: (Math.random()-0.5) * 0.8,
      y: Math.random() * 0.4 + 0.1,
      z: (Math.random()-0.5) * 0.8,
    })

    lifetimes[i]  = Math.random()
    maxLife[i]    = 1.5 + Math.random() * 2.5
    orbitPhase[i] = Math.random() * Math.PI * 2
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))

  // Glowing particle sprite
  const ptC = document.createElement('canvas')
  ptC.width = 32; ptC.height = 32
  const ptCtx = ptC.getContext('2d')
  const ptGrd = ptCtx.createRadialGradient(16, 16, 0, 16, 16, 16)
  ptGrd.addColorStop(0,   'rgba(255, 230, 100, 1)')
  ptGrd.addColorStop(0.35,'rgba(255, 180, 40, 0.6)')
  ptGrd.addColorStop(1,   'rgba(255, 100, 0, 0)')
  ptCtx.fillStyle = ptGrd
  ptCtx.fillRect(0, 0, 32, 32)
  const ptTex = new THREE.CanvasTexture(ptC)

  const mat = new THREE.PointsMaterial({
    map: ptTex,
    size: 0.1,
    sizeAttenuation: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0,
    color: 0xffdd66,
  })

  const points = new THREE.Points(geo, mat)
  points.visible = false
  scene.add(points)

  let activationTime = -1

  return {
    activate(elapsed) {
      points.visible = true
      activationTime = elapsed
    },

    update(elapsed, delta) {
      if (activationTime < 0) return
      const localTime = elapsed - activationTime

      const fadeT = Math.min(localTime / 1.2, 1.0)
      mat.opacity = fadeT * 0.65

      const pos = geo.attributes.position.array

      for (let i = 0; i < COUNT; i++) {
        lifetimes[i] += delta / maxLife[i]

        if (lifetimes[i] > 1) {
          lifetimes[i] = 0
          // Respawn near moon
          const theta = Math.random() * Math.PI * 2
          const r = Math.random() * 1.8
          pos[i*3]   = Math.cos(theta) * r
          pos[i*3+1] = (Math.random()-0.5) * 1.5
          pos[i*3+2] = Math.sin(theta) * r
          velocities[i] = {
            x: (Math.random()-0.5) * 0.9,
            y: Math.random() * 0.5 + 0.05,
            z: (Math.random()-0.5) * 0.9,
          }
          maxLife[i] = 1.5 + Math.random() * 2.5
        }

        const life = lifetimes[i]
        const swirl = elapsed * 0.7 + orbitPhase[i]

        pos[i*3]   += velocities[i].x * delta + Math.cos(swirl) * delta * 0.18
        pos[i*3+1] += velocities[i].y * delta * (1 - life * 0.6)
        pos[i*3+2] += velocities[i].z * delta + Math.sin(swirl) * delta * 0.18

        // Fade velocity
        velocities[i].x *= 0.996
        velocities[i].z *= 0.996
      }

      geo.attributes.position.needsUpdate = true
    },
  }
}
