import * as THREE from 'three'
import type { Configuration } from '../core'
import { dakMaten, KIPDEUR, NEST, POOT, VLOER, VLOER_BOVEN, WAND, werkdeur, type Maten, type Onderdeel, type RenZijden } from './opstelling'

/**
 * Parametrische modellen, overgenomen uit de Hok-Studio van Jorn en aangepast aan ons ontwerp:
 * planken wanden, een zadeldak, gaaspanelen met een houten frame, nestkasten met deksel en een loopplank.
 * De maten komen uit de configuratie. Elk model heeft zijn oorsprong onderin het midden.
 */

export const HOUTKLEUR: Record<string, string> = {
  naturel: '#b38c5c',
  groen: '#6b7f5a',
  antraciet: '#4a4f52',
  op_maat: '#b5838d',
}

/** Houttextuur van Jorn: lichte nerven op wit, zodat de kleur van het materiaal erdoor komt. */
export function maakHoutTextuur(): THREE.CanvasTexture | null {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 160; i += 1) {
    const y = Math.random() * 256
    ctx.strokeStyle = `rgba(70,40,15,${Math.random() * 0.13})`
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.bezierCurveTo(80, y + 3, 160, y - 3, 256, y)
    ctx.stroke()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export interface Bouwset {
  hout: THREE.MeshStandardMaterial
  houtDonker: THREE.MeshStandardMaterial
  binnen: THREE.MeshStandardMaterial
  stro: THREE.MeshStandardMaterial
  dak: THREE.MeshStandardMaterial
  isolatie: THREE.MeshStandardMaterial
  donker: THREE.MeshStandardMaterial
  metaal: THREE.MeshStandardMaterial
  messing: THREE.MeshStandardMaterial
  nest: THREE.MeshStandardMaterial
  zitstok: THREE.MeshStandardMaterial
  renHout: THREE.MeshStandardMaterial
  gaasLijn: THREE.LineBasicMaterial
  gaasVlak: THREE.MeshBasicMaterial
  zwaar: boolean
}

export function maakBouwset(config: Configuration, textuur: THREE.Texture | null): Bouwset {
  const kleur = new THREE.Color(HOUTKLEUR[config.materials.color] ?? HOUTKLEUR.naturel)
  const zwaar = config.materials.mesh === 'heavy'
  const hout = (c: THREE.ColorRepresentation, roughness = 0.85) => new THREE.MeshStandardMaterial({ color: c, map: textuur, roughness })
  return {
    hout: hout(kleur),
    houtDonker: hout(kleur.clone().multiplyScalar(0.78)),
    binnen: hout(kleur.clone().lerp(new THREE.Color('#ffffff'), 0.35), 0.95),
    stro: new THREE.MeshStandardMaterial({ color: '#d9c3a5', roughness: 1 }),
    dak: new THREE.MeshStandardMaterial({ color: '#39443f', roughness: 0.9 }),
    isolatie: new THREE.MeshStandardMaterial({ color: '#efe3b8', roughness: 1 }),
    donker: new THREE.MeshStandardMaterial({ color: '#2b2a26', roughness: 0.9 }),
    metaal: new THREE.MeshStandardMaterial({ color: '#6e7376', metalness: 0.5, roughness: 0.45 }),
    messing: new THREE.MeshStandardMaterial({ color: '#b8923a', metalness: 0.6, roughness: 0.35 }),
    nest: hout('#c8a77e', 0.9),
    zitstok: hout('#9b6b3f', 0.8),
    renHout: hout('#a07a4f'),
    gaasLijn: new THREE.LineBasicMaterial({ color: zwaar ? '#3a423e' : '#65736a', transparent: true, opacity: zwaar ? 0.85 : 0.6 }),
    gaasVlak: new THREE.MeshBasicMaterial({ color: '#8a958f', transparent: true, opacity: zwaar ? 0.1 : 0.05, side: THREE.DoubleSide, depthWrite: false }),
    zwaar,
  }
}

export function ruimBouwsetOp(set: Bouwset): void {
  for (const value of Object.values(set)) {
    if (value instanceof THREE.Material) value.dispose()
  }
}

/** Ruimt de geometrie van een groep op. De materialen horen bij de bouwset en gaan daar weg. */
export function ruimGeometrieOp(object: THREE.Object3D): void {
  object.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) child.geometry.dispose()
  })
}

function blok(groep: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, materiaal: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), materiaal)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  groep.add(mesh)
  return mesh
}

/**
 * Gaaspaneel (Jorn): houten frame, een raster van draden en een heel licht vlak.
 * Het vlak maakt het paneel aanklikbaar. Ligt in het xy-vlak, x gecentreerd, y van 0 tot h.
 */
function gaasPaneel(w: number, h: number, set: Bouwset): THREE.Group {
  const groep = new THREE.Group()
  const lat = 0.045
  for (const x of [-w / 2 + lat / 2, w / 2 - lat / 2]) blok(groep, lat, h, lat, x, h / 2, 0, set.renHout)
  for (const y of [lat / 2, h - lat / 2]) blok(groep, w, lat, lat, 0, y, 0, set.renHout)
  // Tussenpalen ongeveer elke 1,5 meter.
  const vakken = Math.ceil(w / 1.5)
  for (let i = 1; i < vakken; i += 1) blok(groep, lat, h, lat, -w / 2 + (w * i) / vakken, h / 2, 0, set.renHout)

  const maas = set.zwaar ? 0.05 : 0.08
  const punten: number[] = []
  for (let x = -w / 2 + lat; x <= w / 2 - lat + 1e-6; x += maas) punten.push(x, lat, 0, x, h - lat, 0)
  for (let y = lat; y <= h - lat + 1e-6; y += maas) punten.push(-w / 2 + lat, y, 0, w / 2 - lat, y, 0)
  const geometrie = new THREE.BufferGeometry()
  geometrie.setAttribute('position', new THREE.Float32BufferAttribute(punten, 3))
  groep.add(new THREE.LineSegments(geometrie, set.gaasLijn))

  const vlak = new THREE.Mesh(new THREE.PlaneGeometry(w, h), set.gaasVlak)
  vlak.position.y = h / 2
  groep.add(vlak)
  return groep
}

/** Ren (Jorn): gaaspanelen rondom en bovenop. Waar het nachthok ertegen staat, blijft die kant open. */
export function bouwRen(m: Maten, set: Bouwset, zijden: RenZijden): THREE.Group {
  const groep = new THREE.Group()
  const h = m.renHoogte
  for (const [kant, stukken] of [
    [-1, zijden.achter],
    [1, zijden.voor],
  ] as const) {
    for (const [a, b] of stukken) {
      const paneel = gaasPaneel(b - a, h, set)
      paneel.position.set((a + b) / 2, 0, (kant * m.rd) / 2)
      groep.add(paneel)
    }
  }
  for (const [kant, stukken] of [
    [-1, zijden.links],
    [1, zijden.rechts],
  ] as const) {
    for (const [a, b] of stukken) {
      const paneel = gaasPaneel(b - a, h, set)
      paneel.rotation.y = Math.PI / 2
      paneel.position.set((kant * m.rw) / 2, 0, (a + b) / 2)
      groep.add(paneel)
    }
  }
  const dak = gaasPaneel(m.rw, m.rd, set)
  dak.rotation.x = -Math.PI / 2
  dak.position.set(0, h, m.rd / 2)
  groep.add(dak)
  return groep
}

/**
 * Nachthok in de stijl van Jorn: op pootjes, wanden van liggende planken, een zadeldak en een loopplank.
 * De kipdeur zit in de rechterwand. De studio draait of spiegelt het hok, zodat die naar de ren wijst. Voorkant en dak zitten in aparte groepen,
 * zodat de binnenweergave ze kan weglaten.
 */
export function bouwNachthok(m: Maten, config: Configuration, set: Bouwset): { groep: THREE.Group; voorkant: THREE.Group; dak: THREE.Group } {
  const groep = new THREE.Group()
  const voorkant = new THREE.Group()
  const dak = new THREE.Group()
  groep.add(voorkant, dak)
  const { cw, cd, ch } = m
  const boven = VLOER_BOVEN + ch

  // Pootjes, en bij een breed hok ook in het midden.
  const poot = 0.06
  const xs = cw > 1.6 ? [-cw / 2 + 0.05, 0, cw / 2 - 0.05] : [-cw / 2 + 0.05, cw / 2 - 0.05]
  for (const x of xs) for (const z of [-cd / 2 + 0.05, cd / 2 - 0.05]) blok(groep, poot, POOT, poot, x, POOT / 2, z, set.houtDonker)

  // Vloer met een laagje stro.
  blok(groep, cw, VLOER, cd, 0, POOT + VLOER / 2, 0, set.houtDonker)
  blok(groep, cw - 2 * WAND, 0.01, cd - 2 * WAND, 0, VLOER_BOVEN + 0.005, 0, set.stro)

  // Wanden van liggende planken (Jorn): elke 12 cm een plank van 11,5 cm.
  const deurBoven = VLOER_BOVEN + KIPDEUR.h
  for (let y = 0; y < ch - 0.005; y += 0.12) {
    const hoogte = Math.min(0.115, ch - y)
    const midden = VLOER_BOVEN + y + hoogte / 2
    blok(groep, cw, hoogte, WAND, 0, midden, -cd / 2 + WAND / 2, set.hout)
    blok(voorkant, cw, hoogte, WAND, 0, midden, cd / 2 - WAND / 2, set.hout)
    blok(groep, WAND, hoogte, cd - 2 * WAND, -cw / 2 + WAND / 2, midden, 0, set.hout)
    if (VLOER_BOVEN + y < deurBoven - 0.01) {
      // Rechterwand met de opening van de kipdeur.
      const lengte = cd / 2 - WAND - KIPDEUR.b / 2
      if (lengte > 0.005) {
        for (const kant of [-1, 1]) blok(groep, WAND, hoogte, lengte, cw / 2 - WAND / 2, midden, kant * (KIPDEUR.b / 2 + lengte / 2), set.hout)
      }
    } else {
      blok(groep, WAND, hoogte, cd - 2 * WAND, cw / 2 - WAND / 2, midden, 0, set.hout)
    }
  }
  // Binnenkant iets lichter, zodat je in de binnenweergave de inrichting goed ziet.
  blok(groep, cw - 2 * WAND - 0.002, ch - 0.01, 0.004, 0, VLOER_BOVEN + ch / 2, -cd / 2 + WAND + 0.002, set.binnen)

  // Hoeklatten.
  for (const x of [-cw / 2, cw / 2]) {
    blok(groep, 0.05, ch, 0.05, x, VLOER_BOVEN + ch / 2, -cd / 2, set.houtDonker)
    blok(voorkant, 0.05, ch, 0.05, x, VLOER_BOVEN + ch / 2, cd / 2, set.houtDonker)
  }

  // Kipdeur: lijst om de opening en een schuifje dat omhoog staat.
  const xDeur = cw / 2 + 0.012
  for (const kant of [-1, 1]) blok(groep, 0.02, KIPDEUR.h + 0.36, 0.025, xDeur, VLOER_BOVEN + (KIPDEUR.h + 0.36) / 2, kant * (KIPDEUR.b / 2 + 0.0125), set.donker)
  const schuif = Math.max(0.1, Math.min(KIPDEUR.h, ch - KIPDEUR.h - 0.08))
  blok(groep, 0.015, schuif, KIPDEUR.b, xDeur + 0.005, deurBoven + schuif / 2 + 0.01, 0, set.houtDonker)

  // Loopplank (Jorn) van de kipdeur naar de grond in de ren.
  const lengte = VLOER_BOVEN * 1.8
  const plank = new THREE.Group()
  plank.position.set(cw / 2 + lengte / 2, VLOER_BOVEN / 2, 0)
  plank.rotation.z = -Math.atan2(VLOER_BOVEN, lengte)
  groep.add(plank)
  const schuin = Math.hypot(lengte, VLOER_BOVEN)
  blok(plank, schuin, 0.025, 0.3, 0, 0, 0, set.hout)
  for (let i = 0; i < 6; i += 1) blok(plank, 0.025, 0.02, 0.3, -schuin / 2 + 0.06 + (i * (schuin - 0.12)) / 5, 0.022, 0, set.houtDonker)

  // Werkdeur in de voorkant, met scharnieren en een greep.
  const deur = werkdeur(m)
  const yDeur = VLOER_BOVEN + 0.06 + deur.h / 2
  blok(voorkant, deur.b, deur.h, 0.015, deur.x, yDeur, cd / 2 + 0.008, set.houtDonker)
  for (const dy of [-deur.h / 3, deur.h / 3]) blok(voorkant, 0.06, 0.025, 0.01, deur.x - deur.b / 2 + 0.03, yDeur + dy, cd / 2 + 0.02, set.metaal)
  blok(voorkant, 0.02, 0.07, 0.02, deur.x + deur.b / 2 - 0.04, yDeur + 0.06, cd / 2 + 0.025, set.metaal)

  // Zadeldak (Jorn). Standaard: houten dak met dakleer. Met isolatie: dikker, met een isolatielaag ertussen.
  const { stijging } = dakMaten(cw, ch, config.materials.roof === 'insulated')
  const hoek = Math.atan2(stijging, cw / 2)
  const lagen: [number, THREE.Material][] =
    config.materials.roof === 'insulated'
      ? [
          [0.015, set.houtDonker],
          [0.05, set.isolatie],
          [0.02, set.dak],
        ]
      : [
          [0.015, set.houtDonker],
          [0.02, set.dak],
        ]
  const lengteDak = Math.hypot(cw / 2, stijging) + 0.1
  for (const kant of [-1, 1]) {
    const helft = new THREE.Group()
    helft.position.set((kant * cw) / 4, boven + stijging / 2, 0)
    helft.rotation.z = -kant * hoek
    let y = 0
    for (const [dikte, materiaal] of lagen) {
      blok(helft, lengteDak, dikte, cd + 0.18, kant * 0.05, y + dikte / 2, 0, materiaal)
      y += dikte
    }
    dak.add(helft)
  }
  const dikte = lagen.reduce((som, [d]) => som + d, 0)
  blok(dak, 0.08, 0.04, cd + 0.2, 0, boven + stijging + dikte, 0, set.dak)

  // Gevels: driehoeken boven de voor- en achterwand.
  const vorm = new THREE.Shape()
  vorm.moveTo(-cw / 2, 0)
  vorm.lineTo(cw / 2, 0)
  vorm.lineTo(0, stijging)
  vorm.closePath()
  for (const [doel, z] of [
    [groep, -cd / 2],
    [voorkant, cd / 2 - WAND],
  ] as const) {
    const gevel = new THREE.Mesh(new THREE.ExtrudeGeometry(vorm, { depth: WAND, bevelEnabled: false }), set.hout)
    gevel.position.set(0, boven, z)
    gevel.castShadow = true
    doel.add(gevel)
  }

  return { groep, voorkant, dak }
}

/** Nestkast (Jorn): kist met een deksel en een opening aan de voorkant. */
export function bouwNestkast(set: Bouwset): THREE.Group {
  const groep = new THREE.Group()
  blok(groep, NEST.w, NEST.h, NEST.d, 0, NEST.h / 2, 0, set.nest)
  blok(groep, NEST.w + 0.04, 0.025, NEST.d + 0.04, 0, NEST.h + 0.0125, 0, set.dak)
  blok(groep, NEST.w * 0.62, NEST.h * 0.5, 0.004, 0, NEST.h * 0.42, NEST.d / 2 + 0.002, set.donker)
  blok(groep, NEST.w * 0.62, 0.03, 0.006, 0, NEST.h * 0.17, NEST.d / 2 + 0.004, set.stro)
  return groep
}

/** Zitstok (Jorn): een ronde stok met een steuntje aan beide kanten. */
export function bouwZitstok(lengte: number, set: Bouwset): THREE.Group {
  const groep = new THREE.Group()
  const stok = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, lengte, 12), set.zitstok)
  stok.rotation.z = Math.PI / 2
  stok.position.y = 0.02
  stok.castShadow = true
  groep.add(stok)
  for (const kant of [-1, 1]) blok(groep, 0.03, 0.06, 0.05, (kant * (lengte - 0.03)) / 2, 0.01, 0, set.houtDonker)
  return groep
}

/** Extra's: de automatische deuropener en het roofdierveilige slot. */
export function bouwExtra(onderdeel: Onderdeel, set: Bouwset): THREE.Group {
  const groep = new THREE.Group()
  const { w, h, d } = onderdeel.maat
  if (onderdeel.sku === 'DEMO-AUTO') {
    blok(groep, w, h, d, 0, h / 2, 0, set.metaal)
    blok(groep, 0.004, 0.03, 0.05, w / 2 + 0.002, h * 0.7, 0, set.isolatie)
    const lampje = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshBasicMaterial({ color: '#3fbf5f' }))
    lampje.position.set(w / 2 + 0.004, h * 0.3, 0.03)
    groep.add(lampje)
  } else {
    blok(groep, w, 0.03, 0.008, 0, h * 0.75, 0, set.metaal)
    blok(groep, w * 0.6, h * 0.42, d * 0.7, 0, h * 0.3, d * 0.2, set.messing)
    const beugel = new THREE.Mesh(new THREE.TorusGeometry(w * 0.2, 0.005, 6, 16, Math.PI), set.metaal)
    beugel.position.set(0, h * 0.5, d * 0.2)
    groep.add(beugel)
  }
  return groep
}

/** Ruimt de materialen op die een extra zelf heeft gemaakt (het lampje). */
export function ruimEigenMaterialenOp(object: THREE.Object3D, set: Bouwset): void {
  const vanSet = new Set<THREE.Material>(Object.values(set).filter((v): v is THREE.Material => v instanceof THREE.Material))
  object.traverse((child) => {
    if (child instanceof THREE.Mesh && !vanSet.has(child.material as THREE.Material)) (child.material as THREE.Material).dispose()
  })
}
