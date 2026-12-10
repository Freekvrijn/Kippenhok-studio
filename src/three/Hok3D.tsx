import { OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { DoubleSide } from 'three'
import type { Configuration } from '../core'

/**
 * 3D-weergave van het ontwerp (PRD 7.3), met React Three Fiber.
 * Rekent in meters. Nachthok en ren staan naast elkaar, net als in de 2D-plattegrond.
 * ASSUMPTION (A17): de ren is even hoog als het nachthok. De configuratie kent geen hoogte voor de ren.
 */

const WALL_COLORS: Record<string, string> = {
  naturel: '#c9a27c',
  groen: '#6b7f5a',
  antraciet: '#3d4245',
  op_maat: '#b5838d',
}

const m = (mm: number) => mm / 1000

function Gaas({ w, h, position, rotation, heavy }: { w: number; h: number; position: [number, number, number]; rotation?: [number, number, number]; heavy: boolean }) {
  const step = heavy ? 0.1 : 0.15
  return (
    <group position={position} rotation={rotation}>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color={heavy ? '#55605b' : '#9aa5a0'} transparent opacity={heavy ? 0.22 : 0.12} side={DoubleSide} depthWrite={false} />
      </mesh>
      <mesh>
        <planeGeometry args={[w, h, Math.max(1, Math.round(w / step)), Math.max(1, Math.round(h / step))]} />
        <meshBasicMaterial color={heavy ? '#3a423e' : '#7d8883'} wireframe transparent opacity={heavy ? 0.55 : 0.35} />
      </mesh>
    </group>
  )
}

function Hok({ config }: { config: Configuration }) {
  const cw = m(config.dimensions.coop.w)
  const cd = m(config.dimensions.coop.d)
  const ch = m(config.dimensions.coop.h)
  const rw = m(config.dimensions.run.w)
  const rd = m(config.dimensions.run.d)
  const rh = ch
  const heavy = config.materials.mesh === 'heavy'
  const wall = WALL_COLORS[config.materials.color] ?? WALL_COLORS.naturel
  const roofThick = config.materials.roof === 'insulated' ? 0.1 : 0.04
  const nests = Math.min(config.parts.nest_boxes, 8)
  const nestW = Math.min(0.32, (cw - 0.1) / Math.max(nests, 1) - 0.04)

  // Palen op de hoeken en ongeveer elke meter langs de rand van de ren.
  const posts: [number, number][] = []
  const nx = Math.max(1, Math.round(rw))
  const nz = Math.max(1, Math.round(rd))
  for (let i = 0; i <= nx; i += 1) {
    posts.push([cw + (rw * i) / nx, 0], [cw + (rw * i) / nx, rd])
  }
  for (let j = 1; j < nz; j += 1) {
    posts.push([cw + rw, (rd * j) / nz], [cw, (rd * j) / nz])
  }

  return (
    <group position={[-(cw + rw) / 2, 0, -Math.max(cd, rd) / 2]}>
      {/* Nachthok */}
      <mesh position={[cw / 2, ch / 2, cd / 2]} castShadow receiveShadow>
        <boxGeometry args={[cw, ch, cd]} />
        <meshStandardMaterial color={wall} roughness={0.85} />
      </mesh>
      {/* Lessenaarsdak, iets schuin en een beetje overstek */}
      <mesh position={[cw / 2, ch + roofThick / 2 + 0.04, cd / 2]} rotation={[0.12, 0, 0]} castShadow>
        <boxGeometry args={[cw + 0.12, roofThick, cd + 0.2]} />
        <meshStandardMaterial color="#4a3b32" roughness={0.9} />
      </mesh>
      {/* Kipdeur 40 × 40 cm naar de ren */}
      <mesh position={[cw + 0.006, 0.22, Math.min(cd, rd) / 2]}>
        <boxGeometry args={[0.012, 0.4, 0.4]} />
        <meshStandardMaterial color="#2b2a26" />
      </mesh>
      {config.extras.includes('DEMO-AUTO') ? (
        <mesh position={[cw + 0.03, 0.5, Math.min(cd, rd) / 2]}>
          <boxGeometry args={[0.06, 0.12, 0.16]} />
          <meshStandardMaterial color="#6e7376" metalness={0.4} />
        </mesh>
      ) : null}
      {/* Nestkasten aan de achterkant */}
      {Array.from({ length: nests }, (_, i) => (
        <mesh key={i} position={[0.07 + nestW / 2 + i * (nestW + 0.04), ch * 0.4, -0.16]} castShadow>
          <boxGeometry args={[nestW, 0.3, 0.32]} />
          <meshStandardMaterial color={wall} roughness={0.9} />
        </mesh>
      ))}

      {/* Ren: palen, bovenrand en gaas */}
      {posts.map(([x, z], i) => (
        <mesh key={`p${i}`} position={[x, rh / 2, z]} castShadow>
          <boxGeometry args={[0.05, rh, 0.05]} />
          <meshStandardMaterial color="#8a6a4c" />
        </mesh>
      ))}
      <Gaas w={rw} h={rh} position={[cw + rw / 2, rh / 2, 0]} heavy={heavy} />
      <Gaas w={rw} h={rh} position={[cw + rw / 2, rh / 2, rd]} heavy={heavy} />
      <Gaas w={rd} h={rh} position={[cw + rw, rh / 2, rd / 2]} rotation={[0, Math.PI / 2, 0]} heavy={heavy} />
      <Gaas w={rw} h={rd} position={[cw + rw / 2, rh, rd / 2]} rotation={[-Math.PI / 2, 0, 0]} heavy={heavy} />
      {rd > cd ? (
        <Gaas w={rd - cd} h={rh} position={[cw, rh / 2, cd + (rd - cd) / 2]} rotation={[0, Math.PI / 2, 0]} heavy={heavy} />
      ) : null}
    </group>
  )
}

export default function Hok3D({ config, label }: { config: Configuration; label: string }) {
  const size = Math.max(m(config.dimensions.coop.w + config.dimensions.run.w), m(Math.max(config.dimensions.coop.d, config.dimensions.run.d)))
  const dist = size * 1.25 + 1
  return (
    <div role="img" aria-label={label} className="h-full w-full touch-none">
      <Canvas shadows dpr={[1, 2]} camera={{ position: [dist * 0.55, dist * 0.6, dist], fov: 40 }}>
        <color attach="background" args={['#eef3ea']} />
        <ambientLight intensity={0.75} />
        <directionalLight position={[4, 8, 6]} intensity={1.3} castShadow shadow-mapSize={[1024, 1024]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[size * 4, size * 4]} />
          <meshStandardMaterial color="#a9c79a" />
        </mesh>
        <Hok config={config} />
        <OrbitControls
          makeDefault
          enableDamping
          target={[0, m(config.dimensions.coop.h) / 2, 0]}
          maxPolarAngle={Math.PI / 2.1}
          minDistance={1}
          maxDistance={dist * 3}
        />
      </Canvas>
    </div>
  )
}
