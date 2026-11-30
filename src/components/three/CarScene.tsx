"use client";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import SilverCar, { type CarProps } from "./SilverCar";
import { leanX, leanY } from "@/components/motion/shared";

interface Props extends CarProps {
  label: string;
  onReady: () => void;
  onFail: () => void;
}

const SPECTRUM = ["#ff6b87", "#ffb454", "#f6ef7a", "#62e3a4", "#5cc8ff", "#b391ff"];
const HOME = new THREE.Vector3(-3.0, 1.55, 8.4);
const LOOK = new THREE.Vector3(-0.3, 1.04, 0);

/*
 * The light the car stands in. No picture file: a box of soft strips, as in a
 * studio, coloured for the night (a cool sky above, a low warm glow, and a few
 * thin strips of the spectrum for the paint to catch) or for the morning.
 */
function Studio({ scheme, rainbow }: { scheme: "night" | "daybreak"; rainbow: boolean }) {
  const day = scheme === "daybreak";
  return (
    <>
      <Environment resolution={256} frames={1} background={false} key={`${scheme}-${rainbow}`}>
        {/* A wide soft sky above, and a second soft light on our side, so the silver reads as silver. */}
        <Lightformer form="rect" intensity={day ? 3.4 : 2.3} color={day ? "#f6eef8" : "#dfe6ff"} position={[0, 7, 1]} rotation={[-Math.PI / 2, 0, 0]} scale={[16, 7, 1]} />
        <Lightformer form="rect" intensity={day ? 2.2 : 1.25} color={day ? "#fff3e2" : "#cdd6ff"} position={[-2, 2.3, 11]} rotation={[0, Math.PI, 0]} scale={[20, 5.6, 1]} />
        <Lightformer form="rect" intensity={day ? 2.4 : 1.0} color={day ? "#f8e3b4" : "#8f9cff"} position={[-10, 2.4, 2]} rotation={[0, Math.PI / 2, 0]} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={day ? 2.6 : 0.9} color={day ? "#f3c9c4" : "#7a6be0"} position={[10, 2.2, -2]} rotation={[0, -Math.PI / 2, 0]} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={day ? 1.2 : 0.5} color={day ? "#ffffff" : "#b9c4ff"} position={[0, 2.5, -10]} scale={[16, 3, 1]} />
        {/* Thin strips of the spectrum, high and to the side: what the panels throw back as colour. */}
        {SPECTRUM.map((c, i) => (
          <Lightformer
            key={c}
            form="rect"
            intensity={rainbow ? 3.4 : day ? 0.8 : 1.5}
            color={c}
            position={[-5 + i * 2, 5.2, 6.5]}
            rotation={[-1.0, 0, 0]}
            scale={[1.6, 0.14, 1]}
          />
        ))}
        {/* A few points of starlight. */}
        {!day
          ? [
              [-3, 6, -4],
              [2, 6.5, -5],
              [5, 5.5, -3],
              [-6, 4.6, 3],
              [4, 5, 6],
            ].map((p) => <Lightformer key={p.join()} form="circle" intensity={8} color="#ffffff" position={p as [number, number, number]} scale={0.2} />)
          : null}
      </Environment>
      <hemisphereLight args={[day ? "#f6e9f2" : "#aab3ee", day ? "#8e86b8" : "#0a0918", day ? 0.9 : 0.5]} />
      <directionalLight position={day ? [-6, 3.2, 4] : [-4, 7, 6]} intensity={day ? 1.5 : 0.9} color={day ? "#ffe2bd" : "#dfe6ff"} />
    </>
  );
}

/* The camera leans a little with the pointer, on a spring, unless the visitor is walking round the car. */
function Rig({ free, reduced }: { free: boolean; reduced: boolean }) {
  const { camera } = useThree();
  const at = useRef(HOME.clone());
  useFrame(() => {
    if (free) return;
    const want = HOME.clone();
    if (!reduced) {
      want.x += leanX.get() * 1.5;
      want.y -= leanY.get() * 0.6;
    }
    at.current.lerp(want, 0.06);
    camera.position.copy(at.current);
    camera.lookAt(LOOK);
  });
  return null;
}

function Ready({ onReady }: { onReady: () => void }) {
  const { invalidate } = useThree();
  const told = useRef(false);
  useFrame(() => {
    if (told.current) return;
    told.current = true;
    /* Its first frame is on the screen: the drawing can step back now. */
    requestAnimationFrame(() => onReady());
  });
  useEffect(() => invalidate(), [invalidate]);
  return null;
}

/* The ground it stands on, fading out at the edges so it meets the page without a seam. */
function Ground({ day }: { day: boolean }) {
  const fade = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const r = g.createRadialGradient(128, 128, 20, 128, 128, 128);
    r.addColorStop(0, "#fff");
    r.addColorStop(0.55, "#bbb");
    r.addColorStop(1, "#000");
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }, []);
  useEffect(() => () => fade.dispose(), [fade]);
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} scale={[1.5, 1, 1]}>
        <circleGeometry args={[9, 48]} />
        <meshStandardMaterial color={day ? "#9a94c2" : "#15142a"} roughness={0.5} metalness={0.3} alphaMap={fade} transparent depthWrite={false} envMapIntensity={0.5} />
      </mesh>
      <ContactShadows position={[0, 0.006, 0]} opacity={day ? 0.42 : 0.7} scale={14} blur={2.2} far={3} resolution={512} frames={1} />
    </>
  );
}

export default function CarScene({ label, onReady, onFail, ...car }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(true);
  const [lite, setLite] = useState(false);
  const free = car.lights === "full";

  /* It only draws while it is on the screen. */
  useEffect(() => {
    if (!wrap.current) return;
    const watch = new IntersectionObserver((entries) => setSeen(entries.some((e) => e.isIntersecting)));
    watch.observe(wrap.current);
    return () => watch.disconnect();
  }, []);

  return (
    <div ref={wrap} className="car-canvas">
      <Canvas
        frameloop={seen && !car.reduced ? "always" : "demand"}
        dpr={lite ? 1 : [1, 1.5]}
        shadows={false}
        camera={{ fov: 27, position: HOME.toArray(), near: 0.5, far: 60 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        style={{ touchAction: "pan-y" }}
        onCreated={({ gl, camera }) => {
          camera.lookAt(LOOK);
          gl.domElement.setAttribute("role", "img");
          gl.domElement.setAttribute("aria-label", label);
          gl.domElement.addEventListener(
            "webglcontextlost",
            (e) => {
              e.preventDefault();
              onFail();
            },
            { once: true },
          );
        }}
        onError={() => onFail()}
      >
        <Suspense fallback={null}>
          <Studio scheme={car.scheme} rainbow={car.rainbow} />
          {/* Turned round to face left, kerb side towards us. */}
          <group rotation={[0, Math.PI, 0]}>
            <SilverCar {...car} />
          </group>
          <Ground day={car.scheme === "daybreak"} />
          <Ready onReady={onReady} />
          <Slow onSlow={() => setLite(true)} done={lite} />
        </Suspense>
        <Rig free={free} reduced={car.reduced} />
        {free ? (
          <OrbitControls
            makeDefault
            target={LOOK.toArray()}
            enablePan={false}
            minDistance={7}
            maxDistance={13}
            minPolarAngle={0.9}
            maxPolarAngle={1.5}
            enableDamping
            dampingFactor={0.08}
            rotateSpeed={0.55}
            zoomSpeed={0.5}
            touches={{ ONE: -1 as unknown as THREE.TOUCH, TWO: THREE.TOUCH.DOLLY_ROTATE }}
          />
        ) : null}
      </Canvas>
    </div>
  );
}

/* A weak graphics chip shows itself in the first frames: several slow ones in a row and the scene draws at a lower sharpness. */
function Slow({ onSlow, done }: { onSlow: () => void; done: boolean }) {
  const slow = useRef(0);
  const frames = useRef(0);
  useFrame((_, delta) => {
    if (done) return;
    frames.current += 1;
    if (frames.current < 12) return;
    slow.current = delta > 0.06 ? slow.current + 1 : 0;
    if (slow.current >= 6) onSlow();
  });
  return null;
}
