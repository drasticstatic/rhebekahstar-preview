/*
 * What the car is made of. Few materials, each a stock three.js material with
 * a small addition:
 *
 *   silver   polished metal under a clear coat. It draws its own shut lines
 *            and coach line (fine, from distances carried by the skin), and it
 *            mirrors the pool of light that lies on the road by the door.
 *   glass    dark, and it reflects at full strength however dark it is.
 *   lit      everything inside the cabin: it carries its light with it, so
 *            the cabin lamp costs nothing and cannot leak onto the road.
 *
 * All of them fade with `ghost` by hashed alpha, so nothing needs sorting.
 */

import {
  AdditiveBlending,
  Color,
  CustomBlending,
  DoubleSide,
  FrontSide,
  Matrix3,
  Matrix4,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  type Camera,
  type IUniform,
  type Material,
  type Object3D,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from "three";

export interface Shared {
  /** World to car space. */
  uToCar: IUniform<Matrix4>;
  /** View space directions to car space directions. */
  uViewToCar: IUniform<Matrix3>;
  /** The door light as it lies on the road, and the box of road it covers: x, z, 1/width, 1/depth. */
  uPool: IUniform<Texture | null>;
  uPoolBox: IUniform<[number, number, number, number]>;
  uPoolTint: IUniform<Color>;
  /** The cabin lamp (0 and up) and the daylight that finds its way in. */
  uCabin: IUniform<number>;
  uAmbient: IUniform<Color>;
  /** 1 solid, 0 gone. */
  uFade: IUniform<number>;
}

export function createShared(): Shared {
  return {
    uToCar: { value: new Matrix4() },
    uViewToCar: { value: new Matrix3() },
    uPool: { value: null },
    uPoolBox: { value: [0, 0, 1, 1] },
    uPoolTint: { value: new Color(0, 0, 0) },
    uCabin: { value: 1 },
    uAmbient: { value: new Color(0, 0, 0) },
    uFade: { value: 1 },
  };
}

const HAIR = /* glsl */ `
  float hair(float d, float w) {
    float a = max(fwidth(d), 1e-6);
    return min(clamp((w + 0.5 * a - abs(d)) / a, 0.0, 1.0), clamp(2.0 * w / a, 0.0, 1.0));
  }
`;

/** Polished silver under a clear coat, with its shut lines, coach line and the door light mirrored in it. */
export function silver(shared: Shared, key: string, tweak?: (m: MeshPhysicalMaterial) => void): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({ color: 0xc9ced6, metalness: 1, roughness: 0.065, clearcoat: 1, clearcoatRoughness: 0.02 });
  tweak?.(m);
  m.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.uToCar = shared.uToCar;
    shader.uniforms.uViewToCar = shared.uViewToCar;
    shader.uniforms.uPool = shared.uPool;
    shader.uniforms.uPoolBox = shared.uPoolBox;
    shader.uniforms.uPoolTint = shared.uPoolTint;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        attribute vec4 aSeam;
        attribute vec3 aLine;
        uniform mat4 uToCar;
        varying vec4 vSeam;
        varying vec3 vLine;
        varying vec3 vCarPos;`,
      )
      .replace(
        "#include <project_vertex>",
        /* glsl */ `#include <project_vertex>
        vSeam = aSeam;
        vLine = aLine;
        vCarPos = (uToCar * modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        uniform mat3 uViewToCar;
        uniform sampler2D uPool;
        uniform vec4 uPoolBox;
        uniform vec3 uPoolTint;
        varying vec4 vSeam;
        varying vec3 vLine;
        varying vec3 vCarPos;
        ${HAIR}`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        float seam = max(max(hair(vSeam.x, 0.0021), hair(vSeam.y, 0.0021)), max(hair(vSeam.z, 0.0021), hair(vSeam.w, 0.0021)));
        float coach = hair(vLine.x, 0.0024) * vLine.y;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.016, 0.034), coach);
        float dull = max(seam, vLine.z);
        diffuseColor.rgb *= 1.0 - 0.94 * dull;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        /* glsl */ `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.8, dull);`,
      )
      .replace(
        "#include <metalnessmap_fragment>",
        /* glsl */ `#include <metalnessmap_fragment>
        metalnessFactor *= 1.0 - coach;`,
      )
      .replace(
        "#include <lights_physical_fragment>",
        /* glsl */ `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= 1.0 - dull;
        #endif`,
      )
      .replace(
        "#include <opaque_fragment>",
        /* glsl */ `{
          vec3 toEye = normalize(vViewPosition);
          vec3 away = uViewToCar * reflect(-toEye, normal);
          if (away.y < -0.015) {
            vec2 hit = vCarPos.xz + away.xz * (vCarPos.y / -away.y);
            vec2 at = (hit - uPoolBox.xy) * uPoolBox.zw;
            if (at.x > 0.0 && at.x < 1.0 && at.y > 0.0 && at.y < 1.0) {
              float grazing = 0.55 + 0.45 * pow(1.0 - clamp(dot(toEye, normal), 0.0, 1.0), 3.0);
              outgoingLight += texture2D(uPool, at).rgb * uPoolTint * grazing * diffuseColor.rgb;
            }
          }
        }
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => `silver-${key}`;
  return m;
}

/** Tell the silver where the camera is. Call from onBeforeRender of any mesh that wears it. */
export function watch(shared: Shared, car: Object3D): (renderer: unknown, scene: unknown, camera: Camera) => void {
  const toCar = new Matrix4();
  const view = new Matrix4();
  return (_renderer, _scene, camera) => {
    toCar.copy(car.matrixWorld).invert();
    shared.uToCar.value.copy(toCar);
    view.multiplyMatrices(toCar, camera.matrixWorld);
    shared.uViewToCar.value.setFromMatrix4(view);
  };
}

/** Dark glass: what is behind it is dimmed by `tint`, and the sky is mirrored on it undimmed. */
export function glass(shared: Shared, tint: number, key: string): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({
    color: 0x020304,
    metalness: 0,
    roughness: 0.03,
    ior: 1.52,
    transparent: true,
    opacity: tint,
    side: DoubleSide,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
  });
  m.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.uFade = shared.uFade;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uFade;")
      .replace(
        "#include <opaque_fragment>",
        /* glsl */ `gl_FragColor = vec4(outgoingLight * uFade, diffuseColor.a * uFade);`,
      );
  };
  m.customProgramCacheKey = () => `glass-${key}`;
  return m;
}

/**
 * The inside of the cabin. Each point carries two colours: what it looks like
 * under the cabin lamp (`color`) and what it looks like by daylight (`aDay`).
 */
export function lit(shared: Shared, key: string, side: typeof FrontSide | typeof DoubleSide = FrontSide): MeshBasicMaterial {
  const m = new MeshBasicMaterial({ color: 0xffffff, vertexColors: true, side });
  m.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.uCabin = shared.uCabin;
    shader.uniforms.uAmbient = shared.uAmbient;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aDay;\nvarying vec3 vDay;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvDay = aDay;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uCabin;\nuniform vec3 uAmbient;\nvarying vec3 vDay;")
      .replace("#include <color_fragment>", "diffuseColor.rgb = vColor.rgb * uCabin + vDay * uAmbient;");
  };
  m.customProgramCacheKey = () => `lit-${key}`;
  return m;
}

export function chrome(): MeshStandardMaterial {
  return new MeshStandardMaterial({ color: 0xe9ecf1, metalness: 1, roughness: 0.04 });
}

export function rubber(): MeshStandardMaterial {
  return new MeshStandardMaterial({ color: 0x070708, metalness: 0, roughness: 0.82 });
}

/** Under the car, inside the arches, behind the glass: nearly black, and it takes no light. */
export function shade(): MeshBasicMaterial {
  return new MeshBasicMaterial({ color: 0x030304 });
}

/** Something that gives light: its colour is its brightness. */
export function glow(additive = false): MeshBasicMaterial {
  return additive
    ? new MeshBasicMaterial({ color: 0x000000, transparent: true, blending: AdditiveBlending, depthWrite: false })
    : new MeshBasicMaterial({ color: 0x000000 });
}

/** Fade a material with the ghost: hashed alpha, switched on only while it is needed. */
export function fade(material: Material, solid: number) {
  const hashed = solid < 0.999;
  if (material.alphaHash !== hashed) {
    material.alphaHash = hashed;
    material.needsUpdate = true;
  }
  material.opacity = solid;
}
