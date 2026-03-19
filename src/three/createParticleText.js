import * as THREE from 'three'

function sampleTextPositions(text, canvasW, canvasH, fontSize, step) {
  const canvas = document.createElement('canvas')
  canvas.width  = canvasW
  canvas.height = canvasH
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, canvasW, canvasH)

  // Draw main text
  ctx.fillStyle = '#fff'
  ctx.font = `bold ${fontSize}px Georgia, serif`
  ctx.textAlign    = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, canvasW / 2, canvasH / 2)

  const imageData = ctx.getImageData(0, 0, canvasW, canvasH).data
  const positions = []

  for (let y = 0; y < canvasH; y += step) {
    for (let x = 0; x < canvasW; x += step) {
      const idx = (y * canvasW + x) * 4
      if (imageData[idx] > 110) {
        // Map to 3D — center and scale
        const px = (x / canvasW - 0.5) * 13.0
        const py = -(y / canvasH - 0.5) * 3.8
        positions.push(px, py, 0)
      }
    }
  }

  return new Float32Array(positions)
}

export function createParticleText(scene) {
  // Sample at startup (canvas is available in browser)
  const targetPos = sampleTextPositions('Eid Mubarak', 600, 180, 76, 3)
  const COUNT = targetPos.length / 3

  const currentPos = new Float32Array(COUNT * 3)
  const startPos   = new Float32Array(COUNT * 3)
  const speeds     = new Float32Array(COUNT)

  // Random start positions: swirl around moon center
  for (let i = 0; i < COUNT; i++) {
    const angle = Math.random() * Math.PI * 2
    const r = 0.5 + Math.random() * 3.5
    const height = (Math.random()-0.5) * 3

    startPos[i*3]   = Math.cos(angle) * r
    startPos[i*3+1] = height
    startPos[i*3+2] = Math.sin(angle) * r * 0.5

    currentPos[i*3]   = startPos[i*3]
    currentPos[i*3+1] = startPos[i*3+1]
    currentPos[i*3+2] = startPos[i*3+2]

    speeds[i] = 0.6 + Math.random() * 0.4
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(currentPos, 3))

  // Golden particle sprite
  const ptC = document.createElement('canvas')
  ptC.width = 32; ptC.height = 32
  const ptCtx = ptC.getContext('2d')
  const ptGrd = ptCtx.createRadialGradient(16, 16, 0, 16, 16, 16)
  ptGrd.addColorStop(0,    'rgba(255, 248, 180, 1)')
  ptGrd.addColorStop(0.3,  'rgba(255, 215, 80, 0.8)')
  ptGrd.addColorStop(0.65, 'rgba(255, 160, 20, 0.3)')
  ptGrd.addColorStop(1,    'rgba(255, 100, 0, 0)')
  ptCtx.fillStyle = ptGrd
  ptCtx.fillRect(0, 0, 32, 32)
  const ptTex = new THREE.CanvasTexture(ptC)

  const mat = new THREE.PointsMaterial({
    map: ptTex,
    size: 0.085,
    sizeAttenuation: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0,
    color: 0xffee99,
  })

  const points = new THREE.Points(geo, mat)
  points.position.set(0, 0.3, 3.2)   // slightly in front of scene
  points.visible = false
  scene.add(points)

  let activationTime = -1

  return {
    activate(elapsed) {
      points.visible = true
      activationTime = elapsed
      // Reset to start positions
      for (let i = 0; i < COUNT; i++) {
        currentPos[i*3]   = startPos[i*3]
        currentPos[i*3+1] = startPos[i*3+1]
        currentPos[i*3+2] = startPos[i*3+2]
      }
      geo.attributes.position.needsUpdate = true
    },

    update(elapsed, delta) {
      if (activationTime < 0) return
      const localTime = elapsed - activationTime

      // Fade in and assemble over 4 seconds
      const assembleT = Math.min(localTime / 4.0, 1.0)
      const eased = 1 - Math.pow(1 - assembleT, 3.0)   // ease-out cubic

      const fadein = Math.min(localTime / 0.8, 1.0)
      mat.opacity = fadein * 0.95

      const pos = geo.attributes.position.array

      for (let i = 0; i < COUNT; i++) {
        const particleT = Math.min(assembleT * (0.7 + speeds[i] * 0.3) / 0.95, 1.0)
        const pe = 1 - Math.pow(1 - particleT, 3)

        // Add swirl noise during flight
        const swirl = Math.max(0, 1 - pe) * Math.sin(elapsed * 4.5 + i * 0.07) * 0.12

        pos[i*3]   = startPos[i*3]   + (targetPos[i*3]   - startPos[i*3])   * pe + swirl
        pos[i*3+1] = startPos[i*3+1] + (targetPos[i*3+1] - startPos[i*3+1]) * pe + swirl
        pos[i*3+2] = startPos[i*3+2] + (targetPos[i*3+2] - startPos[i*3+2]) * pe
      }

      geo.attributes.position.needsUpdate = true

      // After fully assembled — gentle float
      if (assembleT >= 1) {
        points.position.y = 0.3 + Math.sin(elapsed * 0.45) * 0.06
      }
    },
  }
}
