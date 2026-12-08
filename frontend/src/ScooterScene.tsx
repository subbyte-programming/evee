import { Component, type ErrorInfo, type ReactNode, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { ContactShadows, Float } from '@react-three/drei'
import type { Group } from 'three'

function Wheel({ position, rim = '#a6c5a5', hub = '#e3eee0' }: { position: [number, number, number]; rim?: string; hub?: string }) {
  return (
    <group position={position}>
      <mesh>
        <torusGeometry args={[0.38, 0.075, 16, 48]} />
        <meshStandardMaterial color={rim} roughness={0.55} metalness={0.18} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.19, 0.19, 0.14, 32]} />
        <meshStandardMaterial color={hub} roughness={0.36} metalness={0.42} />
      </mesh>
      <mesh position={[0, 0.079, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.075, 0.075, 0.012, 24]} />
        <meshStandardMaterial color="#78e000" emissive="#78e000" emissiveIntensity={0.35} />
      </mesh>
    </group>
  )
}

/* ============================================================
   SCOOTER 3D MODEL
   ============================================================ */
function ConceptScooter() {
  const scooter = useRef<Group>(null)
  useFrame(({ pointer, clock }) => {
    if (!scooter.current) return
    const scroll = typeof window === 'undefined' ? 0 : window.scrollY / Math.max(window.innerHeight, 1)
    scooter.current.rotation.y += (pointer.x * 0.12 + Math.sin(scroll * Math.PI) * 0.14 - scooter.current.rotation.y) * 0.025
    scooter.current.rotation.x += (pointer.y * 0.025 - scooter.current.rotation.x) * 0.025
    scooter.current.position.y = Math.sin(clock.elapsedTime * 0.55) * 0.025
  })

  return (
    <Float speed={0.6} rotationIntensity={0.025} floatIntensity={0.12}>
      <group ref={scooter} rotation={[0, -0.22, 0]} position={[0, -0.42, 0]}>
        <Wheel position={[-0.95, 0.42, 0]} />
        <Wheel position={[0.98, 0.42, 0]} />
        <mesh position={[-0.05, 0.93, 0]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.11, 1.13, 6, 16]} />
          <meshStandardMaterial color="#86b781" metalness={0.22} roughness={0.42} />
        </mesh>
        <mesh position={[0.72, 1.28, 0]} rotation={[0, 0, -0.21]}>
          <cylinderGeometry args={[0.055, 0.085, 1.42, 16]} />
          <meshStandardMaterial color="#dce8d9" metalness={0.46} roughness={0.28} />
        </mesh>
        <mesh position={[0.88, 2.0, 0]}>
          <boxGeometry args={[0.68, 0.075, 0.12]} />
          <meshStandardMaterial color="#d8e8d3" metalness={0.2} roughness={0.4} />
        </mesh>
        <mesh position={[-0.18, 0.97, 0.17]}>
          <boxGeometry args={[0.48, 0.17, 0.1]} />
          <meshStandardMaterial color="#76c84c" metalness={0.18} roughness={0.34} />
        </mesh>
        <mesh position={[0.02, 1.02, 0.226]}>
          <boxGeometry args={[0.16, 0.018, 0.012]} />
          <meshBasicMaterial color="#78e000" />
        </mesh>
        <mesh castShadow position={[0.85, 1.72, 0.085]}>
          <sphereGeometry args={[0.105, 20, 20]} />
          <meshStandardMaterial color="#d8ffac" emissive="#78e000" emissiveIntensity={2.2} />
        </mesh>
        <mesh position={[-0.78, 0.82, 0]}>
          <boxGeometry args={[0.08, 0.55, 0.07]} />
          <meshStandardMaterial color="#c9ddc7" metalness={0.42} roughness={0.32} />
        </mesh>
        <mesh position={[-0.44, 1.08, 0]}>
          <boxGeometry args={[0.16, 0.045, 0.12]} />
          <meshStandardMaterial color="#dcebd8" roughness={0.5} />
        </mesh>
      </group>
    </Float>
  )
}

/* ============================================================
   BIKE (PETROL) 3D MODEL — New addition
   ============================================================ */
function ConceptBike() {
  const bike = useRef<Group>(null)
  useFrame(({ pointer, clock }) => {
    if (!bike.current) return
    const scroll = typeof window === 'undefined' ? 0 : window.scrollY / Math.max(window.innerHeight, 1)
    bike.current.rotation.y += (pointer.x * 0.12 + Math.sin(scroll * Math.PI) * 0.14 - bike.current.rotation.y) * 0.025
    bike.current.rotation.x += (pointer.y * 0.025 - bike.current.rotation.x) * 0.025
    bike.current.position.y = Math.sin(clock.elapsedTime * 0.55) * 0.025
  })

  return (
    <Float speed={0.6} rotationIntensity={0.025} floatIntensity={0.12}>
      <group ref={bike} rotation={[0, -0.22, 0]} position={[0, -0.42, 0]}>
        {/* Wheels */}
        <Wheel position={[-0.95, 0.42, 0]} rim="#9db89b" hub="#d5e4d2" />
        <Wheel position={[0.98, 0.42, 0]} rim="#9db89b" hub="#d5e4d2" />
        {/* Frame */}
        <mesh position={[0, 0.92, 0]} rotation={[0, 0, 0]}>
          <boxGeometry args={[1.65, 0.14, 0.11]} />
          <meshStandardMaterial color="#5a8b52" metalness={0.35} roughness={0.4} />
        </mesh>
        {/* Tank */}
        <mesh position={[0.12, 1.24, 0]}>
          <boxGeometry args={[0.85, 0.34, 0.42]} />
          <meshStandardMaterial color="#78c84c" metalness={0.45} roughness={0.28} />
        </mesh>
        <mesh position={[0.12, 1.24, 0.23]}>
          <boxGeometry args={[0.85, 0.12, 0.02]} />
          <meshStandardMaterial color="#a7e87a" metalness={0.5} roughness={0.3} emissive="#78e000" emissiveIntensity={0.3} />
        </mesh>
        {/* Seat */}
        <mesh position={[-0.42, 1.32, 0]}>
          <boxGeometry args={[0.62, 0.11, 0.28]} />
          <meshStandardMaterial color="#3a5a3a" roughness={0.7} />
        </mesh>
        {/* Engine block */}
        <mesh position={[0.02, 0.78, 0]}>
          <boxGeometry args={[0.55, 0.36, 0.42]} />
          <meshStandardMaterial color="#7d9180" metalness={0.7} roughness={0.28} />
        </mesh>
        {/* Exhaust pipe */}
        <mesh position={[0.72, 0.55, 0.18]} rotation={[0, 0, -0.12]}>
          <cylinderGeometry args={[0.06, 0.08, 1.15, 16]} />
          <meshStandardMaterial color="#9aa89b" metalness={0.75} roughness={0.28} />
        </mesh>
        {/* Handlebar */}
        <mesh position={[0.74, 1.68, 0]} rotation={[0, 0, -0.18]}>
          <cylinderGeometry args={[0.055, 0.075, 0.82, 16]} />
          <meshStandardMaterial color="#dce8d9" metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[0.88, 2.05, 0]}>
          <boxGeometry args={[0.68, 0.07, 0.1]} />
          <meshStandardMaterial color="#d8e8d3" metalness={0.25} roughness={0.4} />
        </mesh>
        {/* Headlight */}
        <mesh castShadow position={[0.9, 1.78, 0.08]}>
          <sphereGeometry args={[0.11, 20, 20]} />
          <meshStandardMaterial color="#fff4c4" emissive="#ffd96b" emissiveIntensity={2.4} />
        </mesh>
        {/* Fuel tank cap glow */}
        <mesh position={[0.42, 1.42, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 0.03, 16]} />
          <meshStandardMaterial color="#a7e87a" emissive="#78e000" emissiveIntensity={1.2} />
        </mesh>
        {/* Kickstand hint */}
        <mesh position={[-0.42, 0.32, 0.12]} rotation={[0, 0, 0.38]}>
          <cylinderGeometry args={[0.03, 0.03, 0.55, 8]} />
          <meshStandardMaterial color="#6d7f6c" metalness={0.6} roughness={0.35} />
        </mesh>
      </group>
    </Float>
  )
}

function EnergyField() {
  const field = useRef<Group>(null)
  useFrame((_, delta) => {
    if (field.current) field.current.rotation.y += delta * 0.012
  })
  const points = Array.from({ length: 64 }, (_, index) => {
    const angle = index * 2.399
    const radius = 1.35 + (index % 7) * 0.19
    return [Math.cos(angle) * radius, ((index * 17) % 29) / 10 - 1.2, Math.sin(angle) * radius] as [number, number, number]
  })
  return (
    <group ref={field}>
      {points.map((position, index) => (
        <mesh key={index} position={position}>
          <sphereGeometry args={[index % 5 === 0 ? 0.018 : 0.009, 6, 6]} />
          <meshBasicMaterial color={index % 4 === 0 ? '#b5ff69' : '#42cb25'} transparent opacity={0.56} />
        </mesh>
      ))}
    </group>
  )
}

class SceneErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unable to render the interactive vehicle scene.', error, info)
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/* ============================================================
   MAIN EXPORT — accepts vehicle type
   ============================================================ */
export default function ScooterScene({
  fallback,
  vehicle = 'scooter',
}: {
  fallback: ReactNode
  vehicle?: 'scooter' | 'bike'
}) {
  return (
    <SceneErrorBoundary fallback={fallback}>
      <Canvas camera={{ position: [0, 1.6, 5.4], fov: 34 }} dpr={[1, 1.5]} gl={{ alpha: true, antialias: false }}>
        <ambientLight intensity={0.85} />
        <spotLight position={[2.8, 4.5, 3.5]} angle={0.46} penumbra={0.9} intensity={65} color="#c6ff9b" castShadow />
        <pointLight position={[-3, 1.5, -2]} intensity={13} color="#15c92b" />
        <pointLight position={[3, 0, -2]} intensity={8} color="#67e5c4" />
        <EnergyField />
        {vehicle === 'scooter' ? <ConceptScooter /> : <ConceptBike />}
        <ContactShadows position={[0, -0.02, 0]} opacity={0.45} scale={5} blur={2.7} far={3.5} />
      </Canvas>
    </SceneErrorBoundary>
  )
}