import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import type { Configuration } from '../core'
import {
  bouwExtra,
  bouwNachthok,
  bouwNestkast,
  bouwRen,
  bouwZitstok,
  maakBouwset,
  maakHoutTextuur,
  ruimBouwsetOp,
  ruimEigenMaterialenOp,
  ruimGeometrieOp,
  type Bouwset,
} from './bouw'
import { binnenNachthok, magneetSnap, maatNaSchalen, maten, opRaster, renZijden, VLOER_BOVEN, type Onderdeel, type Stand } from './opstelling'

/**
 * De 3D-studio, gebaseerd op de Hok-Studio van Jorn (three.js).
 * Van Jorn: scène en licht, houten modellen, direct slepen op de grond, raster en magnetisch aansluiten,
 * de gizmo om te verplaatsen, draaien en schalen, en de camerastanden.
 * Anders dan bij Jorn tekent de studio alleen wat in het ontwerp staat. Elke wijziging gaat terug naar het ontwerp,
 * zodat de stappen, de prijs en de meldingen meteen meerekenen.
 */

export type Camerastand = 'schuin' | 'boven' | 'voor' | 'zij' | 'binnen'
export type Gereedschap = 'translate' | 'rotate' | 'scale'

export interface StudioGebeurtenissen {
  kies: (id: string | null) => void
  verplaats: (id: string, stand: Stand) => void
  /** Nieuw ontwerp na schalen. De maten zijn al afgerond op de toegestane maten van het model. */
  schaal: (config: Configuration) => void
  /** Tijdens het schalen: het ontwerp zoals het wordt. null als het schalen klaar is. */
  maatLive: (config: Configuration | null) => void
}

export interface StudioToestand {
  config: Configuration
  onderdelen: Onderdeel[]
  binnen: boolean
  gekozen: string | null
  vastklikken: boolean
}

interface Sleep {
  id: string
  object: THREE.Object3D
  vlak: THREE.Plane
  offset: THREE.Vector3
  bewogen: boolean
  pointerId: number
}

interface Tween {
  vanPos: THREE.Vector3
  naarPos: THREE.Vector3
  vanDoel: THREE.Vector3
  naarDoel: THREE.Vector3
  start: number
}

const OMHOOG = new THREE.Vector3(0, 1, 0)

function standVan(object: THREE.Object3D): Stand {
  return { x: object.position.x, y: object.position.y, z: object.position.z, rot: object.rotation.y }
}

function zichtbaar(object: THREE.Object3D | null): boolean {
  for (let o = object; o; o = o.parent) if (!o.visible) return false
  return true
}

function minderBeweging(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export class HokStudio {
  events: StudioGebeurtenissen

  private readonly container: HTMLElement
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(40, 1, 0.05, 200)
  private readonly orbit: OrbitControls
  private readonly transform: TransformControls
  private readonly raycaster = new THREE.Raycaster()
  private readonly zon: THREE.DirectionalLight
  private readonly grond: THREE.Mesh
  private readonly raster: THREE.GridHelper
  private readonly wereld = new THREE.Group()
  private readonly textuur: THREE.CanvasTexture | null
  private readonly resizeObserver: ResizeObserver
  private frame = 0
  private bouwset: Bouwset | null = null
  private objecten = new Map<string, THREE.Object3D>()
  private nachthokDelen: { voorkant: THREE.Group; dak: THREE.Group } | null = null
  private toestand: StudioToestand | null = null
  private bouwSleutel = ''
  private gekozenId: string | null = null
  private selectieKader: THREE.BoxHelper | null = null
  private gereedschap: Gereedschap = 'translate'
  private sleep: Sleep | null = null
  private neer: { x: number; y: number; opLeeg: boolean } | null = null
  private tween: Tween | null = null

  constructor(container: HTMLElement, events: StudioGebeurtenissen) {
    this.container = container
    this.events = events

    this.renderer = new THREE.WebGLRenderer({ antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    const dom = this.renderer.domElement
    dom.style.display = 'block'
    container.appendChild(dom)

    this.scene.background = new THREE.Color('#e6ebe3')
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x87927c, 2.4))
    this.zon = new THREE.DirectionalLight(0xfff2dc, 2.5)
    this.zon.castShadow = true
    this.zon.shadow.mapSize.set(2048, 2048)
    this.zon.shadow.bias = -0.0004
    this.scene.add(this.zon, this.zon.target)

    this.grond = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: '#b5c3a9', roughness: 1 }))
    this.grond.rotation.x = -Math.PI / 2
    this.grond.position.y = -0.015
    this.grond.receiveShadow = true
    this.raster = new THREE.GridHelper(30, 120, 0x81917a, 0xa8b5a2)
    this.scene.add(this.grond, this.raster, this.wereld)

    // Volgorde telt: eerst de gizmo, dan het slepen, dan de camera.
    // Zo gaat de gizmo voor, en kan het slepen de camera uitzetten voordat die begint te draaien.
    this.transform = new TransformControls(this.camera, dom)
    this.transform.size = 1.1
    this.scene.add(this.transform.getHelper())
    dom.addEventListener('pointerdown', this.opNeer)
    dom.addEventListener('pointermove', this.opBeweeg)
    dom.addEventListener('pointerup', this.opLos)
    dom.addEventListener('pointercancel', this.opLos)
    dom.addEventListener('contextmenu', this.geenMenu)

    this.orbit = new OrbitControls(this.camera, dom)
    this.orbit.enableDamping = true
    this.orbit.dampingFactor = 0.08
    this.orbit.maxPolarAngle = Math.PI / 2 - 0.02
    this.orbit.minDistance = 0.6
    this.orbit.maxDistance = 40
    // Links op de achtergrond en rechts draaien allebei de camera. Shift of Ctrl met slepen schuift.
    this.orbit.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }

    // Gaat iemand zelf draaien, dan stopt de camerabeweging naar een vaste stand.
    this.orbit.addEventListener('start', () => {
      this.tween = null
    })

    this.transform.addEventListener('dragging-changed', (event) => {
      this.orbit.enabled = !event.value
      if (!event.value) this.gizmoKlaar()
    })
    this.transform.addEventListener('objectChange', () => this.gizmoBeweegt())

    this.raycaster.params.Line = { threshold: 0.01 }
    this.textuur = maakHoutTextuur()

    this.resizeObserver = new ResizeObserver(() => this.pasGrootteAan())
    this.resizeObserver.observe(container)
    this.pasGrootteAan()
    this.frame = requestAnimationFrame(this.teken)
  }

  // ---------- Bijwerken vanuit React ----------

  bijwerken(toestand: StudioToestand): void {
    const eersteKeer = this.toestand === null
    const binnenWissel = this.toestand !== null && this.toestand.binnen !== toestand.binnen
    this.toestand = toestand
    this.verwerk()
    if (eersteKeer) this.camerastand(toestand.binnen ? 'binnen' : 'schuin', true)
    else if (binnenWissel) this.camerastand(toestand.binnen ? 'binnen' : 'schuin')
  }

  zetGereedschap(gereedschap: Gereedschap): void {
    this.gereedschap = gereedschap
    this.koppelGizmo()
  }

  /** Punt op de vloer van het nachthok onder de muis, in de maten van het nachthok. Voor slepen uit de bibliotheek. */
  puntInNachthok(clientX: number, clientY: number): Stand | null {
    const hok = this.objecten.get('nachthok')
    if (!hok) return null
    this.zetStraal(clientX, clientY)
    const punt = new THREE.Vector3()
    if (!this.raycaster.ray.intersectPlane(new THREE.Plane(OMHOOG, -VLOER_BOVEN), punt)) return null
    const lokaal = hok.worldToLocal(punt)
    return { x: lokaal.x, y: VLOER_BOVEN, z: lokaal.z, rot: 0 }
  }

  camerastand(stand: Camerastand, direct = false): void {
    const doel = this.cameraDoel(stand)
    if (!doel) return
    if (direct || minderBeweging()) {
      this.tween = null
      this.camera.position.copy(doel.pos)
      this.orbit.target.copy(doel.doel)
      this.orbit.update()
      return
    }
    this.tween = { vanPos: this.camera.position.clone(), naarPos: doel.pos, vanDoel: this.orbit.target.clone(), naarDoel: doel.doel, start: performance.now() }
  }

  dispose(): void {
    cancelAnimationFrame(this.frame)
    this.resizeObserver.disconnect()
    const dom = this.renderer.domElement
    dom.removeEventListener('pointerdown', this.opNeer)
    dom.removeEventListener('pointermove', this.opBeweeg)
    dom.removeEventListener('pointerup', this.opLos)
    dom.removeEventListener('pointercancel', this.opLos)
    dom.removeEventListener('contextmenu', this.geenMenu)
    this.transform.detach()
    this.transform.dispose()
    this.orbit.dispose()
    this.verwijderKader()
    this.ruimWereldOp()
    this.grond.geometry.dispose()
    ;(this.grond.material as THREE.Material).dispose()
    this.raster.dispose()
    this.textuur?.dispose()
    this.renderer.dispose()
    dom.remove()
  }

  // ---------- Bouwen ----------

  private verwerk(): void {
    const t = this.toestand
    if (!t) return
    const sleutel = JSON.stringify([t.config.dimensions, t.config.materials, t.config.extras, t.onderdelen])
    // Tijdens slepen niet opnieuw bouwen. Na het loslaten komt er toch een nieuwe toestand.
    let herbouwd = false
    if (sleutel !== this.bouwSleutel && !this.sleep && !this.transform.dragging) {
      this.bouw(t)
      this.bouwSleutel = sleutel
      herbouwd = true
    }
    this.pasZichtbaarheidToe()
    this.zetSelectie(t.gekozen, herbouwd)
  }

  private ruimWereldOp(): void {
    for (const kind of [...this.wereld.children]) {
      ruimGeometrieOp(kind)
      if (this.bouwset) ruimEigenMaterialenOp(kind, this.bouwset)
    }
    this.wereld.clear()
    if (this.bouwset) ruimBouwsetOp(this.bouwset)
    this.bouwset = null
    this.objecten.clear()
    this.nachthokDelen = null
  }

  private bouw(t: StudioToestand): void {
    this.transform.detach()
    this.verwijderKader()
    this.ruimWereldOp()

    const m = maten(t.config)
    const set = maakBouwset(t.config, this.textuur)
    this.bouwset = set
    const plaats = (object: THREE.Object3D, onderdeel: Onderdeel) => {
      object.rotation.order = 'YXZ'
      object.position.set(onderdeel.stand.x, onderdeel.stand.y, onderdeel.stand.z)
      object.rotation.set(0, onderdeel.stand.rot, 0)
      object.userData.onderdeelId = onderdeel.id
      this.objecten.set(onderdeel.id, object)
    }

    const hok = bouwNachthok(m, t.config, set)
    const ren = bouwRen(m, set, renZijden(t.onderdelen))
    for (const onderdeel of t.onderdelen) {
      if (onderdeel.id === 'nachthok') {
        plaats(hok.groep, onderdeel)
        this.wereld.add(hok.groep)
      } else if (onderdeel.id === 'ren') {
        plaats(ren, onderdeel)
        this.wereld.add(ren)
      } else {
        const object =
          onderdeel.soort === 'nestkast' ? bouwNestkast(set) : onderdeel.soort === 'zitstok' ? bouwZitstok(onderdeel.maat.w, set) : bouwExtra(onderdeel, set)
        plaats(object, onderdeel)
        hok.groep.add(object)
      }
    }
    this.nachthokDelen = { voorkant: hok.voorkant, dak: hok.dak }

    // Zon en schaduw passend bij het ontwerp.
    const bol = new THREE.Box3().setFromObject(this.wereld).getBoundingSphere(new THREE.Sphere())
    const r = Math.max(2, bol.radius + 0.5)
    this.zon.target.position.copy(bol.center)
    this.zon.position.copy(bol.center).add(new THREE.Vector3(-0.45, 0.85, 0.6).multiplyScalar(r * 2.5))
    Object.assign(this.zon.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: r * 6 })
    this.zon.shadow.camera.updateProjectionMatrix()
  }

  private pasZichtbaarheidToe(): void {
    const binnen = this.toestand?.binnen ?? false
    if (this.nachthokDelen) {
      this.nachthokDelen.voorkant.visible = !binnen
      this.nachthokDelen.dak.visible = !binnen
    }
    for (const onderdeel of this.toestand?.onderdelen ?? []) {
      const object = this.objecten.get(onderdeel.id)
      if (object && onderdeel.opVoorkant) object.visible = !binnen
    }
  }

  private onderdeel(id: string | null): Onderdeel | undefined {
    return id ? this.toestand?.onderdelen.find((o) => o.id === id) : undefined
  }

  // ---------- Selectie en gizmo ----------

  private verwijderKader(): void {
    if (!this.selectieKader) return
    this.scene.remove(this.selectieKader)
    this.selectieKader.geometry.dispose()
    ;(this.selectieKader.material as THREE.Material).dispose()
    this.selectieKader = null
  }

  private zetSelectie(id: string | null, opnieuw = false): void {
    if (id === this.gekozenId && !opnieuw) return
    this.gekozenId = id
    this.transform.detach()
    this.verwijderKader()
    const object = id ? this.objecten.get(id) : undefined
    if (!object) return
    this.selectieKader = new THREE.BoxHelper(object, 0x2785df)
    this.scene.add(this.selectieKader)
    this.koppelGizmo()
  }

  private koppelGizmo(): void {
    this.transform.detach()
    const onderdeel = this.onderdeel(this.gekozenId)
    const object = this.gekozenId ? this.objecten.get(this.gekozenId) : undefined
    if (!onderdeel || !object || !onderdeel.verplaatsbaar) return
    const los = !onderdeel.inNachthok
    if (this.gereedschap === 'scale' && !los) return
    const t = this.transform
    t.setMode(this.gereedschap)
    t.setSpace(this.gereedschap === 'translate' ? 'world' : 'local')
    t.showX = this.gereedschap !== 'rotate'
    t.showZ = this.gereedschap !== 'rotate'
    // Nachthok en ren blijven op de grond. Alleen de hoogte van het nachthok is een maat.
    t.showY = this.gereedschap === 'rotate' || (this.gereedschap === 'translate' ? !los : onderdeel.id === 'nachthok')
    const vast = this.toestand?.vastklikken ?? true
    t.setTranslationSnap(vast ? (los ? 0.25 : 0.05) : null)
    t.setRotationSnap(vast ? Math.PI / 12 : null)
    t.setScaleSnap(null)
    t.attach(object)
  }

  private gizmoBeweegt(): void {
    const object = this.transform.object
    const onderdeel = this.onderdeel(this.gekozenId)
    if (!object || !onderdeel || !this.toestand) return
    object.rotation.x = 0
    object.rotation.z = 0
    if (this.gereedschap === 'scale') {
      object.scale.set(Math.max(0.2, object.scale.x), Math.max(0.2, object.scale.y), Math.max(0.2, object.scale.z))
      this.events.maatLive(maatNaSchalen(this.toestand.config, onderdeel.id, object.scale) ?? this.toestand.config)
      return
    }
    if (onderdeel.inNachthok) {
      const s = binnenNachthok(standVan(object), onderdeel.maat, maten(this.toestand.config))
      object.position.set(s.x, s.y, s.z)
    } else {
      object.position.y = 0
    }
  }

  private gizmoKlaar(): void {
    const object = this.transform.object
    const onderdeel = this.onderdeel(this.gekozenId)
    if (!object || !onderdeel || !this.toestand) return
    if (this.gereedschap === 'scale') {
      const nieuw = maatNaSchalen(this.toestand.config, onderdeel.id, object.scale)
      object.scale.set(1, 1, 1)
      this.events.maatLive(null)
      if (nieuw) this.events.schaal(nieuw)
      return
    }
    const stand = standVan(object)
    const oud = onderdeel.stand
    const gelijk = Math.abs(stand.x - oud.x) + Math.abs(stand.y - oud.y) + Math.abs(stand.z - oud.z) + Math.abs(stand.rot - oud.rot) < 1e-4
    if (!gelijk) this.events.verplaats(onderdeel.id, stand)
    else this.verwerk()
  }

  // ---------- Aanwijzen en slepen (Jorn) ----------

  private zetStraal(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect()
    const punt = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(punt, this.camera)
  }

  private raak(clientX: number, clientY: number): string | null {
    this.zetStraal(clientX, clientY)
    for (const treffer of this.raycaster.intersectObjects(this.wereld.children, true)) {
      if (!zichtbaar(treffer.object)) continue
      let object: THREE.Object3D | null = treffer.object
      while (object && !object.userData.onderdeelId) object = object.parent
      if (object) return object.userData.onderdeelId as string
    }
    return null
  }

  private opNeer = (event: PointerEvent): void => {
    if (event.button !== 0 || !this.toestand) return
    if (this.transform.dragging || this.transform.axis !== null) return
    const id = this.raak(event.clientX, event.clientY)
    this.neer = { x: event.clientX, y: event.clientY, opLeeg: id === null }
    if (!id) return
    const onderdeel = this.onderdeel(id)
    const wasGekozen = this.gekozenId === id
    if (!wasGekozen) {
      this.zetSelectie(id)
      this.events.kies(id)
    }
    if (!onderdeel?.verplaatsbaar) return
    // Op een touchscreen eerst kiezen en dan slepen. Anders verschuif je het hok als je alleen wilt draaien.
    if (event.pointerType === 'touch' && !wasGekozen) return
    const object = this.objecten.get(id)
    if (!object?.parent) return
    const wereldPos = object.getWorldPosition(new THREE.Vector3())
    const vlak = new THREE.Plane(OMHOOG, -wereldPos.y)
    const punt = new THREE.Vector3()
    if (!this.raycaster.ray.intersectPlane(vlak, punt)) return
    const lokaal = object.parent.worldToLocal(punt)
    this.sleep = { id, object, vlak, offset: object.position.clone().sub(lokaal), bewogen: false, pointerId: event.pointerId }
    this.orbit.enabled = false
    this.renderer.domElement.setPointerCapture(event.pointerId)
    this.renderer.domElement.style.cursor = 'grabbing'
  }

  private opBeweeg = (event: PointerEvent): void => {
    const s = this.sleep
    const t = this.toestand
    if (s && t) {
      this.zetStraal(event.clientX, event.clientY)
      const punt = new THREE.Vector3()
      if (!this.raycaster.ray.intersectPlane(s.vlak, punt) || !s.object.parent) return
      const onderdeel = this.onderdeel(s.id)
      if (!onderdeel) return
      const lokaal = s.object.parent.worldToLocal(punt).add(s.offset)
      if (onderdeel.inNachthok) {
        const x = t.vastklikken ? opRaster(lokaal.x, 0.05) : lokaal.x
        const z = t.vastklikken ? opRaster(lokaal.z, 0.05) : lokaal.z
        const b = binnenNachthok({ x, y: s.object.position.y, z, rot: s.object.rotation.y }, onderdeel.maat, maten(t.config))
        s.object.position.set(b.x, b.y, b.z)
      } else {
        let pos = { x: lokaal.x, z: lokaal.z }
        if (t.vastklikken) pos = magneetSnap(s.id, { x: opRaster(pos.x), z: opRaster(pos.z) }, t.onderdelen)
        s.object.position.set(pos.x, 0, pos.z)
      }
      s.bewogen = true
      return
    }
    if (event.pointerType === 'mouse' && !this.transform.dragging && event.buttons === 0) {
      const id = this.raak(event.clientX, event.clientY)
      this.renderer.domElement.style.cursor = id ? (this.onderdeel(id)?.verplaatsbaar ? 'grab' : 'pointer') : ''
    }
  }

  private opLos = (event: PointerEvent): void => {
    const s = this.sleep
    if (s) {
      this.sleep = null
      this.orbit.enabled = true
      this.renderer.domElement.style.cursor = ''
      if (this.renderer.domElement.hasPointerCapture(s.pointerId)) this.renderer.domElement.releasePointerCapture(s.pointerId)
      if (s.bewogen) this.events.verplaats(s.id, standVan(s.object))
      else this.verwerk()
    } else if (this.neer?.opLeeg && Math.hypot(event.clientX - this.neer.x, event.clientY - this.neer.y) < 5) {
      // Klik op de achtergrond zonder te slepen: selectie weg. Slepen om te draaien laat de selectie staan.
      this.zetSelectie(null)
      this.events.kies(null)
    }
    this.neer = null
  }

  private geenMenu = (event: Event): void => event.preventDefault()

  // ---------- Camera ----------

  private cameraDoel(stand: Camerastand): { pos: THREE.Vector3; doel: THREE.Vector3 } | null {
    const kader = new THREE.Box3()
    for (const id of ['nachthok', 'ren']) {
      const object = this.objecten.get(id)
      if (object) kader.expandByObject(object)
    }
    if (kader.isEmpty() || !this.toestand) return null
    const c = kader.getCenter(new THREE.Vector3())
    const s = kader.getSize(new THREE.Vector3())
    // Op een smal scherm verder naar achteren, zodat alles in beeld blijft.
    const ver = Math.max(1, 1.25 / Math.max(this.camera.aspect, 0.3))
    const r = Math.max(s.x, s.z, 1.5) * ver
    const V = THREE.Vector3
    switch (stand) {
      case 'schuin': {
        // Van linksvoor, iets naar het nachthok toe: dan zie je de voorkant van het hok en de ren erachter.
        const hok = this.objecten.get('nachthok')
        const doel = new V(c.x, s.y * 0.3, c.z)
        if (hok) doel.lerp(new V(hok.position.x, s.y * 0.35, hok.position.z), 0.35)
        return { pos: new V(doel.x - r * 0.75, s.y * 0.5 + r * 0.75, doel.z + r * 1.25), doel }
      }
      case 'boven':
        return { pos: new V(c.x, r * 1.9 + 1, c.z + 0.01), doel: new V(c.x, 0, c.z) }
      case 'voor':
        return { pos: new V(c.x, s.y * 0.55, c.z + s.z / 2 + r * 1.2), doel: new V(c.x, s.y * 0.4, c.z) }
      case 'zij':
        // Van de kant van het nachthok, zodat de ren er niet voor staat.
        return { pos: new V(c.x - s.x / 2 - r * 1.2, s.y * 0.55, c.z), doel: new V(c.x, s.y * 0.4, c.z) }
      case 'binnen': {
        const hok = this.objecten.get('nachthok')
        if (!hok) return null
        const m = maten(this.toestand.config)
        const midden = hok.localToWorld(new V(0, VLOER_BOVEN + m.ch / 2, 0))
        const voor = new V(0, 0, 1).applyQuaternion(hok.getWorldQuaternion(new THREE.Quaternion()))
        const afstand = (Math.max(m.cw, m.ch) * 1.15 + 0.4) * Math.max(1, 1.1 / Math.max(this.camera.aspect, 0.3))
        return { pos: midden.clone().addScaledVector(voor, m.cd / 2 + afstand).add(new V(0, m.ch * 0.35, 0)), doel: midden }
      }
    }
  }

  private pasGrootteAan(): void {
    const w = this.container.clientWidth
    const h = this.container.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  private teken = (): void => {
    this.frame = requestAnimationFrame(this.teken)
    if (this.tween) {
      const t = Math.min(1, (performance.now() - this.tween.start) / 450)
      const e = 1 - (1 - t) ** 3
      this.camera.position.lerpVectors(this.tween.vanPos, this.tween.naarPos, e)
      this.orbit.target.lerpVectors(this.tween.vanDoel, this.tween.naarDoel, e)
      if (t === 1) this.tween = null
    }
    this.orbit.update()
    this.selectieKader?.update()
    this.renderer.render(this.scene, this.camera)
  }
}
