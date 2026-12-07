// The 3D scene itself (heavy: pulls in three.js). Loaded lazily by Car3D.
// A procedural sports-car body sized from the car's REAL dimensions, plus
// optional live telemetry (camber tilt, wing angle, ride height, wet floor).
//
// Everything here is procedural — no remote models, textures or fonts — so it
// works fully offline once the app shell is cached.

import { Suspense, useMemo, useRef, type MutableRefObject } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { ContactShadows, Environment, Grid, Lightformer, MeshReflectorMaterial, OrbitControls, Sparkles, useGLTF } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import type { Condition } from '../../types'

export interface Telemetry {
  /** Negative = normal camber. Degrees. Tilts the top of the wheel inward. */
  frontCamber?: number | null
  rearCamber?: number | null
  /** Wing angle in degrees (only if the car has an adjustable wing). */
  wingAngle?: number | null
  /** true when the wet suspension rule applies (softer = slightly more rake). */
  softened?: boolean
  /** Shows the wing when true. */
  hasWing?: boolean
}

export interface Car3DProps {
  dims: {
    lengthIn: number | null
    widthIn: number | null
    heightIn: number | null
    wheelbaseIn: number | null
    frontTrackIn: number | null
    rearTrackIn: number | null
  }
  condition?: Condition | null
  telemetry?: Telemetry
  /** Floating dimension callouts (used in the Garage spec view). */
  showDimensions?: boolean
  accent?: string
  wet?: boolean
  /** When set, a real glTF model is loaded and auto-fitted to the car's length. */
  modelUrl?: string
}

// Generic sports-car proportions, in inches, when a real number is missing.
const FALLBACK = {
  lengthIn: 172,
  widthIn: 72,
  heightIn: 50,
  wheelbaseIn: 104,
  frontTrackIn: 62,
  rearTrackIn: 62,
}

// Real inches → world units. A ~172" car becomes ~3.4 units long.
const SCALE = 1 / 50

function toUnits(dims: Car3DProps['dims']) {
  const d = {
    length: (dims.lengthIn ?? FALLBACK.lengthIn) * SCALE,
    width: (dims.widthIn ?? FALLBACK.widthIn) * SCALE,
    height: (dims.heightIn ?? FALLBACK.heightIn) * SCALE,
    wheelbase: (dims.wheelbaseIn ?? FALLBACK.wheelbaseIn) * SCALE,
    frontTrack: (dims.frontTrackIn ?? FALLBACK.frontTrackIn) * SCALE,
    rearTrack: (dims.rearTrackIn ?? FALLBACK.rearTrackIn) * SCALE,
  }
  return d
}

/** Side-profile silhouette of a sleek coupe, extruded to the car's width. */
function useBodyGeometry(length: number, height: number, width: number) {
  return useMemo(() => {
    const L = length
    const H = height
    const x = (f: number) => (f - 0.5) * L // 0 = rear, 1 = front
    const y = (f: number) => f * H

    const shape = new THREE.Shape()
    shape.moveTo(x(0.02), y(0.12)) // rear bottom
    shape.lineTo(x(0.0), y(0.42)) // rear tail
    shape.lineTo(x(0.08), y(0.55)) // trunk lip
    shape.quadraticCurveTo(x(0.26), y(0.62), x(0.4), y(0.95)) // rear glass → roof rise
    shape.quadraticCurveTo(x(0.5), y(1.0), x(0.62), y(0.95)) // roof
    shape.quadraticCurveTo(x(0.78), y(0.86), x(0.86), y(0.5)) // windshield down to hood
    shape.lineTo(x(0.985), y(0.38)) // hood → nose top
    shape.quadraticCurveTo(x(1.0), y(0.32), x(0.99), y(0.14)) // nose
    shape.lineTo(x(0.9), y(0.08)) // front splitter
    shape.lineTo(x(0.12), y(0.06)) // floor
    shape.closePath()

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: width * 0.92,
      bevelEnabled: true,
      bevelThickness: height * 0.08,
      bevelSize: height * 0.08,
      bevelSegments: 4,
      steps: 1,
    })
    geo.translate(0, 0, -(width * 0.92) / 2)
    geo.computeVertexNormals()
    return geo
  }, [length, height, width])
}

function Wheel({
  position,
  radius,
  camberDeg = 0,
  side,
}: {
  position: [number, number, number]
  radius: number
  camberDeg?: number | null
  side: 1 | -1
}) {
  // Negative camber tilts the TOP of the wheel toward the car's centerline.
  const camber = ((camberDeg ?? 0) * Math.PI) / 180
  const tilt = side * camber // +z faces one side; tilt sign flips per side
  const tireW = radius * 0.78
  return (
    <group position={position} rotation={[0, 0, 0]}>
      <group rotation={[Math.PI / 2, 0, tilt]}>
        {/* tire */}
        <mesh castShadow>
          <cylinderGeometry args={[radius, radius, tireW, 28]} />
          <meshStandardMaterial color="#0e0f12" roughness={0.85} metalness={0.1} />
        </mesh>
        {/* rim face (slightly proud, racing-orange) */}
        <mesh position={[0, side * (tireW / 2 + 0.002), 0]} rotation={[0, 0, 0]}>
          <cylinderGeometry args={[radius * 0.62, radius * 0.62, 0.02, 24]} />
          <meshStandardMaterial color="#c9ced6" metalness={0.9} roughness={0.25} />
        </mesh>
      </group>
    </group>
  )
}

function Body({
  u,
  accent,
}: {
  u: ReturnType<typeof toUnits>
  accent: string
}) {
  const geo = useBodyGeometry(u.length, u.height, u.width)
  return (
    <mesh geometry={geo} castShadow receiveShadow position={[0, 0, 0]}>
      <meshStandardMaterial
        color={accent}
        metalness={0.55}
        roughness={0.28}
        envMapIntensity={0.8}
      />
    </mesh>
  )
}

function Glass({ u }: { u: ReturnType<typeof toUnits> }) {
  // A simple darkened greenhouse box to read as glass.
  return (
    <mesh position={[u.length * 0.02, u.height * 0.72, 0]}>
      <boxGeometry args={[u.length * 0.34, u.height * 0.3, u.width * 0.78]} />
      <meshStandardMaterial color="#0a1420" metalness={0.9} roughness={0.08} transparent opacity={0.72} />
    </mesh>
  )
}

function Wing({ u, angleDeg, accent }: { u: ReturnType<typeof toUnits>; angleDeg: number; accent: string }) {
  const rad = (Math.min(Math.max(angleDeg, 0), 22) * Math.PI) / 180
  const xTail = u.length * -0.36 // over the rear deck
  const deckY = u.height * 0.4 // decklid height (struts start inside the body)
  const postH = u.height * 0.24 // strut height
  const wingY = deckY + postH
  const span = u.width * 0.82
  const chord = u.length * 0.13
  const dark = '#14171c'
  return (
    <group>
      {/* two struts up from the decklid */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[xTail, deckY + postH / 2, s * span * 0.3]}>
          <boxGeometry args={[chord * 0.22, postH, 0.035]} />
          <meshStandardMaterial color={dark} metalness={0.6} roughness={0.45} />
        </mesh>
      ))}
      {/* the wing element + end plates, tilted together by the angle */}
      <group position={[xTail, wingY, 0]} rotation={[0, 0, rad]}>
        <mesh castShadow>
          <boxGeometry args={[chord, 0.03, span]} />
          <meshStandardMaterial color={accent} metalness={0.5} roughness={0.35} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0, 0, (s * span) / 2]}>
            <boxGeometry args={[chord * 1.15, u.height * 0.14, 0.02]} />
            <meshStandardMaterial color={dark} metalness={0.6} roughness={0.45} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** A real glTF car model, centered, dropped on the floor, and uniform-scaled
 *  so its longest horizontal axis matches the car's real length. The body
 *  panels are repainted in the car's accent so every car feels bespoke. */
function RealCar({ url, lengthUnits, accent, dragging }: { url: string; lengthUnits: number; accent: string; dragging: MutableRefObject<boolean> }) {
  // The model is DRACO-compressed; point the decoder at our locally bundled
  // copy (public/draco/) so it loads offline instead of from a Google CDN.
  const { scene } = useGLTF(url, `${import.meta.env.BASE_URL}draco/`)
  const group = useRef<THREE.Group>(null)
  const fitted = useMemo(() => {
    const obj = scene.clone(true)
    const paint = new THREE.Color(accent)
    // Drop any decorative base/stand/cloth some sample models ship with.
    const drop: THREE.Object3D[] = []
    obj.traverse((o) => {
      if (/fabric|cloth|stand|base|ground|floor|plane/i.test(o.name)) {
        drop.push(o)
        return
      }
      const mesh = o as THREE.Mesh
      if (mesh.isMesh) {
        mesh.castShadow = true
        mesh.receiveShadow = true
        // Repaint the body shell in the car's accent (clone the material so the
        // cached glTF isn't mutated). IMPORTANT: preserve single-vs-array
        // material shape — wrapping a single material in a length-1 array makes
        // three.js render nothing unless the geometry has matching groups.
        const recolor = (m: THREE.Material) => {
          const std = m as THREE.MeshStandardMaterial
          const name = `${std?.name ?? ''} ${o.name}`.toLowerCase()
          if (/body|paint|_0098|yellow_trim/.test(name) && !/glass|light|carbon|chrome|interior|tire|rim|brake/.test(name)) {
            const c = std.clone()
            c.color = paint.clone()
            c.metalness = 0.6
            c.roughness = 0.32
            c.envMapIntensity = 1.5
            return c
          }
          return m
        }
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(recolor) : recolor(mesh.material)
      }
    })
    drop.forEach((o) => o.parent?.remove(o))
    const box = new THREE.Box3().setFromObject(obj)
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    box.getSize(size)
    box.getCenter(center)
    // Center on X/Z, sit the wheels on the floor (y = 0).
    obj.position.set(-center.x, -box.min.y, -center.z)
    const horiz = Math.max(size.x, size.z) || 1
    return { obj, scale: lengthUnits / horiz }
  }, [scene, lengthUnits, accent])

  useFrame((_, delta) => {
    if (group.current && !dragging.current) group.current.rotation.y += delta * 0.2
  })

  return (
    <group ref={group}>
      {/* Present a front three-quarter by default; drag/auto-rotate take over. */}
      <group scale={fitted.scale} rotation={[0, Math.PI * 0.8, 0]}>
        <primitive object={fitted.obj} />
      </group>
    </group>
  )
}

/** Falling rain streaks for wet mode. A points cloud that recycles drops. */
function Rain({ area, top }: { area: number; top: number }) {
  const ref = useRef<THREE.Points>(null)
  const count = 420
  const geo = useMemo(() => {
    const pos = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * area
      pos[i * 3 + 1] = Math.random() * top
      pos[i * 3 + 2] = (Math.random() - 0.5) * area
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return g
  }, [area, top])
  const speed = useMemo(() => Float32Array.from({ length: count }, () => 6 + Math.random() * 6), [])
  useFrame((_, delta) => {
    const p = geo.attributes.position as THREE.BufferAttribute
    const arr = p.array as Float32Array
    for (let i = 0; i < count; i++) {
      arr[i * 3 + 1] -= speed[i] * delta
      if (arr[i * 3 + 1] < 0) {
        arr[i * 3 + 1] = top
        arr[i * 3] = (Math.random() - 0.5) * area
        arr[i * 3 + 2] = (Math.random() - 0.5) * area
      }
    }
    p.needsUpdate = true
  })
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial color="#aed4ff" size={area * 0.004} transparent opacity={0.55} sizeAttenuation depthWrite={false} />
    </points>
  )
}

function CarRig({ props, dragging }: { props: Car3DProps; dragging: MutableRefObject<boolean> }) {
  const u = toUnits(props.dims)
  const group = useRef<THREE.Group>(null)
  const accent = props.accent ?? '#ff5a1f'
  const t = props.telemetry ?? {}
  const wheelR = u.height * 0.34
  const halfWb = u.wheelbase / 2
  const frontHalfTrack = u.frontTrack / 2
  const rearHalfTrack = u.rearTrack / 2
  const rake = t.softened ? u.height * 0.03 : 0 // softened wet setup sits with a touch more rake

  // Gentle idle auto-rotate until the user grabs it (OrbitControls handles drag).
  useFrame((_, delta) => {
    if (group.current && !dragging.current) group.current.rotation.y += delta * 0.18
  })

  return (
    <group ref={group}>
      <group position={[0, wheelR + 0.02, 0]}>
        <Body u={u} accent={accent} />
        <Glass u={u} />
        {t.hasWing && <Wing u={u} angleDeg={t.wingAngle ?? 6} accent={accent} />}

        {/* wheels at the real wheelbase & track */}
        <Wheel position={[halfWb, 0, frontHalfTrack]} radius={wheelR} camberDeg={t.frontCamber} side={1} />
        <Wheel position={[halfWb, 0, -frontHalfTrack]} radius={wheelR} camberDeg={t.frontCamber} side={-1} />
        <Wheel position={[-halfWb, rake, rearHalfTrack]} radius={wheelR} camberDeg={t.rearCamber} side={1} />
        <Wheel position={[-halfWb, rake, -rearHalfTrack]} radius={wheelR} camberDeg={t.rearCamber} side={-1} />
      </group>
    </group>
  )
}

export default function Scene(props: Car3DProps) {
  const u = toUnits(props.dims)
  const dragging = useRef(false)
  const wet = props.wet ?? (props.condition ? props.condition !== 'dry' : false)
  const floor = wet ? '#0c1826' : '#0b0d10'
  const gridColor = wet ? '#2b6da3' : '#2a2f38'
  const keyColor = wet ? '#9fd0ff' : '#ffd9c7'
  const accentHex = props.accent ?? '#ff5a1f'

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [u.length * 1.3, u.height * 2.2, u.length * 1.5], fov: 38 }}
      style={{ touchAction: 'none' }}
      gl={{ antialias: true, alpha: true }}
    >
      <color attach="background" args={[floor]} />
      <fog attach="fog" args={[floor, u.length * 2.2, u.length * 5]} />

      <ambientLight intensity={wet ? 0.35 : 0.45} />
      <directionalLight
        position={[u.length, u.length * 1.6, u.length * 0.8]}
        intensity={wet ? 1.6 : 2.0}
        color={keyColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-u.length, u.length * 0.8, -u.length]} intensity={0.6} color={wet ? '#3ba3ff' : '#ffffff'} />
      <spotLight position={[0, u.height * 4, u.length * 0.2]} angle={0.5} penumbra={1} intensity={wet ? 1.0 : 0.7} color={accentHex} distance={u.length * 8} />

      {/* Procedural studio environment → real reflections on the car paint (offline, baked once). */}
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#05070a']} />
        <Lightformer form="rect" intensity={wet ? 2 : 3} position={[0, u.length, u.length]} scale={[u.length * 2, u.length, 1]} color={keyColor} />
        <Lightformer form="rect" intensity={1.2} position={[u.length, u.length * 0.6, -u.length]} scale={[u.length, u.length, 1]} color="#ffffff" />
        <Lightformer form="ring" intensity={1.4} position={[-u.length, u.length * 0.5, u.length * 0.5]} scale={u.length} color={accentHex} />
      </Environment>

      <Suspense fallback={null}>
        {props.modelUrl ? <RealCar url={props.modelUrl} lengthUnits={u.length} accent={accentHex} dragging={dragging} /> : <CarRig props={props} dragging={dragging} />}
      </Suspense>

      <OrbitControls
        enablePan={false}
        minDistance={u.length * 1.1}
        maxDistance={u.length * 3.2}
        minPolarAngle={0.2}
        maxPolarAngle={Math.PI / 2 - 0.05}
        onStart={() => (dragging.current = true)}
        enableDamping
        dampingFactor={0.08}
      />

      {/* Reflective showroom floor. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[u.length * 12, u.length * 12]} />
        <MeshReflectorMaterial
          resolution={512}
          mirror={wet ? 0.75 : 0.35}
          mixStrength={wet ? 4 : 1.6}
          blur={wet ? [200, 80] : [400, 120]}
          roughness={wet ? 0.25 : 0.9}
          depthScale={1}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.2}
          color={floor}
          metalness={wet ? 0.6 : 0.3}
        />
      </mesh>
      <Grid
        position={[0, 0.002, 0]}
        args={[u.length * 8, u.length * 8]}
        cellSize={u.length * 0.25}
        cellColor={gridColor}
        sectionSize={u.length}
        sectionColor={wet ? '#3ba3ff' : '#3a414c'}
        fadeDistance={u.length * 5.5}
        fadeStrength={1.6}
        infiniteGrid
      />

      <ContactShadows position={[0, 0.003, 0]} scale={u.length * 2.4} blur={wet ? 1.4 : 2.4} opacity={wet ? 0.7 : 0.45} far={u.height * 2} />

      {wet && <Sparkles count={50} scale={[u.length * 3, u.height * 4, u.length * 3]} size={2} speed={0.4} color="#9fd0ff" opacity={0.5} />}
      {wet && <Rain area={u.length * 3.4} top={u.height * 5} />}

      <EffectComposer enableNormalPass={false}>
        <Bloom mipmapBlur intensity={wet ? 0.9 : 0.6} luminanceThreshold={0.7} luminanceSmoothing={0.3} />
        <Vignette eskil={false} offset={0.28} darkness={0.72} />
      </EffectComposer>
    </Canvas>
  )
}
