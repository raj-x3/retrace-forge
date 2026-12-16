import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SpatialAnnotation } from '../SpatialAnnotation';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  createBrushedMetalTextures,
  createComparatorScreenTexture,
  createContactShadowTexture,
  createGraniteTextures,
  createHazardPlaqueTexture,
  createKnurlingTextures,
  createPaperWorkOrderTexture,
  createRubberTextures,
} from '../textures';
import {
  applyCastWrinkleMetalShader,
  applyDiabaseGraniteShader,
  applyMachinedMetalShader,
  applyTraceFiberShader,
} from '../shaders';

interface HistoricalTraceBayProps {
  progressRef: React.MutableRefObject<number>;
  maxAnisotropy: number;
}

interface TraceLinkSpec {
  id: string;
  curve: THREE.CatmullRomCurve3;
  startP: number;
  endP: number;
  color: string;
  phase: number;
}

export function HistoricalTraceBay({
  progressRef,
  maxAnisotropy,
}: HistoricalTraceBayProps) {
  const [mountTag4812, setMountTag4812] = useState(false);
  const [mountTag209A, setMountTag209A] = useState(false);
  const [mountTag4874, setMountTag4874] = useState(false);
  const [showTag4812, setShowTag4812] = useState(false);
  const [showTag209A, setShowTag209A] = useState(false);
  const [showTag4874, setShowTag4874] = useState(false);
  const mountTag4812Ref = useRef(false);
  const mountTag209ARef = useRef(false);
  const mountTag4874Ref = useRef(false);
  const showTag4812Ref = useRef(false);
  const showTag209ARef = useRef(false);
  const showTag4874Ref = useRef(false);

  const manifoldSleevesRef = useRef<THREE.InstancedMesh>(null);
  const collarRingsRef = useRef<THREE.InstancedMesh>(null);
  const flangeBoltsRef = useRef<THREE.InstancedMesh>(null);
  const traceMeshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const traceUniformsRef = useRef<Array<{ uTime: { value: number } }>>([]);

  const textures = useMemo(() => {
    return {
      metal: createBrushedMetalTextures(maxAnisotropy),
      knurling: createKnurlingTextures(maxAnisotropy),
      granite: createGraniteTextures(maxAnisotropy),
      rubber: createRubberTextures(maxAnisotropy),
      hazardPlaque: createHazardPlaqueTexture(maxAnisotropy),
      comparatorScreen: createComparatorScreenTexture(maxAnisotropy),
      contactShadow: createContactShadowTexture(),
      paper4812: createPaperWorkOrderTexture(
        'WO-4812',
        'Turbine Housing Batch',
        'CMM-03 Verified · 4 Units',
        'CLEARED · MFG-2914',
        '#347253',
        maxAnisotropy
      ),
      paper4839: createPaperWorkOrderTexture(
        'WO-4839',
        'Manifold Sleeves LOT-209A',
        'CAL-014 +0.018mm Exposure',
        'QUARANTINE · QA-1408',
        '#b83c35',
        maxAnisotropy
      ),
      paper4874: createPaperWorkOrderTexture(
        'WO-4874',
        'Servo Collar Lot TR-9942',
        'Comparator Re-Check Open',
        'PENDING · MFG-2967',
        '#a96c20',
        maxAnisotropy
      ),
    };
  }, [maxAnisotropy]);

  const geometries = useMemo(() => {
    const turbinePts = [
      new THREE.Vector2(0.072, 0.0),
      new THREE.Vector2(0.15, 0.0),
      new THREE.Vector2(0.15, 0.028),
      new THREE.Vector2(0.125, 0.036),
      new THREE.Vector2(0.125, 0.068),
      new THREE.Vector2(0.142, 0.076),
      new THREE.Vector2(0.125, 0.084),
      new THREE.Vector2(0.125, 0.118),
      new THREE.Vector2(0.145, 0.13),
      new THREE.Vector2(0.145, 0.158),
      new THREE.Vector2(0.078, 0.158),
    ];
    const turbineGeo = new THREE.LatheGeometry(turbinePts, 32);

    const sleevePts = [
      new THREE.Vector2(0.022, 0.0),
      new THREE.Vector2(0.044, 0.0),
      new THREE.Vector2(0.044, 0.035),
      new THREE.Vector2(0.036, 0.04),
      new THREE.Vector2(0.044, 0.045),
      new THREE.Vector2(0.044, 0.075),
      new THREE.Vector2(0.035, 0.082),
      new THREE.Vector2(0.035, 0.118),
      new THREE.Vector2(0.045, 0.126),
      new THREE.Vector2(0.045, 0.158),
      new THREE.Vector2(0.022, 0.158),
    ];
    const sleeveGeo = new THREE.LatheGeometry(sleevePts, 24);

    const lensPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.056, 0.0),
      new THREE.Vector2(0.056, 0.045),
      new THREE.Vector2(0.04, 0.058),
      new THREE.Vector2(0.04, 0.128),
      new THREE.Vector2(0.028, 0.138),
      new THREE.Vector2(0.0, 0.138),
    ];
    const lensGeo = new THREE.LatheGeometry(lensPts, 24);

    const casterPts = [
      new THREE.Vector2(0.0, -0.017),
      new THREE.Vector2(0.032, -0.017),
      new THREE.Vector2(0.044, -0.012),
      new THREE.Vector2(0.045, 0.0),
      new THREE.Vector2(0.044, 0.012),
      new THREE.Vector2(0.032, 0.017),
      new THREE.Vector2(0.0, 0.017),
    ];
    const casterWheelGeo = new THREE.LatheGeometry(casterPts, 20);
    casterWheelGeo.rotateZ(Math.PI / 2);

    const compShape = new THREE.Shape();
    compShape.moveTo(0, 0);
    compShape.lineTo(0.64, 0);
    compShape.lineTo(0.64, 0.24);
    compShape.lineTo(0.46, 0.24);
    compShape.lineTo(0.46, 0.74);
    compShape.lineTo(0.11, 0.74);
    compShape.lineTo(0.11, 0.44);
    compShape.lineTo(0, 0.44);
    compShape.closePath();

    const comparatorGeo = new THREE.ExtrudeGeometry(compShape, {
      depth: 0.46,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.014,
      bevelSegments: 3,
    });
    comparatorGeo.translate(-0.32, 0, -0.23);

    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.56, 0.88, -0.34),
      new THREE.Vector3(-0.68, 1.02, -0.34),
      new THREE.Vector3(-0.68, 1.02, 0.34),
      new THREE.Vector3(-0.56, 0.88, 0.34),
    ]);
    const cartHandleGeo = new THREE.TubeGeometry(handleCurve, 24, 0.015, 10, false);

    const esdChainGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.24, 0),
        new THREE.Vector3(0.02, 0.12, 0.03),
        new THREE.Vector3(0.0, 0.012, 0.06),
      ]),
      10,
      0.0045,
      8,
      false
    );

    const deck1Geo = new RoundedBoxGeometry(1.22, 0.06, 0.84, 3, 0.008);
    const deck2Geo = new RoundedBoxGeometry(1.34, 0.06, 0.96, 3, 0.008);
    const deck3Geo = new RoundedBoxGeometry(1.44, 0.06, 1.0, 3, 0.008);
    const trayGeo = new RoundedBoxGeometry(0.78, 0.012, 0.56, 2, 0.004);
    const stageGeo = new RoundedBoxGeometry(0.24, 0.024, 0.22, 2, 0.004);

    return {
      turbineGeo,
      sleeveGeo,
      lensGeo,
      casterWheelGeo,
      comparatorGeo,
      cartHandleGeo,
      esdChainGeo,
      deck1Geo,
      deck2Geo,
      deck3Geo,
      trayGeo,
      stageGeo,
    };
  }, []);

  const materials = useMemo(() => {
    const steelMat = new THREE.MeshPhysicalMaterial({
      color: '#cfd8e3',
      roughnessMap: textures.metal.roughnessMap,
      normalMap: textures.metal.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.2,
      metalness: 0.94,
      anisotropy: 0.85,
    });
    applyMachinedMetalShader(steelMat, 165);

    const brassMat = new THREE.MeshPhysicalMaterial({
      color: '#cfa858',
      roughnessMap: textures.knurling.roughnessMap,
      normalMap: textures.knurling.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.28,
      metalness: 0.92,
      anisotropy: 0.65,
    });

    const darkFrameMat = new THREE.MeshPhysicalMaterial({
      color: '#2a313a',
      roughnessMap: textures.metal.roughnessMap,
      normalMap: textures.metal.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.36,
      metalness: 0.86,
      anisotropy: 0.6,
    });
    applyMachinedMetalShader(darkFrameMat, 90);

    const castWrinkleMat = new THREE.MeshStandardMaterial({
      color: '#2e3640',
      roughness: 0.56,
      metalness: 0.34,
    });
    applyCastWrinkleMetalShader(castWrinkleMat);

    const casterTreadMat = new THREE.MeshStandardMaterial({
      map: textures.rubber.map,
      roughnessMap: textures.rubber.roughnessMap,
      normalMap: textures.rubber.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.78,
      metalness: 0.08,
    });

    const graniteMat = new THREE.MeshStandardMaterial({
      map: textures.granite.map,
      roughnessMap: textures.granite.roughnessMap,
      normalMap: textures.granite.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.22,
      metalness: 0.14,
    });
    applyDiabaseGraniteShader(graniteMat);

    const amberPlaqueMat = new THREE.MeshStandardMaterial({
      map: textures.hazardPlaque,
      roughness: 0.42,
      metalness: 0.18,
    });

    const comparatorScreenMat = new THREE.MeshStandardMaterial({
      map: textures.comparatorScreen,
      emissiveMap: textures.comparatorScreen,
      emissive: '#ffffff',
      emissiveIntensity: 0.68,
      roughness: 0.18,
    });

    const paper4812Mat = new THREE.MeshStandardMaterial({ map: textures.paper4812, roughness: 0.88 });
    const paper4839Mat = new THREE.MeshStandardMaterial({ map: textures.paper4839, roughness: 0.88 });
    const paper4874Mat = new THREE.MeshStandardMaterial({ map: textures.paper4874, roughness: 0.88 });

    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });

    return {
      steelMat,
      brassMat,
      darkFrameMat,
      castWrinkleMat,
      casterTreadMat,
      graniteMat,
      amberPlaqueMat,
      comparatorScreenMat,
      paper4812Mat,
      paper4839Mat,
      paper4874Mat,
      contactShadowMat,
    };
  }, [textures]);

  const traceLinks: {
    spec: TraceLinkSpec;
    geo: THREE.TubeGeometry;
    mat: THREE.MeshStandardMaterial;
    totalIndices: number;
  }[] = useMemo(() => {
    const origin = new THREE.Vector3(0.02, 1.08, -5.75);
    const specs: TraceLinkSpec[] = [
      {
        id: 'link-wo4812',
        curve: new THREE.CatmullRomCurve3([
          origin,
          new THREE.Vector3(-0.95, 1.38, -7.2),
          new THREE.Vector3(-2.35, 1.05, -9.2),
        ]),
        startP: 0.69,
        endP: 0.77,
        color: '#347253',
        phase: 0.0,
      },
      {
        id: 'link-lot209a',
        curve: new THREE.CatmullRomCurve3([
          origin,
          new THREE.Vector3(1.15, 1.48, -7.6),
          new THREE.Vector3(2.1, 1.06, -9.7),
        ]),
        startP: 0.72,
        endP: 0.81,
        color: '#b83c35',
        phase: 0.25,
      },
      {
        id: 'link-wo4874',
        curve: new THREE.CatmullRomCurve3([
          origin,
          new THREE.Vector3(0.95, 1.62, -8.8),
          new THREE.Vector3(2.05, 1.08, -12.1),
        ]),
        startP: 0.75,
        endP: 0.84,
        color: '#a96c20',
        phase: 0.5,
      },
      {
        id: 'link-workstation',
        curve: new THREE.CatmullRomCurve3([
          origin,
          new THREE.Vector3(-0.35, 1.72, -10.2),
          new THREE.Vector3(-0.25, 1.45, -13.0),
          new THREE.Vector3(-0.25, 1.24, -14.75),
        ]),
        startP: 0.79,
        endP: 0.89,
        color: '#315b72',
        phase: 0.75,
      },
    ];

    traceUniformsRef.current = [];
    return specs.map((spec) => {
      const geo = new THREE.TubeGeometry(spec.curve, 64, 0.013, 10, false);
      const totalIndices = geo.index ? geo.index.count : geo.attributes.position.count;
      geo.setDrawRange(0, 0);

      const mat = new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.color,
        emissiveIntensity: 0.72,
        transparent: true,
        opacity: 0,
        roughness: 0.3,
      });
      const u = applyTraceFiberShader(mat, spec.phase);
      traceUniformsRef.current.push(u);

      return { spec, geo, mat, totalIndices };
    });
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();

    if (manifoldSleevesRef.current) {
      let i = 0;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          dummy.position.set(2.1 + (c - 1.5) * 0.16, 0.92, -9.7 + (r - 1) * 0.18);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          manifoldSleevesRef.current.setMatrixAt(i++, dummy.matrix);
        }
      }
      manifoldSleevesRef.current.instanceMatrix.needsUpdate = true;
      manifoldSleevesRef.current.computeBoundingSphere();
    }

    if (collarRingsRef.current) {
      for (let i = 0; i < 7; i++) {
        const col = i % 4;
        const row = Math.floor(i / 4);
        dummy.position.set(1.78 + col * 0.12, 0.92, -11.75 + row * 0.14);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        collarRingsRef.current.setMatrixAt(i, dummy.matrix);
      }
      collarRingsRef.current.instanceMatrix.needsUpdate = true;
      collarRingsRef.current.computeBoundingSphere();
    }

    if (flangeBoltsRef.current) {
      const housings: [number, number][] = [
        [-0.28, -0.15],
        [0.24, -0.15],
        [-0.28, 0.18],
        [0.24, 0.18],
      ];
      let idx = 0;
      for (const [hx, hz] of housings) {
        for (let b = 0; b < 6; b++) {
          const ang = (b / 6) * Math.PI * 2;
          dummy.position.set(hx + Math.cos(ang) * 0.138, 0.934, hz + Math.sin(ang) * 0.138);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          flangeBoltsRef.current.setMatrixAt(idx++, dummy.matrix);
        }
      }
      flangeBoltsRef.current.instanceMatrix.needsUpdate = true;
      flangeBoltsRef.current.computeBoundingSphere();
    }
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose());
      Object.values(materials).forEach((m) => m.dispose());
      traceLinks.forEach((t) => {
        t.geo.dispose();
        t.mat.dispose();
      });
      textures.metal.roughnessMap.dispose();
      textures.metal.normalMap.dispose();
      textures.knurling.normalMap.dispose();
      textures.knurling.roughnessMap.dispose();
      textures.granite.map.dispose();
      textures.granite.roughnessMap.dispose();
      textures.granite.normalMap.dispose();
      textures.rubber.map.dispose();
      textures.rubber.roughnessMap.dispose();
      textures.rubber.normalMap.dispose();
      textures.hazardPlaque.dispose();
      textures.comparatorScreen.dispose();
      textures.contactShadow.dispose();
      textures.paper4812.dispose();
      textures.paper4839.dispose();
      textures.paper4874.dispose();
    };
  }, [geometries, materials, textures, traceLinks]);

  useFrame((state, delta) => {
    const p = progressRef.current;

    const m4812 = p >= 0.655 && p <= 0.795;
    if (m4812 !== mountTag4812Ref.current) {
      mountTag4812Ref.current = m4812;
      setMountTag4812(m4812);
    }
    const v4812 = p >= 0.68 && p <= 0.765;
    if (v4812 !== showTag4812Ref.current) {
      showTag4812Ref.current = v4812;
      setShowTag4812(v4812);
    }

    const m209A = p >= 0.69 && p <= 0.85;
    if (m209A !== mountTag209ARef.current) {
      mountTag209ARef.current = m209A;
      setMountTag209A(m209A);
    }
    const v209A = p >= 0.715 && p <= 0.825;
    if (v209A !== showTag209ARef.current) {
      showTag209ARef.current = v209A;
      setShowTag209A(v209A);
    }

    const m4874 = p >= 0.78 && p <= 0.895;
    if (m4874 !== mountTag4874Ref.current) {
      mountTag4874Ref.current = m4874;
      setMountTag4874(m4874);
    }
    const v4874 = p >= 0.805 && p <= 0.875;
    if (v4874 !== showTag4874Ref.current) {
      showTag4874Ref.current = v4874;
      setShowTag4874(v4874);
    }

    const elapsed = state.clock.getElapsedTime();
    traceUniformsRef.current.forEach((u) => {
      u.uTime.value = elapsed;
    });

    traceLinks.forEach((item, idx) => {
      const frac = THREE.MathUtils.smoothstep(p, item.spec.startP, item.spec.endP);
      const count = Math.floor((item.totalIndices * frac) / 6) * 6;
      item.geo.setDrawRange(0, count);

      const mat = item.mat;
      if (mat) {
        const fadeOut = 1 - THREE.MathUtils.smoothstep(p, 0.89, 0.94);
        const targetOpacity = frac > 0.01 ? 0.72 * fadeOut : 0;
        mat.opacity = THREE.MathUtils.damp(mat.opacity, targetOpacity, 10, delta);
        const mesh = traceMeshRefs.current[idx];
        if (mesh) {
          mesh.visible = mat.opacity > 0.01;
        }
      }
    });
  });

  const renderOpenCartFrame = (w: number, d: number) => {
    const px = w / 2 - 0.05;
    const pz = d / 2 - 0.05;
    const corners = [
      [-px, -pz],
      [px, -pz],
      [-px, pz],
      [px, pz],
    ];
    return (
      <>
        <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.contactShadowMat}>
          <planeGeometry args={[w + 0.45, d + 0.45]} />
        </mesh>
        {corners.map(([cx, cz], idx) => (
          <group key={idx} position={[cx, 0, cz]}>
            <mesh position={[0, 0.045, 0]} geometry={geometries.casterWheelGeo} material={materials.casterTreadMat} castShadow />
            <mesh position={[0, 0.075, 0]} material={materials.steelMat} castShadow>
              <boxGeometry args={[0.044, 0.05, 0.044]} />
            </mesh>
            <mesh position={[0, 0.098, 0]} material={materials.darkFrameMat}>
              <boxGeometry args={[0.068, 0.01, 0.068]} />
            </mesh>
            <mesh position={[0, 0.47, 0]} material={materials.darkFrameMat} castShadow receiveShadow>
              <boxGeometry args={[0.045, 0.74, 0.045]} />
            </mesh>
            <mesh position={[0, 0.81, 0]} material={materials.steelMat}>
              <boxGeometry args={[0.064, 0.064, 0.064]} />
            </mesh>
          </group>
        ))}
        {/* Under-Deck Tool Drawer & Aluminum Pull */}
        <group position={[0, 0.77, d / 2 - 0.08]}>
          <mesh material={materials.castWrinkleMat} castShadow>
            <boxGeometry args={[w * 0.56, 0.085, 0.14]} />
          </mesh>
          <mesh position={[0, 0.01, 0.076]} material={materials.steelMat}>
            <boxGeometry args={[0.16, 0.012, 0.014]} />
          </mesh>
        </group>
        <mesh position={[0, 0.24, 0]} material={materials.darkFrameMat} castShadow receiveShadow>
          <boxGeometry args={[w - 0.04, 0.035, d - 0.04]} />
        </mesh>
        <mesh position={[0, 0, -d / 2 + 0.12]} geometry={geometries.esdChainGeo} material={materials.steelMat} />
      </>
    );
  };

  return (
    <group name="HistoricalTraceBay03">
      {/* STATION 1: WO-4812 Turbine Housing Open-Frame Inspection Cart */}
      <group position={[-2.35, 0, -9.2]} rotation={[0, 0.25, 0]}>
        {renderOpenCartFrame(1.18, 0.8)}
        <mesh geometry={geometries.cartHandleGeo} material={materials.steelMat} castShadow />
        <mesh position={[0, 0.87, 0]} geometry={geometries.deck1Geo} material={materials.graniteMat} castShadow receiveShadow />
        {[
          [-0.28, -0.15],
          [0.24, -0.15],
          [-0.28, 0.18],
          [0.24, 0.18],
        ].map(([tx, tz], idx) => (
          <mesh
            key={idx}
            position={[tx, 0.9, tz]}
            geometry={geometries.turbineGeo}
            material={materials.steelMat}
            castShadow
          />
        ))}
        <instancedMesh ref={flangeBoltsRef} args={[undefined, materials.darkFrameMat, 24]}>
          <cylinderGeometry args={[0.008, 0.008, 0.012, 8]} />
        </instancedMesh>

        <group position={[0.45, 0.908, 0.25]} rotation={[-Math.PI / 2, 0, -0.18]}>
          <mesh material={materials.darkFrameMat} castShadow>
            <boxGeometry args={[0.2, 0.27, 0.008]} />
          </mesh>
          <mesh position={[0, 0, 0.006]} material={materials.paper4812Mat}>
            <planeGeometry args={[0.18, 0.24]} />
          </mesh>
          <mesh position={[0, 0.125, 0.012]} material={materials.steelMat}>
            <boxGeometry args={[0.08, 0.018, 0.01]} />
          </mesh>
        </group>

        {mountTag4812 && (
          <SpatialAnnotation
            position={[0.18, 1.07, 0.14]}
            visible={showTag4812}
            identifier="BAY 03 / WO-4812 · MFG-2914"
            identifierTone="green"
            title="Turbine Housing Batch"
            subtitle="Cross-verified inspection traveler"
            specs={[
              { label: 'BATCH SCOPE', value: '4 units' },
              { label: 'DISPOSITION', value: 'CLEARED · CMM-03', tone: 'green' },
            ]}
          />
        )}
      </group>

      {/* STATION 2: WO-4839 / LOT-209A Quarantine Hold Bench */}
      <group position={[2.1, 0, -9.7]}>
        {renderOpenCartFrame(1.3, 0.94)}
        <mesh position={[0, 0.88, 0]} geometry={geometries.deck2Geo} material={materials.darkFrameMat} castShadow receiveShadow />
        <mesh position={[0, 0.916, 0]} geometry={geometries.trayGeo} material={materials.castWrinkleMat} receiveShadow />
        <mesh position={[-0.64, 0.88, 0]} material={materials.amberPlaqueMat}>
          <boxGeometry args={[0.04, 0.07, 0.86]} />
        </mesh>
        <mesh position={[0, 0.88, 0.46]} material={materials.amberPlaqueMat}>
          <boxGeometry args={[1.22, 0.068, 0.028]} />
        </mesh>
        <group position={[-0.48, 0.918, 0.28]} rotation={[-Math.PI / 2, 0, 0.22]}>
          <mesh material={materials.darkFrameMat} castShadow>
            <boxGeometry args={[0.2, 0.27, 0.008]} />
          </mesh>
          <mesh position={[0, 0, 0.006]} material={materials.paper4839Mat}>
            <planeGeometry args={[0.18, 0.24]} />
          </mesh>
          <mesh position={[0, 0.125, 0.012]} material={materials.steelMat}>
            <boxGeometry args={[0.08, 0.018, 0.01]} />
          </mesh>
        </group>

        {mountTag209A && (
          <SpatialAnnotation
            position={[0.04, 1.08, 0.08]}
            visible={showTag209A}
            identifier="BAY 03 / WO-4839 · LOT-209A"
            identifierTone="red"
            title="Manifold Sleeves"
            subtitle="Single-instrument shift acceptance"
            specs={[
              { label: 'EXPOSURE', value: '+0.018 mm (CAL-014)' },
              { label: 'DISPOSITION', value: 'QUARANTINE · 12 UNITS', tone: 'red' },
            ]}
          />
        )}
      </group>

      {/* 12 Instanced CNC-Grooved Hydraulic Manifold Sleeves */}
      <instancedMesh
        ref={manifoldSleevesRef}
        args={[geometries.sleeveGeo, materials.steelMat, 12]}
        castShadow
      />

      {/* STATION 3: WO-4874 / TR-9942 Optical Profile Comparator & Servo Collars */}
      <group position={[2.05, 0, -12.1]} rotation={[0, -0.32, 0]}>
        {renderOpenCartFrame(1.4, 0.98)}
        <mesh position={[0, 0.88, 0]} geometry={geometries.deck3Geo} material={materials.graniteMat} castShadow receiveShadow />

        {/* Optical Profile Comparator with Pebble-Wrinkle Enamel Body, Cross-Slide & Brass Handwheels */}
        <group position={[0.12, 0.91, -0.1]}>
          <mesh geometry={geometries.comparatorGeo} material={materials.castWrinkleMat} castShadow />
          <mesh
            position={[-0.14, 0.56, 0.235]}
            rotation={[Math.PI / 2, 0, 0]}
            material={materials.comparatorScreenMat}
          >
            <cylinderGeometry args={[0.148, 0.148, 0.02, 32]} />
          </mesh>
          <mesh position={[-0.14, 0.56, 0.242]} material={materials.steelMat}>
            <torusGeometry args={[0.15, 0.008, 12, 36]} />
          </mesh>
          <mesh
            position={[0.18, 0.34, 0]}
            geometry={geometries.lensGeo}
            material={materials.steelMat}
            castShadow
          />
          <mesh position={[0.18, 0.245, 0]} geometry={geometries.stageGeo} material={materials.steelMat} castShadow />
          {/* Specimen Servo Collar seated on X-Y stage beneath optical comparator lens */}
          <mesh position={[0.18, 0.278, 0]} material={materials.brassMat} castShadow>
            <cylinderGeometry args={[0.042, 0.042, 0.042, 22]} />
          </mesh>
          <mesh position={[0.22, 0.12, 0.25]} rotation={[Math.PI / 2, 0, 0]} material={materials.brassMat}>
            <cylinderGeometry args={[0.044, 0.044, 0.022, 20]} />
          </mesh>
          <mesh position={[0.34, 0.12, 0.02]} rotation={[0, 0, Math.PI / 2]} material={materials.brassMat}>
            <cylinderGeometry args={[0.036, 0.036, 0.02, 20]} />
          </mesh>
        </group>

        <group position={[-0.46, 0.918, 0.28]} rotation={[-Math.PI / 2, 0, 0.14]}>
          <mesh material={materials.darkFrameMat} castShadow>
            <boxGeometry args={[0.2, 0.27, 0.008]} />
          </mesh>
          <mesh position={[0, 0, 0.006]} material={materials.paper4874Mat}>
            <planeGeometry args={[0.18, 0.24]} />
          </mesh>
          <mesh position={[0, 0.125, 0.012]} material={materials.steelMat}>
            <boxGeometry args={[0.08, 0.018, 0.01]} />
          </mesh>
        </group>

        {mountTag4874 && (
          <SpatialAnnotation
            position={[0.28, 1.24, -0.08]}
            visible={showTag4874}
            identifier="BAY 03 / WO-4874 · TR-9942"
            identifierTone="amber"
            title="Servo Actuator Collars"
            subtitle="Optical comparator staging"
            specs={[
              { label: 'AFFECTED QTY', value: '7 collars' },
              { label: 'DISPOSITION', value: 'PENDING RE-TEST', tone: 'amber' },
            ]}
          />
        )}
      </group>

      {/* 7 Instanced Servo Actuator Collars */}
      <instancedMesh
        ref={collarRingsRef}
        args={[undefined, materials.steelMat, 7]}
        castShadow
      >
        <cylinderGeometry args={[0.044, 0.044, 0.06, 22]} />
      </instancedMesh>

      {/* Scroll-Synchronized Optical Trace Conduits */}
      {traceLinks.map((item, idx) => (
        <mesh
          key={item.spec.id}
          ref={(el) => {
            traceMeshRefs.current[idx] = el;
          }}
          geometry={item.geo}
          material={item.mat}
          visible={false}
        />
      ))}
    </group>
  );
}
