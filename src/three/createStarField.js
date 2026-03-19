import * as THREE from 'three'

export function createStarField(scene) {
  const count = 2500
  const positions = new Float32Array(count * 3)
  const phases = new Float32Array(count)

  for (let i = 0; i < count; i++) {
    // Spread stars in a hemisphere behind the scene
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    const r = 60 + Math.random() * 80

    positions[i * 3]     = r * Math.sin(phi) * Math.cos(theta)
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
    positions[i * 3 + 2] = -Math.abs(r * Math.cos(phi)) - 20

    phases[i] = Math.random() * Math.PI * 2
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))

  // Procedural star texture
  const starCanvas = document.createElement('canvas')
  starCanvas.width = 64
  starCanvas.height = 64
  const ctx = starCanvas.getContext('2d')
  const grd = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  grd.addColorStop(0, 'rgba(255, 255, 255, 1)')
  grd.addColorStop(0.15, 'rgba(220, 235, 255, 0.9)')
  grd.addColorStop(0.5, 'rgba(150, 180, 255, 0.3)')
  grd.addColorStop(1, 'rgba(0, 0, 50, 0)')
  ctx.fillStyle = grd
  ctx.fillRect(0, 0, 64, 64)
  const starTex = new THREE.CanvasTexture(starCanvas)

  const mat = new THREE.PointsMaterial({
    map: starTex,
    size: 1.2,
    sizeAttenuation: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    color: 0xddeeff,
  })

  const stars = new THREE.Points(geo, mat)
  scene.add(stars)

  // Subtle shooting star line
  const shootGeo = new THREE.BufferGeometry()
  const shootPos = new Float32Array(6)
  shootGeo.setAttribute('position', new THREE.BufferAttribute(shootPos, 3))
  const shootMat = new THREE.LineBasicMaterial({
    color: 0xaaddff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const shootLine = new THREE.Line(shootGeo, shootMat)
  scene.add(shootLine)

  let shootTimer = 3 + Math.random() * 5
  let shootActive = false
  let shootProgress = 0
  let shootStart = new THREE.Vector3()
  let shootEnd = new THREE.Vector3()

  return {
    update(elapsed) {
      stars.rotation.y = elapsed * 0.004
      stars.rotation.x = Math.sin(elapsed * 0.002) * 0.02

      // Shooting star logic
      shootTimer -= 0.016
      if (shootTimer < 0 && !shootActive) {
        shootActive = true
        shootProgress = 0
        shootTimer = 6 + Math.random() * 8
        const x = (Math.random() - 0.5) * 60
        const y = 15 + Math.random() * 20
        shootStart.set(x, y, -30)
        shootEnd.set(x - 15 - Math.random() * 10, y - 8, -30)
      }

      if (shootActive) {
        shootProgress += 0.04
        const t = Math.min(shootProgress, 1)
        const fade = t < 0.5 ? t * 2 : (1 - t) * 2
        const cx = shootStart.x + (shootEnd.x - shootStart.x) * t
        const cy = shootStart.y + (shootEnd.y - shootStart.y) * t

        shootPos[0] = cx; shootPos[1] = cy; shootPos[2] = -30
        shootPos[3] = cx + (shootEnd.x - shootStart.x) * 0.1
        shootPos[4] = cy + (shootEnd.y - shootStart.y) * 0.1
        shootPos[5] = -30
        shootGeo.attributes.position.needsUpdate = true
        shootMat.opacity = fade * 0.9

        if (shootProgress >= 1) {
          shootActive = false
          shootMat.opacity = 0
        }
      }
    },
  }
}
