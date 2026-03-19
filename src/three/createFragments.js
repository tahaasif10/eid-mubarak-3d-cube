import * as THREE from 'three'

export function createFragments(scene) {
  const group = new THREE.Group()
  group.visible = false

  const NUM = 42
  const fragments = []

  // Fragment glow canvas
  const fCanvas = document.createElement('canvas')
  fCanvas.width = 64; fCanvas.height = 64
  const fCtx = fCanvas.getContext('2d')
  const fGrd = fCtx.createRadialGradient(32, 32, 0, 32, 32, 32)
  fGrd.addColorStop(0, 'rgba(180, 220, 255, 1)')
  fGrd.addColorStop(0.4, 'rgba(80, 140, 255, 0.5)')
  fGrd.addColorStop(1, 'rgba(0, 20, 100, 0)')
  fCtx.fillStyle = fGrd
  fCtx.fillRect(0, 0, 64, 64)
  const fragTex = new THREE.CanvasTexture(fCanvas)

  const h = 0.9

  for (let i = 0; i < NUM; i++) {
    const w = 0.07 + Math.random() * 0.22
    const ht = 0.04 + Math.random() * 0.14
    const d = 0.02 + Math.random() * 0.09

    const geo = new THREE.BoxGeometry(w, ht, d)
    const mat = new THREE.MeshStandardMaterial({
      color: 0x88ccff,
      emissive: 0x2244cc,
      emissiveIntensity: 2.5,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const mesh = new THREE.Mesh(geo, mat)

    // Glow sprite per fragment
    const gSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: fragTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.5,
    }))
    gSprite.scale.set(0.5, 0.5, 1)
    mesh.add(gSprite)

    // Place on one of the 6 faces of the cube
    const face = i % 6
    const startPos = new THREE.Vector3()
    switch (face) {
      case 0: startPos.set((Math.random()-0.5)*2*h, (Math.random()-0.5)*2*h,  h); break
      case 1: startPos.set((Math.random()-0.5)*2*h, (Math.random()-0.5)*2*h, -h); break
      case 2: startPos.set( h, (Math.random()-0.5)*2*h, (Math.random()-0.5)*2*h); break
      case 3: startPos.set(-h, (Math.random()-0.5)*2*h, (Math.random()-0.5)*2*h); break
      case 4: startPos.set((Math.random()-0.5)*2*h,  h, (Math.random()-0.5)*2*h); break
      case 5: startPos.set((Math.random()-0.5)*2*h, -h, (Math.random()-0.5)*2*h); break
    }

    mesh.position.copy(startPos)
    mesh.rotation.set(Math.random()*Math.PI*2, Math.random()*Math.PI*2, Math.random()*Math.PI*2)

    const dir = startPos.clone().normalize()
    const speed = 2.5 + Math.random() * 4.0
    const velocity = dir.multiplyScalar(speed).add(
      new THREE.Vector3((Math.random()-0.5)*2, (Math.random()-0.5)*2, (Math.random()-0.5)*2)
    )

    fragments.push({
      mesh,
      startPos: startPos.clone(),
      velocity,
      orbitRadius: 2.8 + Math.random() * 2.2,
      orbitAngle: Math.random() * Math.PI * 2,
      orbitHeight: (Math.random()-0.5) * 3.0,
      orbitSpeed: 0.12 + Math.random() * 0.22,
      orbitTilt: (Math.random()-0.5) * 0.8,
      rotSpeed: new THREE.Vector3(
        (Math.random()-0.5) * 4,
        (Math.random()-0.5) * 4,
        (Math.random()-0.5) * 4,
      ),
      spawnDelay: Math.random() * 0.25,
      mat,
    })

    group.add(mesh)
  }

  scene.add(group)

  let activationTime = -1

  return {
    group,

    activate(elapsed) {
      group.visible = true
      activationTime = elapsed
      // Reset positions to cube origin
      for (const f of fragments) {
        f.mesh.position.copy(f.startPos)
        f.mesh.visible = true
      }
    },

    update(elapsed, delta) {
      if (activationTime < 0) return
      const localTime = elapsed - activationTime

      for (const f of fragments) {
        const t = Math.max(localTime - f.spawnDelay, 0)

        if (t < 1.8) {
          // Explode outward with deceleration
          const scale = Math.pow(1 - t / 1.8, 0.6)
          f.mesh.position.addScaledVector(f.velocity, delta * scale * 0.7)
        } else {
          // Transition to slow orbit
          const orbitT = Math.min((t - 1.8) / 2.0, 1.0)
          const targetX = Math.cos(f.orbitAngle + elapsed * f.orbitSpeed) * f.orbitRadius
          const targetY = f.orbitHeight + Math.sin(elapsed * 0.3 + f.orbitAngle) * 0.4
          const targetZ = Math.sin(f.orbitAngle + elapsed * f.orbitSpeed) * f.orbitRadius * Math.cos(f.orbitTilt)
          const lerpSpeed = 0.015 + orbitT * 0.025
          f.mesh.position.x += (targetX - f.mesh.position.x) * lerpSpeed * (delta * 60)
          f.mesh.position.y += (targetY - f.mesh.position.y) * lerpSpeed * (delta * 60)
          f.mesh.position.z += (targetZ - f.mesh.position.z) * lerpSpeed * (delta * 60)
        }

        f.mesh.rotation.x += f.rotSpeed.x * delta
        f.mesh.rotation.y += f.rotSpeed.y * delta
        f.mesh.rotation.z += f.rotSpeed.z * delta

        // Slow down rotation over time
        f.rotSpeed.multiplyScalar(0.998)
      }
    },
  }
}
