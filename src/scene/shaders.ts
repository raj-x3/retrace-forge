import * as THREE from 'three';

const GLSL_NOISE_HELPERS = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valueNoise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;

function injectWorldPosVertex(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      /* glsl */ `
      #include <common>
      varying vec3 vLabWorldPos;
      varying vec3 vLabLocalPos;
      `
    )
    .replace(
      '#include <project_vertex>',
      /* glsl */ `
      #include <project_vertex>
      vLabLocalPos = transformed;
      vec4 labWp = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        labWp = instanceMatrix * labWp;
      #endif
      labWp = modelMatrix * labWp;
      vLabWorldPos = labWp.xyz;
      `
    );
}

/**
 * Enhances black Diabase metrology granite with crystalline quartz/mica glints
 * and realistic precision-lapped specular variation.
 */
export function applyDiabaseGraniteShader(material: THREE.MeshStandardMaterial) {
  material.customProgramCacheKey = () => 'retrace-diabase-granite-v1';
  material.onBeforeCompile = (shader) => {
    injectWorldPosVertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vLabWorldPos;
        varying vec3 vLabLocalPos;
        ${GLSL_NOISE_HELPERS}
        `
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        float mineralGrain = valueNoise2D(vLabWorldPos.xz * 48.0);
        float micaFlecks = smoothstep(0.84, 0.98, hash21(floor(vLabWorldPos.xz * 260.0)));
        diffuseColor.rgb *= mix(0.88, 1.12, mineralGrain);
        diffuseColor.rgb += vec3(0.08, 0.09, 0.11) * micaFlecks;
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
        #include <roughnessmap_fragment>
        float crystalFacet = smoothstep(0.82, 0.99, hash21(floor(vLabWorldPos.xz * 220.0)));
        roughnessFactor = clamp(roughnessFactor - crystalFacet * 0.14 + (mineralGrain - 0.5) * 0.06, 0.08, 0.72);
        `
      );
  };
  material.needsUpdate = true;
}

/**
 * Enhances cleanroom epoxy slab floor with subtle micro-trowel variation,
 * central aisle polish, and wall-perimeter ambient contact shading.
 */
export function applyEpoxyFloorShader(material: THREE.MeshStandardMaterial) {
  material.customProgramCacheKey = () => 'retrace-epoxy-floor-v1';
  material.onBeforeCompile = (shader) => {
    injectWorldPosVertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vLabWorldPos;
        varying vec3 vLabLocalPos;
        ${GLSL_NOISE_HELPERS}
        `
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        float trowel = valueNoise2D(vLabWorldPos.xz * 1.4) * 0.65 + valueNoise2D(vLabWorldPos.xz * 6.5) * 0.35;
        float wallEdgeAO = smoothstep(8.5, 6.2, abs(vLabWorldPos.x));
        diffuseColor.rgb *= mix(0.90, 1.04, wallEdgeAO);
        diffuseColor.rgb *= mix(0.96, 1.04, trowel);
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
        #include <roughnessmap_fragment>
        float corridorWear = exp(-pow(vLabWorldPos.x * 0.38, 2.0));
        roughnessFactor = clamp(roughnessFactor - corridorWear * 0.1 + (trowel - 0.5) * 0.1, 0.14, 0.85);
        `
      );
  };
  material.needsUpdate = true;
}

/**
 * Injects fine CNC lathe turning micro-grooves and edge wear break-up
 * into machined stainless steel, chrome, and brass parts.
 */
export function applyMachinedMetalShader(
  material: THREE.MeshStandardMaterial,
  grooveFrequency = 140.0
) {
  material.customProgramCacheKey = () => `retrace-machined-metal-${grooveFrequency}`;
  material.onBeforeCompile = (shader) => {
    injectWorldPosVertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vLabWorldPos;
        varying vec3 vLabLocalPos;
        ${GLSL_NOISE_HELPERS}
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
        #include <roughnessmap_fragment>
        float fineBrush = valueNoise2D(vec2(vLabWorldPos.x * 160.0 + vLabWorldPos.z * 160.0, vLabWorldPos.y * 28.0));
        float microGrain = valueNoise2D(vLabWorldPos.xz * ${Math.round(grooveFrequency * 0.6).toFixed(1)} + vLabWorldPos.y * 42.0);
        roughnessFactor = clamp(roughnessFactor + (fineBrush - 0.5) * 0.05 + (microGrain - 0.5) * 0.04, 0.08, 0.62);
        `
      )
      .replace(
        '#include <dithering_fragment>',
        /* glsl */ `
        #include <dithering_fragment>
        vec3 viewDir = normalize(vViewPosition);
        float fresnel = pow(1.0 - clamp(dot(normalize(normal), viewDir), 0.0, 1.0), 3.2);
        gl_FragColor.rgb += vec3(0.05, 0.06, 0.07) * fresnel;
        `
      );
  };
  material.needsUpdate = true;
}

/**
 * Animates a calm optical signal pulse flowing forward from CAL-014
 * along each spatial lineage TubeGeometry without sci-fi glare.
 */
export function applyTraceFiberShader(
  material: THREE.MeshStandardMaterial,
  phaseOffset = 0
): { uTime: { value: number } } {
  const uniforms = {
    uTime: { value: 0 },
    uPhase: { value: phaseOffset },
  };
  material.customProgramCacheKey = () => `retrace-trace-fiber-v2`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uPhase = uniforms.uPhase;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying float vTubeDist;
        `
      )
      .replace(
        '#include <project_vertex>',
        /* glsl */ `
        #include <project_vertex>
        vec4 traceWp = modelMatrix * vec4( transformed, 1.0 );
        vTubeDist = length(traceWp.xyz - vec3(0.02, 1.08, -5.75));
        `
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uTime;
        uniform float uPhase;
        varying float vTubeDist;
        `
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        #include <emissivemap_fragment>
        float travel = fract(vTubeDist * 0.28 - uTime * 0.55 + uPhase);
        float pulse = smoothstep(0.0, 0.14, travel) * smoothstep(0.36, 0.14, travel);
        totalEmissiveRadiance *= (0.55 + pulse * 1.45);
        `
      );
  };
  material.needsUpdate = true;
  return uniforms;
}

/**
 * Soft architectural morning sunlight shaft shader for left curtain windows.
 */
export function createDaylightShaftMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#fff8eb') },
      uOpacity: { value: 0.036 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vBeamUv;
      void main() {
        vBeamUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vBeamUv;
      void main() {
        float horiz = smoothstep(0.0, 0.25, vBeamUv.x) * smoothstep(1.0, 0.75, vBeamUv.x);
        float vert = smoothstep(0.0, 0.35, vBeamUv.y) * smoothstep(1.0, 0.08, vBeamUv.y);
        float alpha = horiz * vert * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Authentic Mitutoyo / Starrett cast-iron pebble wrinkle enamel paint shader
 * for precision micrometer stands, dial bases, and optical comparator housings.
 */
export function applyCastWrinkleMetalShader(material: THREE.MeshStandardMaterial) {
  material.customProgramCacheKey = () => 'retrace-cast-wrinkle-v1';
  material.onBeforeCompile = (shader) => {
    injectWorldPosVertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vLabWorldPos;
        varying vec3 vLabLocalPos;
        ${GLSL_NOISE_HELPERS}
        `
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        float pebble = valueNoise2D(vLabWorldPos.xz * 240.0 + vec2(vLabWorldPos.y * 170.0, -vLabWorldPos.y * 130.0));
        float glint = smoothstep(0.90, 0.99, hash21(floor(vLabWorldPos.xz * 320.0 + vLabWorldPos.y * 210.0)));
        diffuseColor.rgb *= mix(0.92, 1.08, pebble);
        diffuseColor.rgb += vec3(0.025, 0.028, 0.032) * glint;
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
        #include <roughnessmap_fragment>
        float microRough = valueNoise2D(vLabWorldPos.xz * 220.0 + vLabWorldPos.y * 160.0);
        roughnessFactor = clamp(roughnessFactor + (microRough - 0.5) * 0.12, 0.34, 0.78);
        `
      );
  };
  material.needsUpdate = true;
}

/**
 * Subtle architectural plaster/panel micro-variation and height-based ambient shading
 * to eliminate flat bright-white surfaces.
 */
export function applyArchitecturalSurfaceShader(material: THREE.MeshStandardMaterial) {
  material.customProgramCacheKey = () => 'retrace-arch-surface-v1';
  material.onBeforeCompile = (shader) => {
    injectWorldPosVertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vLabWorldPos;
        varying vec3 vLabLocalPos;
        ${GLSL_NOISE_HELPERS}
        `
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        float macroTone = valueNoise2D(vLabWorldPos.xz * 0.55 + vLabWorldPos.y * 0.35);
        float heightAo = smoothstep(-0.2, 2.4, vLabWorldPos.y);
        diffuseColor.rgb *= mix(0.88, 1.0, heightAo) * mix(0.95, 1.03, macroTone);
        `
      );
  };
  material.needsUpdate = true;
}

/**
 * Natural overcast early-morning industrial sky dome shader
 * with soft horizon mist and directional morning sun scatter.
 */
export function createSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: new THREE.Color('#7fa3c2') },
      uMid: { value: new THREE.Color('#b8cbd9') },
      uHorizon: { value: new THREE.Color('#e4e9ec') },
      uSunGlow: { value: new THREE.Color('#fff7e8') },
      uSunDir: { value: new THREE.Vector3(-16, 14, 18).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vSkyDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vSkyDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunGlow;
      uniform vec3 uSunDir;
      varying vec3 vSkyDir;
      void main() {
        vec3 d = normalize(vSkyDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, h));
        col = mix(col, uZenith, smoothstep(0.24, 0.85, h));
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunGlow * pow(sunAmt, 14.0) * 0.24;
        col += uSunGlow * pow(sunAmt, 96.0) * 0.32;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

