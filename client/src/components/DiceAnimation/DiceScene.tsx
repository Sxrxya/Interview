import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { MeshPhysicalMaterial, PMREMGenerator, type Mesh } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { SquadDraft } from '../../../../shared/contract.ts';
import { composeFaces, faceTextures } from './faces.ts';
import { hoverPose, throwPose, THROW_DURATION, type Pose, type Throw } from './motion.ts';

type Person = { id: string; name: string };

export interface DiceSceneProps {
  captains: Person[];
  assistants: Person[];
  /** Null while the server is still drawing. */
  draft: SquadDraft | null;
  onSettled: () => void;
}

const MIN_HOVER = 0.6;
const HOLD = 0.5;
/** Caps each step so a slow first frame cannot skip the tumble. */
const step = (delta: number) => Math.min(delta, 1 / 20);

const IVORY = { base: '#f7f3ef', letter: '#7d1128' };
const SLATE = { base: '#394b59', letter: '#f7f3ef' };

type Placement = Omit<Throw, 'face'>;
const CAPTAIN_DIE: Placement = { size: 1.5, rest: [0, -0.75], hover: [0, 2.6, 0], yaw: -0.16, from: 'front', delay: 0 };
const LEFT_DIE: Placement = { size: 1.08, rest: [-1.55, 1.2], hover: [-1.9, 2.1, 0.5], yaw: 0.22, from: 'left', delay: 0.13 };
const RIGHT_DIE: Placement = { size: 1.08, rest: [1.55, 1.2], hover: [1.9, 2.1, 0.5], yaw: -0.24, from: 'right', delay: 0.24 };

export default function DiceScene({ captains, assistants, draft, onSettled }: DiceSceneProps) {
  return (
    <Canvas flat shadows="percentage" dpr={[1, 2]} camera={{ position: [0, 9.6, 6.4], fov: 34 }} gl={{ alpha: true, antialias: true }}>
      <Studio />
      <Die plan={CAPTAIN_DIE} pool={captains} drawnId={draft?.captain.id} colors={IVORY} />
      <Die plan={LEFT_DIE} pool={assistants} drawnId={draft?.assistants[0].id} colors={SLATE} />
      <Die plan={RIGHT_DIE} pool={assistants} drawnId={draft?.assistants[1].id} colors={SLATE} />
      <Clock released={draft !== null} onSettled={onSettled} />
    </Canvas>
  );
}

/** Reports once when every die has landed and been readable for a moment. */
function Clock({ released, onSettled }: { released: boolean; onSettled: () => void }) {
  const state = useRef({ hover: 0, thrown: 0, done: false });
  useFrame((_, delta) => {
    const s = state.current;
    s.hover += step(delta);
    if (!released || s.hover < MIN_HOVER || s.done) return;
    s.thrown += step(delta);
    if (s.thrown > THROW_DURATION + RIGHT_DIE.delay + HOLD) {
      s.done = true;
      onSettled();
    }
  });
  return null;
}

function Die({ plan, pool, drawnId, colors }: { plan: Placement; pool: Person[]; drawnId?: string; colors: typeof IVORY }) {
  const mesh = useRef<Mesh>(null);
  const state = useRef<{ hover: number; thrown: number; start: Pose | null }>({ hover: 0, thrown: 0, start: null });

  const faces = useMemo(() => composeFaces(pool, drawnId), [pool, drawnId]);
  const labels = faces.map((f) => f.label).join('|');
  const target = Math.max(faces.findIndex((f) => f.id === drawnId), 0);

  const geometry = useMemo(() => new RoundedBoxGeometry(plan.size, plan.size, plan.size, 6, plan.size * 0.13), [plan.size]);
  const materials = useMemo(
    () =>
      labels.split('|').map(
        (label) =>
          new MeshPhysicalMaterial({
            ...faceTextures(label, colors.base, colors.letter),
            bumpScale: 1.4, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.18,
          }),
      ),
    [labels, colors],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(
    () => () =>
      materials.forEach((m) => {
        m.map?.dispose();
        m.bumpMap?.dispose();
        m.dispose();
      }),
    [materials],
  );

  useFrame((_, delta) => {
    if (!mesh.current) return;
    const s = state.current;
    s.hover += step(delta);
    let pose: Pose;
    if (drawnId === undefined || s.hover < MIN_HOVER + plan.delay) {
      pose = hoverPose({ ...plan, face: 0 }, s.hover);
    } else {
      s.start ??= hoverPose({ ...plan, face: 0 }, s.hover);
      s.thrown += step(delta);
      pose = throwPose({ ...plan, face: target }, s.start, s.thrown);
    }
    mesh.current.position.copy(pose.position);
    mesh.current.quaternion.copy(pose.quaternion);
  });

  return <mesh ref={mesh} geometry={geometry} material={materials} castShadow receiveShadow position={[0, -20, 0]} />;
}

function Studio() {
  const { gl, scene, camera, size } = useThree();

  // Reflections come from a small procedural room, so no image has to be downloaded.
  useEffect(() => {
    const generator = new PMREMGenerator(gl);
    const target = generator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.34;
    return () => {
      scene.environment = null;
      target.dispose();
      generator.dispose();
    };
  }, [gl, scene]);

  // Step back on narrow screens so all three dice stay in frame.
  useEffect(() => {
    const distance = Math.max(1, 1.05 / (size.width / size.height));
    camera.position.set(0, 9.6, 6.4).multiplyScalar(distance);
    camera.lookAt(0, 0, 0.25);
    camera.updateProjectionMatrix();
  }, [camera, size]);

  return (
    <>
      <ambientLight intensity={0.3} />
      <spotLight
        position={[-4.5, 10, 3]} angle={0.5} penumbra={0.8} intensity={92} color="#fff6ec"
        castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-radius={6}
      />
      <pointLight position={[5, 4, -4]} intensity={4} color="#ffd9d0" />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <shadowMaterial opacity={0.5} />
      </mesh>
    </>
  );
}
