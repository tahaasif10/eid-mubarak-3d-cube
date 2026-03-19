import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import gsap from 'gsap'

const STAR_COUNT = 4000

export default function EidScene() {
  const mountRef = useRef(null)
  const [ui, setUi] = useState('idle') // idle | exploded

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    const W = mount.clientWidth || window.innerWidth
    const H = mount.clientHeight || window.innerHeight

    // ── Renderer ────────────────────────────────────────────────────────────
    // alpha: true allows the CSS background image to show through!
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(W, H)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.domElement.style.cssText = 'display:block;position:absolute;top:0;left:0;z-index:0'
    mount.appendChild(renderer.domElement)

    // ── Scene / Camera ───────────────────────────────────────────────────────
    const scene = new THREE.Scene()
    // scene.background is transparent now to see the React div background!

    const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 100)
    camera.position.set(0, 0, 6)
    camera.lookAt(0, 0, 0)

    // ── Lights ───────────────────────────────────────────────────────────────
    scene.add(new THREE.AmbientLight(0xffffff, 1.2)) // Brighter for the light theme
    const key = new THREE.DirectionalLight(0xfff4cc, 2.0)
    key.position.set(4, 6, 5)
    scene.add(key)
    const rim = new THREE.DirectionalLight(0xe0d6b8, 1.0)
    rim.position.set(-5, -2, -4)
    scene.add(rim)

    // ── Cube ─────────────────────────────────────────────────────────────────
    // Sleek premium frosted ivory/beige material to perfectly match the mosque background 
    const planeMat = new THREE.MeshPhysicalMaterial({
      color: 0xb8963e, // Deep warm gold
      metalness: 0.45,
      roughness: 0.15,
      clearcoat: 0.8,
      clearcoatRoughness: 0.1,
      transparent: true,
      opacity: 0.98,
      side: THREE.DoubleSide
    })

    const cubeGroup = new THREE.Group()

    const faceData = [
      { pos: [0, 0, 1], rot: [0, 0, 0] },
      { pos: [0, 0, -1], rot: [0, Math.PI, 0] },
      { pos: [1, 0, 0], rot: [0, Math.PI / 2, 0] },
      { pos: [-1, 0, 0], rot: [0, -Math.PI / 2, 0] },
      { pos: [0, 1, 0], rot: [-Math.PI / 2, 0, 0] },
      { pos: [0, -1, 0], rot: [Math.PI / 2, 0, 0] },
    ]

    const ashGroups = []
    const NUM_ASHES = 3500

    faceData.forEach((data) => {
      const g = new THREE.Group()
      g.position.set(...data.pos)
      g.rotation.set(...data.rot)

      g.data = { snapProgress: 0 }

      const planeMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), planeMat.clone())
      g.add(planeMesh)
      g.planeMesh = planeMesh

      const pGeo = new THREE.BufferGeometry()
      const pPos = new Float32Array(NUM_ASHES * 3)
      const pBase = new Float32Array(NUM_ASHES * 3)
      const pDrift = new Float32Array(NUM_ASHES * 3)

      for (let i = 0; i < NUM_ASHES; i++) {
        const sx = (Math.random() - 0.5) * 2
        const sy = (Math.random() - 0.5) * 2
        const sz = (Math.random() - 0.5) * 0.05

        pBase[i * 3] = sx; pBase[i * 3 + 1] = sy; pBase[i * 3 + 2] = sz
        pPos[i * 3] = sx; pPos[i * 3 + 1] = sy; pPos[i * 3 + 2] = sz

        // Wind drifting up and right/back, with noise
        pDrift[i * 3] = (Math.random() - 0.2) * 3.5
        pDrift[i * 3 + 1] = (Math.random() + 0.3) * 4.0
        pDrift[i * 3 + 2] = (Math.random() - 0.5) * 3.0
      }
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3))
      pGeo.setAttribute('basePos', new THREE.BufferAttribute(pBase, 3))
      pGeo.setAttribute('driftVel', new THREE.BufferAttribute(pDrift, 3))

      const pMat = new THREE.PointsMaterial({
        color: 0xd4a843, // Deep warm gold ash
        size: 0.035,
        transparent: true,
        opacity: 0, // hidden initially
        blending: THREE.NormalBlending, // Normal blends better on light bg
        depthWrite: false
      })
      const pMesh = new THREE.Points(pGeo, pMat)
      pMesh.visible = false
      g.add(pMesh)

      g.ashSystem = pMesh
      g.ashGeo = pGeo
      g.ashMat = pMat

      cubeGroup.add(g)
      ashGroups.push(g)
    })
    scene.add(cubeGroup)

    const clickBox = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 2.3, 2.3),
      new THREE.MeshBasicMaterial({ visible: false })
    )
    cubeGroup.add(clickBox)

    // ── Star particles ────────────────────────────────────────────────────────
    const positions = new Float32Array(STAR_COUNT * 3)
    const velocities = []

    for (let i = 0; i < STAR_COUNT; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 28
      positions[i * 3 + 1] = (Math.random() - 0.5) * 18
      positions[i * 3 + 2] = (Math.random() - 0.5) * 8 - 4

      velocities.push({
        x: (Math.random() - 0.5) * 0.1,
        y: (Math.random() - 0.5) * 0.1,
        z: (Math.random() - 0.5) * 0.1,
      })
    }

    const starGeo = new THREE.BufferGeometry()
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))

    const starMat = new THREE.PointsMaterial({
      color: 0xc9a84c, // Deep warm gold stars
      size: 0.05,
      transparent: true,
      opacity: 0,
      sizeAttenuation: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
    })
    const stars = new THREE.Points(starGeo, starMat)
    scene.add(stars)

    // ── State ─────────────────────────────────────────────────────────────────
    let appPhase = 'idle'   // idle | opening | done
    let starBaseOpacity = 0

    // ── Click ─────────────────────────────────────────────────────────────────
    const raycaster = new THREE.Raycaster()
    const mouse = new THREE.Vector2()

    const onClick = (e) => {
      if (appPhase !== 'idle') return
      const rect = mount.getBoundingClientRect()
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(mouse, camera)
      if (!raycaster.intersectObject(clickBox).length) return

      appPhase = 'opening'
      clickBox.visible = false

      // 1. Solid Cube flies outwards straight!
      ashGroups.forEach((lg) => {
        const dir = lg.position.clone().normalize()

        // Fly outward
        gsap.to(lg.position, {
          x: dir.x * 6.5,
          y: (dir.y === 1) ? 4.5 : (dir.y === -1) ? -4.5 : dir.y * 6.5,
          z: dir.z * 6.5,
          duration: 0.5,
          ease: 'power2.out',
        })

        // Floating slightly after reaching destination
        gsap.to(lg.position, {
          y: "+=0.3",
          duration: 2.0,
          yoyo: true,
          repeat: -1,
          ease: 'sine.inOut',
          delay: 0.5 + Math.random()
        })
      })

      // The Snap happens immediately after opening!
      setTimeout(() => {
        setUi('exploded') // SHOW EID MUBARAK TEXT

        ashGroups.forEach((g) => {
          // Hide solid plane
          g.planeMesh.visible = false

          // Show ashes
          g.ashSystem.visible = true
          g.ashMat.opacity = 1

          // Animate the snap progress (sweeps from 0 to 2)
          gsap.to(g.data, {
            snapProgress: 3.0,
            duration: 2.5,
            ease: 'power1.in'
          })

          // Fade out the ashes gradually
          gsap.to(g.ashMat, {
            opacity: 0,
            duration: 1.5,
            delay: 1.0,
            ease: 'power2.inOut'
          })
        })
      }, 500)

      setTimeout(() => {
        appPhase = 'done'
      }, 4300)

      // Ambient background stars fade in slowly
      gsap.to({ val: 0 }, {
        val: 0.6,
        duration: 3.0,
        delay: 0.5,
        onUpdate: function () { starBaseOpacity = this.targets()[0].val },
        ease: 'power2.inOut'
      })
    }
    mount.addEventListener('click', onClick)

    // ── Render loop ───────────────────────────────────────────────────────────
    let lastTime = performance.now(), rafId

    const animate = () => {
      rafId = requestAnimationFrame(animate)
      const now = performance.now()
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now

      if (appPhase === 'idle') {
        cubeGroup.rotation.y += dt * 0.55
        cubeGroup.rotation.x += dt * 0.18
      }

      if (appPhase === 'opening' || appPhase === 'done') {
        if (appPhase === 'done') {
          cubeGroup.rotation.y += dt * 0.15
        }

        // Thanos Snap particle updates
        ashGroups.forEach(g => {
          if (g.ashSystem.visible && g.data.snapProgress > 0) {
            const pos = g.ashGeo.attributes.position.array
            const base = g.ashGeo.attributes.basePos.array
            const drift = g.ashGeo.attributes.driftVel.array

            const prog = g.data.snapProgress

            for (let i = 0; i < NUM_ASHES; i++) {
              // Sweep value: from 0 (bottom-left) to ~1 (top-right)
              const sweepVal = (base[i * 3] + base[i * 3 + 1] + 2.0) / 4.0

              let sp = prog - sweepVal
              if (sp > 0) {
                // It's dissolving!
                pos[i * 3] = base[i * 3] + drift[i * 3] * sp
                pos[i * 3 + 1] = base[i * 3 + 1] + drift[i * 3 + 1] * sp + (sp * sp * 0.5) // upward acceleration
                pos[i * 3 + 2] = base[i * 3 + 2] + drift[i * 3 + 2] * sp
              }
            }
            g.ashGeo.attributes.position.needsUpdate = true
          }
        })

        // Background stars movement
        const bgPos = starGeo.attributes.position.array
        for (let i = 0; i < STAR_COUNT; i++) {
          const v = velocities[i]
          bgPos[i * 3] += v.x * dt
          bgPos[i * 3 + 1] += v.y * dt
          bgPos[i * 3 + 2] += v.z * dt
        }
        starGeo.attributes.position.needsUpdate = true
      }

      // Gentle twinkle
      starMat.opacity = starBaseOpacity + Math.sin(now * 0.0008) * 0.15 * (starBaseOpacity === 0 ? 0 : 1)
      if (appPhase !== 'idle') {
        starMat.size = 0.04 + Math.sin(now * 0.001) * 0.015
      }

      camera.lookAt(0, 0, 0)
      renderer.render(scene, camera)
    }
    animate()

    // ── Resize ────────────────────────────────────────────────────────────────
    const onResize = () => {
      const w = mount.clientWidth, h = mount.clientHeight
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }
    window.addEventListener('resize', onResize)

    return () => {
      cancelAnimationFrame(rafId)
      mount.removeEventListener('click', onClick)
      window.removeEventListener('resize', onResize)
      renderer.dispose()
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement)
    }
  }, [])

  return (
    <div
      ref={mountRef}
      style={{
        width: '100vw', height: '100vh',
        backgroundColor: '#fdfcf0',
        backgroundImage: 'url(/bg-eid.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        cursor: ui === 'idle' ? 'pointer' : 'default',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Hint */}
      {ui === 'idle' && (
        <p style={{
          position: 'absolute', bottom: 36, left: '50%',
          transform: 'translateX(-50%)',
          color: 'rgba(184, 150, 62, 0.9)',
          fontSize: 14, letterSpacing: 4,
          textTransform: 'uppercase', whiteSpace: 'nowrap',
          pointerEvents: 'none', margin: 0,
          animation: 'pulse 2s ease-in-out infinite',
        }}>
          Click the cube
        </p>
      )}

      {/* EID MUBARAK text */}
      {ui === 'exploded' && (
        <div style={{
          position: 'absolute',
          top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)',
          textAlign: 'center',
          pointerEvents: 'none',
          zIndex: 10,
          animation: 'popIn 1.4s cubic-bezier(0.22,1,0.36,1) forwards',
        }}>
          <div style={{
            fontSize: 'clamp(40px, 9vw, 96px)',
            fontWeight: 800,
            fontFamily: '"Georgia", "Times New Roman", serif',
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: '#b8963e',
            textShadow: `
              0 0 12px rgba(255, 255, 255, 0.8),
              0 0 28px rgba(184, 150, 62, 0.5)
            `,
            animation: 'shimmer 3s ease-in-out infinite',
          }}>
            Eid Mubarak
          </div>
          <div style={{
            fontSize: 'clamp(16px, 2.5vw, 26px)',
            color: 'rgba(184, 150, 62, 0.85)',
            letterSpacing: '0.45em',
            marginTop: 14,
            fontFamily: '"Georgia", serif',
            textShadow: '0 0 10px rgba(255, 255, 255, 0.6)',
          }}>
            ✦ &nbsp; مبارك عيد &nbsp; ✦
          </div>
        </div>
      )}

      <style>{`
        @keyframes pulse    { 0%,100%{opacity:.2} 50%{opacity:1} }
        @keyframes popIn    {
          0%   { opacity:0; transform: translate(-50%,-50%) scale(0.3) rotate(-6deg); }
          65%  { opacity:1; transform: translate(-50%,-50%) scale(1.06) rotate(1deg); }
          100% { opacity:1; transform: translate(-50%,-50%) scale(1)    rotate(0deg); }
        }
        @keyframes shimmer  {
          0%,100% { color: #b8963e; text-shadow: 0 0 12px rgba(255,255,255,0.8), 0 0 28px rgba(184,150,62,0.5); }
          50%     { color: #d4a843; text-shadow: 0 0 18px #fff, 0 0 38px rgba(184,150,62,0.7); }
        }
      `}</style>
    </div>
  )
}
