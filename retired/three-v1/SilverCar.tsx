"use client";
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { breathAt } from "@/engines/breath";
import { loft, sidePanel, starShape, sweep, topPanel, type Section } from "./loft";

/*
 * The silver car, built in code: an original long-bonneted, closed-roof car
 * in the coachbuilt tradition. Nothing on it is a maker's: no name, no badge,
 * no mascot, and a nose of its own shape. A small eight-point star stands on
 * the bonnet.
 *
 * It is modelled facing +x. The scene turns it round so that it faces left on
 * the screen, kerb side towards us, as a car that has stopped for someone on a
 * New Zealand roadside does. The rear door on that side is hinged at the back
 * and stands open.
 */

/* The lower body, tail to nose. */
const HULL: Section[] = [
  { x: -2.84, bottom: 0.66, top: 0.9, half: 0.4, square: 2.6 },
  { x: -2.62, bottom: 0.5, top: 1.0, half: 0.66, square: 3.2 },
  { x: -2.15, bottom: 0.44, top: 1.06, half: 0.8, square: 4 },
  { x: -1.2, bottom: 0.42, top: 1.07, half: 0.84, square: 4.6 },
  { x: 0.3, bottom: 0.42, top: 1.07, half: 0.84, square: 4.6 },
  { x: 0.78, bottom: 0.42, top: 1.06, half: 0.78, square: 4 },
  { x: 1.2, bottom: 0.46, top: 1.05, half: 0.6, square: 3 },
  { x: 2.4, bottom: 0.5, top: 1.01, half: 0.48, square: 2.8 },
  { x: 2.64, bottom: 0.52, top: 1.0, half: 0.45, square: 2.8 },
];

/* The cabin above the belt: rear glass, roof, windscreen. */
const CABIN: Section[] = [
  { x: -2.3, bottom: 0.98, top: 1.1, half: 0.54, square: 3 },
  { x: -1.98, bottom: 0.98, top: 1.4, half: 0.69, square: 3.2 },
  { x: -1.5, bottom: 0.98, top: 1.585, half: 0.735, square: 3.6 },
  { x: -0.6, bottom: 0.98, top: 1.625, half: 0.745, square: 3.8 },
  { x: 0.1, bottom: 0.98, top: 1.6, half: 0.735, square: 3.6 },
  { x: 0.46, bottom: 0.98, top: 1.5, half: 0.71, square: 3.2 },
  { x: 0.82, bottom: 0.98, top: 1.09, half: 0.68, square: 3 },
];

const TRACK = 0.84;
const AXLES = [-1.75, 1.75];
const SPECTRUM = ["#ff6b87", "#ffb454", "#f6ef7a", "#62e3a4", "#5cc8ff", "#b391ff"];

export interface CarProps {
  lights: "down" | "dipped" | "full";
  scheme: "night" | "daybreak";
  rainbow: boolean;
  reduced: boolean;
  /** Goes up by one each time the lamps should wink. */
  wink: number;
  onWink: () => void;
}

/* The warm inside of the cabin, as seen through the open door: painted once onto a small canvas. */
function cabinTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  const glow = g.createRadialGradient(140, 96, 6, 128, 128, 190);
  glow.addColorStop(0, "#fff4d8");
  glow.addColorStop(0.35, "#f6c27e");
  glow.addColorStop(0.75, "#b8672f");
  glow.addColorStop(1, "#5a2c18");
  g.fillStyle = glow;
  g.fillRect(0, 0, 256, 256);
  /* The back of the rear seat, and the cushion. */
  g.fillStyle = "rgba(52,26,16,0.72)";
  g.beginPath();
  g.moveTo(0, 256);
  g.lineTo(0, 96);
  g.quadraticCurveTo(44, 84, 58, 132);
  g.lineTo(66, 256);
  g.fill();
  g.fillStyle = "rgba(70,36,22,0.6)";
  g.beginPath();
  g.moveTo(60, 256);
  g.quadraticCurveTo(70, 196, 128, 192);
  g.lineTo(256, 192);
  g.lineTo(256, 256);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* The light from the door, lying on the road: warm in the middle, edged with the spectrum, fading as it goes. */
function spillTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const g = c.getContext("2d")!;
  const across = g.createLinearGradient(0, 0, 256, 0);
  across.addColorStop(0, "rgba(255,107,135,0)");
  across.addColorStop(0.08, SPECTRUM[0]);
  across.addColorStop(0.2, SPECTRUM[1]);
  across.addColorStop(0.34, "#f3b872");
  across.addColorStop(0.5, "#fff1d0");
  across.addColorStop(0.66, "#f3b872");
  across.addColorStop(0.8, SPECTRUM[4]);
  across.addColorStop(0.92, SPECTRUM[5]);
  across.addColorStop(1, "rgba(179,145,255,0)");
  g.fillStyle = across;
  g.fillRect(0, 0, 256, 512);
  g.globalCompositeOperation = "destination-in";
  const along = g.createLinearGradient(0, 0, 0, 512);
  along.addColorStop(0, "rgba(0,0,0,0.95)");
  along.addColorStop(0.35, "rgba(0,0,0,0.5)");
  along.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = along;
  g.fillRect(0, 0, 256, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* A lamp's beam in the night air. */
function beamTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 128;
  const g = c.getContext("2d")!;
  const fade = g.createLinearGradient(0, 0, 0, 128);
  fade.addColorStop(0, "rgba(255,244,214,0)");
  fade.addColorStop(1, "rgba(255,244,214,0.55)");
  g.fillStyle = fade;
  g.fillRect(0, 0, 8, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeGeometry() {
  const noseArch = new THREE.Shape();
  noseArch.moveTo(-0.42, 0.5);
  noseArch.lineTo(-0.42, 0.9);
  noseArch.quadraticCurveTo(-0.42, 1.045, -0.24, 1.055);
  noseArch.lineTo(0.24, 1.055);
  noseArch.quadraticCurveTo(0.42, 1.045, 0.42, 0.9);
  noseArch.lineTo(0.42, 0.5);
  noseArch.closePath();
  const nose = new THREE.ExtrudeGeometry(noseArch, { depth: 0.11, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 4, curveSegments: 14 });
  nose.rotateY(Math.PI / 2);

  const star = new THREE.ExtrudeGeometry(starShape(0.075, 0.02), { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 });
  star.translate(0, 0, -0.006);

  /* A polished wheel disc, turned on a lathe. */
  const disc = new THREE.LatheGeometry(
    [
      [0.275, 0],
      [0.262, 0.012],
      [0.2, 0.03],
      [0.1, 0.045],
      [0.06, 0.07],
      [0, 0.075],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    40,
  );
  disc.rotateX(Math.PI / 2);

  const beam = new THREE.CylinderGeometry(0.1, 0.95, 4.6, 24, 1, true);
  beam.rotateZ(Math.PI / 2);
  beam.translate(2.3, 0, 0);

  return {
    hull: loft(HULL, 48, 8),
    cabin: loft(CABIN, 48, 8),
    nose,
    star,
    disc,
    beam,
    wingFront: (z: number) =>
      sweep(
        [
          [2.74, 0.47],
          [2.58, 0.74],
          [2.22, 0.91],
          [1.75, 0.95],
          [1.3, 0.87],
          [1.04, 0.66],
          [0.9, 0.45],
          [0.7, 0.4],
        ],
        0.05,
        0.2,
        z,
      ),
    wingRear: (z: number) =>
      sweep(
        [
          [-0.9, 0.4],
          [-1.05, 0.5],
          [-1.22, 0.74],
          [-1.5, 0.91],
          [-1.78, 0.95],
          [-2.15, 0.87],
          [-2.44, 0.68],
          [-2.6, 0.5],
        ],
        0.05,
        0.2,
        z,
      ),
    /* Glass, laid on the cabin's own surface. The near side is -1. */
    quarter: (side: 1 | -1) => sidePanel(CABIN, 1.12, 1.5, (t) => -1.92 + t * 0.26, () => -1.12, side),
    rearDoorGlass: (side: 1 | -1) => sidePanel(CABIN, 1.12, 1.52, () => -1.0, () => -0.1, side),
    frontDoorGlass: (side: 1 | -1) => sidePanel(CABIN, 1.12, 1.52, () => 0.0, (t) => 0.66 - t * 0.3, side),
    screen: topPanel(CABIN, 0.5, 0.8, 0.42, Math.PI - 0.42),
    rearGlass: topPanel(CABIN, -2.24, -2.0, 0.6, Math.PI - 0.6),
    /* The doorway: the lit inside, shown on the body where the open door was. */
    doorLow: sidePanel(HULL, 0.47, 1.06, () => -1.0, () => -0.1, -1, 0.003),
    doorHigh: sidePanel(CABIN, 1.06, 1.53, () => -1.0, () => -0.1, -1, 0.006),
  };
}

function makeMaterials() {
  const paint = new THREE.MeshPhysicalMaterial({
    color: "#cfd4de",
    metalness: 0.74,
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.2,
    iridescence: 0.35,
    iridescenceIOR: 1.4,
    iridescenceThicknessRange: [220, 520],
  });
  const chrome = new THREE.MeshStandardMaterial({ color: "#eef0f5", metalness: 1, roughness: 0.07, envMapIntensity: 1.5, side: THREE.DoubleSide });
  /* The wheel discs are polished, not mirrors: at night a mirror on a wheel only shows the dark road. */
  const disc = new THREE.MeshStandardMaterial({ color: "#e4e7ef", metalness: 0.55, roughness: 0.24, envMapIntensity: 1.4 });
  const dark = new THREE.MeshStandardMaterial({ color: "#0c0d16", roughness: 0.7, metalness: 0.2 });
  const tyre = new THREE.MeshStandardMaterial({ color: "#0a0a10", roughness: 0.92 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#0a0c1a",
    roughness: 0.04,
    metalness: 0.25,
    clearcoat: 1,
    envMapIntensity: 1.7,
    emissive: "#f3b872",
    emissiveIntensity: 0.16,
  });
  const lens = new THREE.MeshStandardMaterial({ color: "#fff6dc", emissive: "#fff0c8", emissiveIntensity: 1, roughness: 0.15 });
  const tail = new THREE.MeshStandardMaterial({ color: "#a01a22", emissive: "#ff2a36", emissiveIntensity: 0.7, roughness: 0.3 });
  const trim = new THREE.MeshStandardMaterial({ color: "#c08a55", roughness: 0.66, emissive: "#f3b872", emissiveIntensity: 0.35 });
  const starry = new THREE.MeshStandardMaterial({ color: "#fffaf0", metalness: 0.9, roughness: 0.12, emissive: "#fff3d6", emissiveIntensity: 0.5 });
  const cabin = new THREE.MeshBasicMaterial({ map: cabinTexture(), toneMapped: false });
  const spill = new THREE.MeshBasicMaterial({
    map: spillTexture(),
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const beam = new THREE.MeshBasicMaterial({
    map: beamTexture(),
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  return { paint, chrome, disc, dark, tyre, glass, lens, tail, trim, starry, cabin, spill, beam };
}

/*
 * The car's shapes and paints are made once and kept here, outside the component, because they are
 * changed from frame to frame (the paint's shimmer, the lamps, the cabin's breathing light) and a
 * component's own values are not to be changed after it has drawn.
 */
interface Kit {
  geo: ReturnType<typeof makeGeometry>;
  mat: ReturnType<typeof makeMaterials>;
  winkAt: number;
}
let kit: Kit | null = null;
function getKit(): Kit {
  kit ??= { geo: makeGeometry(), mat: makeMaterials(), winkAt: 0 };
  return kit;
}

/** Free what the graphics card holds. The shapes and paints themselves are kept, and are set up again if the car is shown again. */
function releaseKit() {
  if (!kit) return;
  Object.values(kit.mat).forEach((m) => {
    (m as THREE.MeshBasicMaterial).map?.dispose();
    m.dispose();
  });
  Object.values(kit.geo).forEach((g) => {
    if (g instanceof THREE.BufferGeometry) g.dispose();
  });
}

/** One frame: the paint's shimmer, the lamps, and the cabin's light on the breath. Returns how bright the cabin lamp should be. */
function tick(now: number, p: Pick<CarProps, "lights" | "scheme" | "rainbow" | "reduced">): number {
  const { mat, winkAt } = getKit();
  const day = p.scheme === "daybreak";
  const { lights, rainbow, reduced } = p;
  /* Daybreak: the same silver, lit by a morning. */
  mat.paint.color.set(day ? "#e3e3ee" : "#cfd4de");
  mat.paint.roughness = day ? 0.32 : 0.3;
  mat.glass.color.set(day ? "#2a2c48" : "#0a0c1a");
  mat.dark.color.set(day ? "#1a1a2a" : "#0c0d16");

  const breath = reduced ? 0.5 : breathAt(now).level;
  const shimmer = rainbow ? 1 : lights === "full" ? 0.6 : lights === "down" ? 0.12 : 0.35;
  mat.paint.iridescence += (shimmer - mat.paint.iridescence) * 0.08;
  const drift = reduced ? 0 : (breath - 0.5) * 90;
  mat.paint.iridescenceThicknessRange = [220 + drift, 520 + drift];

  /* The lamps follow the lights switch, and wink twice when the star is pressed. */
  let lamps = day ? 0.25 : lights === "down" ? 0 : lights === "full" ? 2.6 : 1.1;
  const since = now - winkAt;
  if (winkAt && since < 900) lamps = Math.floor(since / 150) % 2 === 0 ? 0.05 : 3;
  mat.lens.emissiveIntensity += (lamps - mat.lens.emissiveIntensity) * 0.3;
  const beams = (day ? 0 : lights === "full" ? 0.34 : lights === "down" ? 0 : 0.16) * (lamps > 0.06 ? 1 : 0);
  mat.beam.opacity += (beams - mat.beam.opacity) * 0.2;

  /* The cabin's light breathes. */
  const warm = 0.82 + breath * 0.18;
  mat.cabin.color.setScalar(day ? 0.86 * warm : warm);
  mat.glass.emissiveIntensity = (day ? 0.05 : 0.16) * warm;
  mat.trim.emissiveIntensity = 0.35 * warm;
  mat.spill.opacity = (day ? 0.18 : 0.42) * warm * (lights === "down" ? 0.75 : 1);
  return (day ? 1.6 : 4.2) * warm;
}

export default function SilverCar({ lights, scheme, rainbow, reduced, wink, onWink }: CarProps) {
  const { geo, mat } = getKit();

  useEffect(() => releaseKit, []);

  const lamp = useRef<THREE.PointLight>(null);
  const firstWink = useRef(true);
  useEffect(() => {
    if (firstWink.current) {
      firstWink.current = false;
      return;
    }
    getKit().winkAt = performance.now();
  }, [wink]);

  useFrame(() => {
    const bright = tick(performance.now(), { lights, scheme, rainbow, reduced });
    if (lamp.current) lamp.current.intensity = bright;
  });

  const sides: (1 | -1)[] = [1, -1];

  return (
    <group>
      {/* The body. */}
      <mesh geometry={geo.hull} material={mat.paint} castShadow />
      <mesh geometry={geo.cabin} material={mat.paint} castShadow />
      <mesh position={[-0.1, 0.42, 0]} material={mat.dark}>
        <boxGeometry args={[4.3, 0.08, 1.2]} />
      </mesh>

      {/* Glass. The near side's rear door glass is in the open door, so only the far side has one here. */}
      {sides.map((s) => (
        <group key={s}>
          <mesh geometry={geo.quarter(s)} material={mat.glass} />
          <mesh geometry={geo.frontDoorGlass(s)} material={mat.glass} />
        </group>
      ))}
      <mesh geometry={geo.rearDoorGlass(1)} material={mat.glass} />
      <mesh geometry={geo.screen} material={mat.glass} />
      <mesh geometry={geo.rearGlass} material={mat.glass} />

      {/* The doorway, lit from inside, and the door standing open on its rear hinge. */}
      <mesh geometry={geo.doorLow} material={mat.cabin} />
      <mesh geometry={geo.doorHigh} material={mat.cabin} />
      <pointLight ref={lamp} position={[-0.5, 0.95, -1.15]} color="#f3b872" intensity={4.2} distance={3.4} decay={2} />
      <group position={[-1.02, 0, -0.86]} rotation={[0, 1.16, 0]}>
        <mesh position={[0.47, 0.76, -0.014]} material={mat.paint} castShadow>
          <boxGeometry args={[0.94, 0.6, 0.026]} />
        </mesh>
        <mesh position={[0.47, 0.76, 0.014]} material={mat.trim}>
          <boxGeometry args={[0.92, 0.58, 0.026]} />
        </mesh>
        <mesh position={[0.47, 1.515, 0]} material={mat.chrome}>
          <boxGeometry args={[0.94, 0.03, 0.04]} />
        </mesh>
        <mesh position={[0.925, 1.29, 0]} material={mat.chrome}>
          <boxGeometry args={[0.03, 0.46, 0.04]} />
        </mesh>
        <mesh position={[0.015, 1.29, 0]} material={mat.chrome}>
          <boxGeometry args={[0.03, 0.46, 0.04]} />
        </mesh>
        <mesh position={[0.47, 1.28, 0]}>
          <planeGeometry args={[0.88, 0.44]} />
          <meshPhysicalMaterial color="#1a1c30" transparent opacity={0.32} roughness={0.05} metalness={0.3} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0.74, 0.9, 0.034]} material={mat.chrome}>
          <boxGeometry args={[0.16, 0.022, 0.02]} />
        </mesh>
      </group>
      {/* The front door's handle. */}
      <mesh position={[0.14, 0.96, -0.86]} material={mat.chrome}>
        <boxGeometry args={[0.16, 0.022, 0.03]} />
      </mesh>

      {/* The light from the door on the road, reaching out towards us and ahead. */}
      <mesh position={[1.25, 0.012, -2.55]} rotation={[-Math.PI / 2, 0, -0.95]} material={mat.spill}>
        <planeGeometry args={[1.5, 4.6]} />
      </mesh>

      {/* Wings swept over the wheels, joined by the running boards. */}
      {sides.map((s) => (
        <group key={s}>
          <mesh geometry={geo.wingFront(s * TRACK)} material={mat.paint} castShadow />
          <mesh geometry={geo.wingRear(s * TRACK)} material={mat.paint} castShadow />
          <mesh position={[-0.1, 0.4, s * TRACK]} material={mat.chrome}>
            <boxGeometry args={[1.66, 0.04, 0.36]} />
          </mesh>
        </group>
      ))}

      {/* The nose: an upright shell of its own shape, its vanes, and the star. */}
      <mesh geometry={geo.nose} position={[2.6, 0, 0]} material={mat.chrome} castShadow />
      <mesh position={[2.735, 0.77, 0]} material={mat.dark}>
        <boxGeometry args={[0.012, 0.5, 0.7]} />
      </mesh>
      {[-0.28, -0.2, -0.12, -0.04, 0.04, 0.12, 0.2, 0.28].map((z) => (
        <mesh key={z} position={[2.745, 0.77, z]} material={mat.chrome}>
          <boxGeometry args={[0.014, 0.5, 0.018]} />
        </mesh>
      ))}
      <mesh position={[2.66, 1.085, 0]} material={mat.chrome}>
        <cylinderGeometry args={[0.012, 0.02, 0.05, 10]} />
      </mesh>
      <mesh
        geometry={geo.star}
        position={[2.66, 1.18, 0]}
        material={mat.starry}
        onPointerDown={(e) => {
          e.stopPropagation();
          onWink();
        }}
      />

      {/* Two drum lamps on a bar, their beams, and the small red lamps at the tail. */}
      <mesh position={[2.5, 0.8, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat.chrome}>
        <cylinderGeometry args={[0.018, 0.018, 1.2, 10]} />
      </mesh>
      {sides.map((s) => (
        <group key={s} position={[2.5, 0.8, s * 0.62]}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={mat.chrome} castShadow>
            <cylinderGeometry args={[0.125, 0.085, 0.2, 28]} />
          </mesh>
          <mesh position={[0.1, 0, 0]} scale={[0.3, 1, 1]} material={mat.lens}>
            <sphereGeometry args={[0.118, 24, 16]} />
          </mesh>
          <mesh geometry={geo.beam} position={[0.12, -0.04, 0]} rotation={[0, 0, -0.07]} material={mat.beam} />
        </group>
      ))}
      {sides.map((s) => (
        <mesh key={s} position={[-2.74, 0.8, s * 0.5]} material={mat.tail}>
          <boxGeometry args={[0.04, 0.12, 0.07]} />
        </mesh>
      ))}

      {/* Bumpers. */}
      <mesh position={[2.86, 0.5, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat.chrome} castShadow>
        <capsuleGeometry args={[0.035, 1.56, 6, 14]} />
      </mesh>
      <mesh position={[-2.92, 0.54, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat.chrome} castShadow>
        <capsuleGeometry args={[0.035, 1.3, 6, 14]} />
      </mesh>

      {/* The wheels: plain polished discs. */}
      {AXLES.flatMap((x) =>
        sides.map((s) => (
          <group key={`${x}${s}`} position={[x, 0.4, s * TRACK]}>
            <mesh material={mat.tyre} castShadow>
              <torusGeometry args={[0.31, 0.09, 18, 44]} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={mat.dark}>
              <cylinderGeometry args={[0.26, 0.26, 0.12, 32]} />
            </mesh>
            <mesh geometry={geo.disc} position={[0, 0, s * 0.062]} rotation={[0, s > 0 ? 0 : Math.PI, 0]} scale={[0.9, 0.9, 1]} material={mat.disc} />
          </group>
        )),
      )}
    </group>
  );
}
