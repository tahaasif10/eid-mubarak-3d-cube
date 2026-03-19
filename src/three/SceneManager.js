import * as THREE from 'three'
import { createStarField }    from './createStarField'
import { createGlassCube }    from './createGlassCube'
import { createFragments }    from './createFragments'
import { createMoon }         from './createMoon'
import { createEidParticles } from './createEidParticles'

// ─────────────────────────────────────────────────────────────────────────────
// Phases:
//   idle  →  shattering  →  moon_appearing
//   →  particles_swirl  →  assembling  →  final
//
// The SAME particle cloud that swirls around the moon transforms into the text.
// Lanterns removed. Separate ambient/text particle systems removed.
// ─────────────────────────────────────────────────────────────────────────────

export class SceneManager {
  constructor(canvas, onPhaseChange) {
    this.canvas  = canvas
    this.onPhase = onPhaseChange   // (phaseName) => void

    this.phase      = 'idle'
    this.phaseTimer = 0
    this.isHovered  = false

    this.clock     = new THREE.Clock()
    this.raycaster = new THREE.Raycaster()
    this.mouse     = new THREE.Vector2(-9999, -9999)

    this._init()
  }

  // ── Setup ──────────────────────────────────────────────────────────────────
  _init() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    })
    this.renderer.setSize(window.innerWidth, window.innerHeight)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setClearColor(0x000008)
    this.renderer.toneMapping        = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.outputColorSpace   = THREE.SRGBColorSpace

    this.scene = new THREE.Scene()
    this.scene.fog = new THREE.FogExp2(0x000510, 0.028)

    this.camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 300)
    this.camera.position.set(0, 0.4, 9)
    this.camera.lookAt(0, 0.2, 0)
    this.targetCamZ = 9

    this.scene.add(new THREE.AmbientLight(0x050515, 1.0))

    // Scene objects
    this.starField   = createStarField(this.scene)
    this.glassCube   = createGlassCube(this.scene)
    this.fragments   = createFragments(this.scene)
    this.moon        = createMoon(this.scene)
    this.eidParticles = createEidParticles(this.scene)

    // Events
    this._onMouseMove = (e) => {
      this.mouse.x =  (e.clientX / window.innerWidth)  * 2 - 1
      this.mouse.y = -(e.clientY / window.innerHeight) * 2 + 1
    }
    this._onClick = () => {
      if (this.phase === 'idle' && this.isHovered) this._triggerShatter()
    }
    this._onResize = () => {
      this.camera.aspect = window.innerWidth / window.innerHeight
      this.camera.updateProjectionMatrix()
      this.renderer.setSize(window.innerWidth, window.innerHeight)
    }
    window.addEventListener('mousemove', this._onMouseMove)
    window.addEventListener('click',     this._onClick)
    window.addEventListener('resize',    this._onResize)

    this._rafId = null
    this._animate()
  }

  // ── Phase transitions ──────────────────────────────────────────────────────
  _triggerShatter() {
    const elapsed = this.clock.elapsedTime
    this._setPhase('shattering')
    this.glassCube.startShatter()
    this.fragments.activate(elapsed)
    document.body.style.cursor = 'default'
  }

  _setPhase(name) {
    this.phase      = name
    this.phaseTimer = 0
    if (this.onPhase) this.onPhase(name)
  }

  // ── Animation loop ─────────────────────────────────────────────────────────
  _animate() {
    this._rafId = requestAnimationFrame(() => this._animate())

    const delta   = Math.min(this.clock.getDelta(), 0.05)
    const elapsed = this.clock.elapsedTime

    this.starField.update(elapsed)

    switch (this.phase) {

      case 'idle': {
        this.raycaster.setFromCamera(this.mouse, this.camera)
        const hits = this.raycaster.intersectObject(this.glassCube.getHitbox(), false)
        const nowHovered = hits.length > 0
        if (nowHovered !== this.isHovered) {
          this.isHovered = nowHovered
          this.glassCube.setHovered(nowHovered)
          document.body.style.cursor = nowHovered ? 'pointer' : 'default'
        }
        this.glassCube.update(elapsed, delta)
        break
      }

      case 'shattering': {
        this.phaseTimer += delta
        this.glassCube.updateShatter(this.phaseTimer)
        this.fragments.update(elapsed, delta)

        if (this.phaseTimer > 2.6) {
          this._setPhase('moon_appearing')
          this.moon.activate(elapsed)
        }
        break
      }

      case 'moon_appearing': {
        this.phaseTimer += delta
        this.moon.update(elapsed, delta)
        this.fragments.update(elapsed, delta)

        // Particles start spawning from the moon after it's mostly visible (~1.5 s in)
        if (this.phaseTimer > 1.5 && this.phaseTimer < 1.55) {
          this.eidParticles.activate(elapsed)
        }
        this.eidParticles.update(elapsed, delta)

        if (this.phaseTimer > 3.0) {
          this._setPhase('particles_swirl')
        }
        break
      }

      case 'particles_swirl': {
        this.phaseTimer += delta
        this.moon.update(elapsed, delta)
        this.fragments.update(elapsed, delta)
        this.eidParticles.update(elapsed, delta)

        // Let particles swirl for 3 seconds, then snap them into text
        if (this.phaseTimer > 3.0) {
          this._setPhase('assembling')
          this.eidParticles.beginAssembly(elapsed)
          // Moon dims so the text can be clearly read
          this.moon.setDim(0.30)
          this.targetCamZ = 8.5
        }
        break
      }

      case 'assembling': {
        this.phaseTimer += delta
        this.moon.update(elapsed, delta)
        this.fragments.update(elapsed, delta)
        this.eidParticles.update(elapsed, delta)

        if (this.phaseTimer > 5.5) {
          this._setPhase('final')
          this.targetCamZ = 14
        }
        break
      }

      case 'final': {
        this.phaseTimer += delta
        this.moon.update(elapsed, delta)
        this.fragments.update(elapsed, delta)
        this.eidParticles.update(elapsed, delta)
        break
      }
    }

    // ── Cinematic camera ────────────────────────────────────────────────────
    this.camera.position.z += (this.targetCamZ - this.camera.position.z) * 0.007

    const drifting = this.phase === 'assembling' || this.phase === 'final'
    if (drifting) {
      this.camera.position.x += (Math.sin(elapsed * 0.12) * 0.7 - this.camera.position.x) * 0.005
      this.camera.position.y += (0.4 + Math.cos(elapsed * 0.09) * 0.35 - this.camera.position.y) * 0.005
    }
    this.camera.lookAt(0, 0.25, 0)

    this.renderer.render(this.scene, this.camera)
  }

  // ── Cleanup ────────────────────────────────────────────────────────────────
  dispose() {
    if (this._rafId) cancelAnimationFrame(this._rafId)
    window.removeEventListener('mousemove', this._onMouseMove)
    window.removeEventListener('click',     this._onClick)
    window.removeEventListener('resize',    this._onResize)
    document.body.style.cursor = 'default'
    this.renderer.dispose()
  }
}
