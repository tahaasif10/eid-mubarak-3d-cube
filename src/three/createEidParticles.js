import * as THREE from 'three'

// ── Canvas text sampling ───────────────────────────────────────────────────
function sampleTextPositions() {
  const W = 600, H = 170
  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#fff'
  ctx.font = 'bold 74px Georgia, serif'
  ctx.textAlign    = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('Eid Mubarak', W / 2, H / 2)

  const data = ctx.getImageData(0, 0, W, H).data
  const out  = []
  const step = 3

  for (let y = 0; y < H; y += step) {
    for (let x = 0; x < W; x += step) {
      if (data[(y * W + x) * 4] > 100) {
        // Map to 3D — centered, placed at z=2.8 (in front of moon)
        out.push(
          (x / W - 0.5) * 12.5,     // x: ±6.25
          -(y / H - 0.5) * 3.6,     // y: ±1.8  (flipped)
          2.8                        // z: forward toward camera
        )
      }
    }
  }
  return new Float32Array(out)
}

// ── Particle sprite texture ────────────────────────────────────────────────
function makeParticleTex(r0, g0, b0, r1, g1, b1) {
  const c = document.createElement('canvas')
  c.width = 32; c.height = 32
  const ctx = c.getContext('2d')
  const grd = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
  grd.addColorStop(0,    `rgba(${r0},${g0},${b0},1)`)
  grd.addColorStop(0.35, `rgba(${r1},${g1},${b1},0.65)`)
  grd.addColorStop(0.75, `rgba(${r1},${g1},${b1},0.15)`)
  grd.addColorStop(1,    `rgba(0,0,0,0)`)
  ctx.fillStyle = grd
  ctx.fillRect(0, 0, 32, 32)
  return new THREE.CanvasTexture(c)
}

// ── Main export ────────────────────────────────────────────────────────────
export function createEidParticles(scene) {
  const textPos = sampleTextPositions()
  const COUNT   = textPos.length / 3          // exact particle count from text

  // Per-particle swirl parameters
  const swirlAngle  = new Float32Array(COUNT)
  const swirlRadius = new Float32Array(COUNT)
  const swirlSpeed  = new Float32Array(COUNT)
  const swirlHeight = new Float32Array(COUNT)
  const swirlPhase  = new Float32Array(COUNT)

  for (let i = 0; i < COUNT; i++) {
    swirlAngle[i]  = Math.random() * Math.PI * 2
    swirlRadius[i] = 1.0 + Math.random() * 3.2
    swirlSpeed[i]  = 0.25 + Math.random() * 0.45
    swirlHeight[i] = (Math.random() - 0.5) * 2.8
    swirlPhase[i]  = Math.random() * Math.PI * 2
  }

  // Geometry
  const currentPos   = new Float32Array(COUNT * 3)
  const assemblyFrom = new Float32Array(COUNT * 3)

  // Init to swirl starting positions
  for (let i = 0; i < COUNT; i++) {
    currentPos[i*3]   = Math.cos(swirlAngle[i]) * swirlRadius[i]
    currentPos[i*3+1] = swirlHeight[i]
    currentPos[i*3+2] = Math.sin(swirlAngle[i]) * swirlRadius[i] * 0.6
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(currentPos, 3))

  // Swirl colour: warm amber
  const swirlTex = makeParticleTex(255, 200, 80, 255, 140, 20)
  // Text colour:  bright gold / near-white
  const textTex  = makeParticleTex(255, 252, 200, 255, 220, 100)

  const mat = new THREE.PointsMaterial({
    map: swirlTex,
    size: 0.09,
    sizeAttenuation: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0,
    color: 0xffcc66,
  })

  const points = new THREE.Points(geo, mat)
  points.visible = false
  scene.add(points)

  let activationTime = -1
  let assemblyTime   = -1
  let isAssembling   = false

  return {
    activate(elapsed) {
      points.visible = true
      activationTime = elapsed
    },

    // Called by SceneManager when it's time to form the text
    beginAssembly(elapsed) {
      isAssembling = true
      assemblyTime = elapsed

      // Snapshot current swirl positions as assembly start positions
      const pos = geo.attributes.position.array
      for (let i = 0; i < COUNT * 3; i++) {
        assemblyFrom[i] = pos[i]
      }

      // Swap to brighter text texture & colour
      mat.map   = textTex
      mat.map.needsUpdate = true
      mat.color.setHex(0xfffacc)
      mat.size  = 0.10
    },

    update(elapsed, delta) {
      if (activationTime < 0) return

      const localTime = elapsed - activationTime
      const pos = geo.attributes.position.array

      if (!isAssembling) {
        // ── SWIRL phase ────────────────────────────────────────────
        const fadeT = Math.min(localTime / 1.5, 1.0)
        mat.opacity = fadeT * 0.62

        for (let i = 0; i < COUNT; i++) {
          const a = swirlAngle[i] + elapsed * swirlSpeed[i]
          const r = swirlRadius[i] + Math.sin(elapsed * 0.55 + swirlPhase[i]) * 0.4
          pos[i*3]   = Math.cos(a) * r
          pos[i*3+1] = swirlHeight[i] + Math.sin(elapsed * 0.75 + swirlPhase[i]) * 0.35
          pos[i*3+2] = Math.sin(a) * r * 0.55
        }

      } else {
        // ── ASSEMBLY phase ─────────────────────────────────────────
        const at = elapsed - assemblyTime
        const t  = Math.min(at / 4.2, 1.0)                  // 4.2s to fully form

        // Brighten opacity as particles lock in
        mat.opacity = 0.62 + t * 0.35                       // 0.62 → 0.97

        for (let i = 0; i < COUNT; i++) {
          // Stagger each particle slightly so they don't all arrive at once
          const pt  = Math.min(t * (0.55 + (i % 11) * 0.04), 1.0)
          const pe  = 1 - Math.pow(1 - pt, 3)               // ease-out cubic

          // Swirl noise that decays as particle approaches target
          const noise = Math.max(0, 1 - pe * 1.6)
            * Math.sin(elapsed * 5.5 + i * 0.09) * 0.14

          pos[i*3]   = assemblyFrom[i*3]   + (textPos[i*3]   - assemblyFrom[i*3])   * pe + noise
          pos[i*3+1] = assemblyFrom[i*3+1] + (textPos[i*3+1] - assemblyFrom[i*3+1]) * pe + noise
          pos[i*3+2] = assemblyFrom[i*3+2] + (textPos[i*3+2] - assemblyFrom[i*3+2]) * pe
        }

        // Gentle breathe once locked
        if (t >= 1.0) {
          points.position.y = Math.sin(elapsed * 0.42) * 0.07
          mat.size = 0.10 + Math.sin(elapsed * 0.9) * 0.008
        }
      }

      geo.attributes.position.needsUpdate = true
    },
  }
}
