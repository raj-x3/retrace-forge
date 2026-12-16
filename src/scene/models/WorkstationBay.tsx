import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  createBrushedMetalTextures,
  createContactShadowTexture,
  createFabricWeaveTextures,
  createPaperWorkOrderTexture,
  createPcTowerFrontTexture,
  createWoodGrainTextures,
  createWorkstationScreenTexture,
  createWovenMeshTextures,
} from '../textures';
import { applyMachinedMetalShader } from '../shaders';

interface WorkstationBayProps {
  progressRef: React.MutableRefObject<number>;
  maxAnisotropy: number;
}

export function WorkstationBay({
  progressRef,
  maxAnisotropy,
}: WorkstationBayProps) {
  const monitorScreenMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const monitorLedMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const keycapsRef = useRef<THREE.InstancedMesh>(null);
  const chairCastersRef = useRef<THREE.InstancedMesh>(null);

  const textures = useMemo(() => {
    const walnut = createWoodGrainTextures(maxAnisotropy, 'walnut');
    walnut.map.repeat.set(2, 1);
    walnut.roughnessMap.repeat.set(2, 1);
    walnut.normalMap.repeat.set(2, 1);
    return {
      metal: createBrushedMetalTextures(maxAnisotropy),
      walnut,
      fabric: createFabricWeaveTextures(maxAnisotropy),
      chairWeave: createWovenMeshTextures('#343d48', '#475260', maxAnisotropy),
      deskMatWeave: createWovenMeshTextures('#2a3038', '#353d47', maxAnisotropy),
      pcTowerFront: createPcTowerFrontTexture(maxAnisotropy),
      screen: createWorkstationScreenTexture(maxAnisotropy),
      dossierPage: createPaperWorkOrderTexture(
        'INV-044',
        'MRB Investigation Dossier',
        'CAL-014 +0.018 mm · 27 Records',
        'MRB OPEN · M. LINDQVIST',
        '#315b72',
        maxAnisotropy
      ),
      contactShadow: createContactShadowTexture(),
    };
  }, [maxAnisotropy]);

  const geometries = useMemo(() => {
    // 1. 32-inch beveled aluminum monitor chassis
    const bezelShape = new THREE.Shape();
    const w = 1.18;
    const h = 0.68;
    bezelShape.moveTo(-w / 2, -h / 2);
    bezelShape.lineTo(w / 2, -h / 2);
    bezelShape.lineTo(w / 2, h / 2);
    bezelShape.lineTo(-w / 2, h / 2);
    bezelShape.closePath();

    const bezelGeo = new THREE.ExtrudeGeometry(bezelShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 3,
    });
    bezelGeo.translate(0, 0, -0.038);

    // 2. Sculpted desk leg frame profile (ExtrudeGeometry)
    const legShape = new THREE.Shape();
    legShape.moveTo(-0.36, 0);
    legShape.lineTo(0.36, 0);
    legShape.lineTo(0.36, 0.04);
    legShape.lineTo(0.05, 0.05);
    legShape.lineTo(0.05, 0.72);
    legShape.lineTo(-0.05, 0.72);
    legShape.lineTo(-0.05, 0.05);
    legShape.lineTo(-0.36, 0.04);
    legShape.closePath();

    const deskLegGeo = new THREE.ExtrudeGeometry(legShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    deskLegGeo.rotateY(Math.PI / 2);
    deskLegGeo.translate(-0.025, 0, 0);

    // 3. Articulated Gas-Spring Monitor Arm clamped to rear edge of desk
    const monitorArmGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.75, -0.38),
        new THREE.Vector3(0, 0.96, -0.34),
        new THREE.Vector3(-0.08, 1.14, -0.22),
        new THREE.Vector3(0, 1.24, -0.04),
      ]),
      24,
      0.018,
      12,
      false
    );

    // 4. Coiled Braided Keyboard Cable
    const keyboardCableGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.08, 0.774, 0.14),
        new THREE.Vector3(-0.08, 0.77, 0.04),
        new THREE.Vector3(-0.06, 0.768, -0.06),
        new THREE.Vector3(-0.02, 0.765, -0.22),
      ]),
      24,
      0.004,
      8,
      false
    );

    // 5. Ergonomic task chair pneumatic piston
    const pistonPts = [
      new THREE.Vector2(0.0, 0.08),
      new THREE.Vector2(0.055, 0.08),
      new THREE.Vector2(0.055, 0.14),
      new THREE.Vector2(0.028, 0.16),
      new THREE.Vector2(0.028, 0.45),
      new THREE.Vector2(0.0, 0.45),
    ];
    const pistonGeo = new THREE.LatheGeometry(pistonPts, 20);

    // 6. Stainless Insulated Coffee Tumbler (high-segment Lathe)
    const tumblerPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.032, 0.0),
      new THREE.Vector2(0.037, 0.132),
      new THREE.Vector2(0.0385, 0.145),
      new THREE.Vector2(0.036, 0.16),
      new THREE.Vector2(0.033, 0.164),
      new THREE.Vector2(0.0, 0.164),
    ];
    const tumblerGeo = new THREE.LatheGeometry(tumblerPts, 36);

    // 7. Sculpted architectural desk task lamp arm (positioned cleanly beside monitor)
    const lampArmGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.76, 0.78, -0.22),
        new THREE.Vector3(0.8, 1.15, -0.22),
        new THREE.Vector3(0.75, 1.3, -0.06),
        new THREE.Vector3(0.72, 1.26, 0.06),
      ]),
      24,
      0.011,
      10,
      false
    );

    // Chamfered RoundedBox geometries
    const desktopGeo = new RoundedBoxGeometry(2.05, 0.045, 0.9, 3, 0.008);
    const deskMatGeo = new RoundedBoxGeometry(0.88, 0.004, 0.36, 2, 0.002);
    const towerGeo = new RoundedBoxGeometry(0.22, 0.46, 0.46, 3, 0.012);
    const keyboardGeo = new RoundedBoxGeometry(0.42, 0.015, 0.14, 2, 0.004);
    const mouseGeo = new RoundedBoxGeometry(0.062, 0.024, 0.105, 3, 0.01);
    const seatGeo = new RoundedBoxGeometry(0.46, 0.056, 0.44, 3, 0.016);
    const backrestGeo = new RoundedBoxGeometry(0.42, 0.46, 0.038, 3, 0.014);
    const armrestGeo = new RoundedBoxGeometry(0.072, 0.02, 0.22, 2, 0.006);

    // 8. Machined Aluminum Engineering Pen resting on desk beside dossier
    const penPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.002, 0.014),
      new THREE.Vector2(0.0055, 0.028),
      new THREE.Vector2(0.0055, 0.135),
      new THREE.Vector2(0.0042, 0.145),
      new THREE.Vector2(0.0, 0.145),
    ];
    const penGeo = new THREE.LatheGeometry(penPts, 14);
    penGeo.rotateX(Math.PI / 2);

    return {
      bezelGeo,
      deskLegGeo,
      monitorArmGeo,
      keyboardCableGeo,
      pistonGeo,
      tumblerGeo,
      lampArmGeo,
      desktopGeo,
      deskMatGeo,
      towerGeo,
      keyboardGeo,
      mouseGeo,
      seatGeo,
      backrestGeo,
      armrestGeo,
      penGeo,
    };
  }, []);

  const materials = useMemo(() => {
    const walnutMat = new THREE.MeshStandardMaterial({
      map: textures.walnut.map,
      roughnessMap: textures.walnut.roughnessMap,
      normalMap: textures.walnut.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.44,
      metalness: 0.04,
    });

    const steelMat = new THREE.MeshPhysicalMaterial({
      color: '#2c343e',
      roughnessMap: textures.metal.roughnessMap,
      normalMap: textures.metal.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.34,
      metalness: 0.86,
      anisotropy: 0.65,
    });
    applyMachinedMetalShader(steelMat, 100);

    const satinAluminumMat = new THREE.MeshPhysicalMaterial({
      color: '#c4ced8',
      roughnessMap: textures.metal.roughnessMap,
      normalMap: textures.metal.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.22,
      metalness: 0.92,
      anisotropy: 0.85,
    });
    applyMachinedMetalShader(satinAluminumMat, 150);

    const deskMatMaterial = new THREE.MeshStandardMaterial({
      map: textures.deskMatWeave.map,
      roughnessMap: textures.deskMatWeave.roughnessMap,
      normalMap: textures.deskMatWeave.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.84,
      metalness: 0.02,
    });

    const chairMeshMat = new THREE.MeshStandardMaterial({
      map: textures.chairWeave.map,
      roughnessMap: textures.chairWeave.roughnessMap,
      normalMap: textures.chairWeave.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.78,
      metalness: 0.04,
    });

    const pcTowerFrontMat = new THREE.MeshStandardMaterial({
      map: textures.pcTowerFront,
      roughness: 0.48,
      metalness: 0.55,
    });

    const keycapMat = new THREE.MeshStandardMaterial({
      color: '#11161d',
      roughness: 0.45,
      metalness: 0.15,
    });

    const dossierPageMat = new THREE.MeshStandardMaterial({
      map: textures.dossierPage,
      roughness: 0.88,
    });

    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });

    return {
      walnutMat,
      steelMat,
      satinAluminumMat,
      deskMatMaterial,
      chairMeshMat,
      pcTowerFrontMat,
      keycapMat,
      dossierPageMat,
      contactShadowMat,
    };
  }, [textures]);

  useEffect(() => {
    const dummy = new THREE.Object3D();

    if (keycapsRef.current) {
      let i = 0;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 15; c++) {
          dummy.position.set(-0.26 + c * 0.025, 0.786, 0.19 + r * 0.028);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          keycapsRef.current.setMatrixAt(i++, dummy.matrix);
        }
      }
      keycapsRef.current.instanceMatrix.needsUpdate = true;
      keycapsRef.current.computeBoundingSphere();
    }

    if (chairCastersRef.current) {
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2;
        dummy.position.set(Math.cos(angle) * 0.26, 0.032, Math.sin(angle) * 0.26);
        dummy.rotation.set(0, -angle, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        chairCastersRef.current.setMatrixAt(i, dummy.matrix);
      }
      chairCastersRef.current.instanceMatrix.needsUpdate = true;
      chairCastersRef.current.computeBoundingSphere();
    }
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose());
      Object.values(materials).forEach((m) => m.dispose());
      textures.metal.roughnessMap.dispose();
      textures.metal.normalMap.dispose();
      textures.walnut.map.dispose();
      textures.walnut.roughnessMap.dispose();
      textures.walnut.normalMap.dispose();
      textures.fabric.roughnessMap.dispose();
      textures.fabric.normalMap.dispose();
      textures.chairWeave.map.dispose();
      textures.chairWeave.roughnessMap.dispose();
      textures.chairWeave.normalMap.dispose();
      textures.deskMatWeave.map.dispose();
      textures.deskMatWeave.roughnessMap.dispose();
      textures.deskMatWeave.normalMap.dispose();
      textures.pcTowerFront.dispose();
      textures.screen.dispose();
      textures.dossierPage.dispose();
      textures.contactShadow.dispose();
    };
  }, [geometries, materials, textures]);

  useFrame((_, delta) => {
    const p = progressRef.current;
    const activeGlow = THREE.MathUtils.smoothstep(p, 0.78, 0.93);
    if (monitorScreenMatRef.current) {
      monitorScreenMatRef.current.emissiveIntensity = THREE.MathUtils.damp(
        monitorScreenMatRef.current.emissiveIntensity,
        0.25 + activeGlow * 0.85,
        8,
        delta
      );
    }
    if (monitorLedMatRef.current) {
      monitorLedMatRef.current.emissiveIntensity = THREE.MathUtils.damp(
        monitorLedMatRef.current.emissiveIntensity,
        0.4 + activeGlow * 1.2,
        8,
        delta
      );
    }
  });

  return (
    <group name="WorkstationBay04">
      {/* Engineering Desk anchored at [-0.25, 0, -14.85] */}
      <group position={[-0.25, 0, -14.85]}>
        <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.contactShadowMat}>
          <planeGeometry args={[2.55, 1.35]} />
        </mesh>

        <mesh position={[-0.86, 0, 0]} geometry={geometries.deskLegGeo} material={materials.steelMat} castShadow receiveShadow />
        <mesh position={[0.86, 0, 0]} geometry={geometries.deskLegGeo} material={materials.steelMat} castShadow receiveShadow />
        <mesh position={[0, 0.65, -0.25]} material={materials.steelMat}>
          <boxGeometry args={[1.64, 0.08, 0.1]} />
        </mesh>

        {/* Architectural Walnut Tabletop with Genuine Wood Grain & Normal Map */}
        <mesh position={[0, 0.74, 0]} geometry={geometries.desktopGeo} material={materials.walnutMat} castShadow receiveShadow />

        {/* Matte-Black Woven Neoprene Desk Mat */}
        <mesh position={[0.02, 0.764, 0.17]} geometry={geometries.deskMatGeo} material={materials.deskMatMaterial} receiveShadow />

        {/* Under-Desk Industrial Workstation Tower */}
        <group position={[0.72, 0.24, -0.08]}>
          <mesh geometry={geometries.towerGeo} material={materials.steelMat} castShadow receiveShadow />
          <mesh position={[0, 0, 0.231]} material={materials.pcTowerFrontMat}>
            <planeGeometry args={[0.2, 0.43]} />
          </mesh>
          <mesh position={[0, 0.14, 0.233]}>
            <boxGeometry args={[0.16, 0.008, 0.004]} />
            <meshStandardMaterial color="#315b72" emissive="#315b72" emissiveIntensity={0.85} />
          </mesh>
        </group>

        {/* Articulated Aluminum Gas-Spring Monitor Arm + VESA Bracket + Under-Desk Cable Tray */}
        <mesh position={[0, 0.69, -0.34]} material={materials.steelMat} castShadow>
          <boxGeometry args={[0.92, 0.05, 0.12]} />
        </mesh>
        <mesh position={[0, 0.76, -0.39]} material={materials.steelMat} castShadow>
          <boxGeometry args={[0.11, 0.04, 0.08]} />
        </mesh>
        <mesh geometry={geometries.monitorArmGeo} material={materials.satinAluminumMat} castShadow />
        <mesh position={[0, 1.24, -0.042]} material={materials.steelMat} castShadow>
          <boxGeometry args={[0.14, 0.14, 0.018]} />
        </mesh>

        {/* 32-Inch Engineering Display Monitor + Task Lightbar */}
        <group name="WorkstationMonitorGroup" position={[0, 1.24, 0]}>
          <mesh geometry={geometries.bezelGeo} material={materials.steelMat} castShadow />
          <mesh position={[0, 0.355, 0.025]} material={materials.steelMat} castShadow>
            <boxGeometry args={[0.42, 0.018, 0.028]} />
          </mesh>

          <mesh name="WorkstationMonitorScreen" position={[0, 0, 0.008]}>
            <planeGeometry args={[1.12, 0.63]} />
            <meshStandardMaterial
              ref={monitorScreenMatRef}
              map={textures.screen}
              emissiveMap={textures.screen}
              emissive="#ffffff"
              emissiveIntensity={0.55}
              roughness={0.14}
              metalness={0.05}
            />
          </mesh>

          <mesh position={[0.52, -0.325, 0.008]}>
            <boxGeometry args={[0.024, 0.006, 0.004]} />
            <meshStandardMaterial
              ref={monitorLedMatRef}
              color="#315b72"
              emissive="#315b72"
              emissiveIntensity={0.65}
            />
          </mesh>
        </group>

        {/* Tactile Aluminum Keyboard + Braided Cable + Sculpted Ergonomic Mouse */}
        <mesh position={[-0.08, 0.774, 0.22]} geometry={geometries.keyboardGeo} material={materials.satinAluminumMat} castShadow />
        <instancedMesh
          ref={keycapsRef}
          args={[undefined, materials.keycapMat, 45]}
          castShadow
        >
          <boxGeometry args={[0.018, 0.009, 0.018]} />
        </instancedMesh>
        <mesh geometry={geometries.keyboardCableGeo} material={materials.steelMat} />
        <group position={[0.24, 0.776, 0.22]}>
          <mesh geometry={geometries.mouseGeo} material={materials.steelMat} castShadow />
          <mesh position={[0, 0.012, -0.024]} rotation={[0, 0, Math.PI / 2]} material={materials.satinAluminumMat}>
            <cylinderGeometry args={[0.007, 0.007, 0.006, 12]} />
          </mesh>
        </group>

        {/* Brushed Stainless Insulated Tumbler + Dark Sip Lid */}
        <mesh position={[0.48, 0.764, 0.18]} geometry={geometries.tumblerGeo} material={materials.satinAluminumMat} castShadow />
        <mesh position={[0.48, 0.926, 0.18]} material={materials.steelMat} castShadow>
          <cylinderGeometry args={[0.037, 0.0385, 0.016, 32]} />
        </mesh>

        {/* Architectural Desk Task Lamp */}
        <mesh position={[0.76, 0.77, -0.22]} material={materials.steelMat} castShadow>
          <cylinderGeometry args={[0.09, 0.09, 0.02, 24]} />
        </mesh>
        <mesh geometry={geometries.lampArmGeo} material={materials.satinAluminumMat} castShadow />
        <mesh position={[0.72, 1.26, 0.06]} rotation={[0.25, -0.2, 0]} material={materials.steelMat} castShadow>
          <boxGeometry args={[0.22, 0.025, 0.05]} />
        </mesh>

        {/* Open ISO-17025 MRB Dossier Binder + Stainless Vernier Caliper */}
        <group position={[-0.68, 0.77, 0.14]} rotation={[0, 0.22, 0]}>
          <mesh material={materials.steelMat} castShadow>
            <boxGeometry args={[0.26, 0.018, 0.34]} />
          </mesh>
          <mesh position={[0, 0.011, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.dossierPageMat}>
            <planeGeometry args={[0.21, 0.29]} />
          </mesh>
        </group>
        {/* Detailed Stainless Vernier Caliper with Slider, Thumb Roller & Lock Screw */}
        <group position={[-0.45, 0.768, 0.18]} rotation={[0, -0.45, 0]}>
          <mesh material={materials.satinAluminumMat} castShadow>
            <boxGeometry args={[0.015, 0.005, 0.23]} />
          </mesh>
          <mesh position={[0.02, 0, -0.088]} material={materials.satinAluminumMat}>
            <boxGeometry args={[0.046, 0.005, 0.016]} />
          </mesh>
          <mesh position={[-0.012, 0, -0.092]} material={materials.satinAluminumMat}>
            <boxGeometry args={[0.022, 0.005, 0.01]} />
          </mesh>
          {/* Moving Vernier Slider Carriage + Thumb Roller + Lock Screw */}
          <mesh position={[0.002, 0.002, -0.022]} material={materials.steelMat}>
            <boxGeometry args={[0.024, 0.008, 0.044]} />
          </mesh>
          <mesh position={[0.02, 0, -0.024]} material={materials.satinAluminumMat}>
            <boxGeometry args={[0.046, 0.005, 0.016]} />
          </mesh>
          <mesh position={[-0.012, 0, -0.028]} material={materials.satinAluminumMat}>
            <boxGeometry args={[0.022, 0.005, 0.01]} />
          </mesh>
          <mesh position={[0.014, 0.002, -0.002]} rotation={[0, 0, Math.PI / 2]} material={materials.satinAluminumMat}>
            <cylinderGeometry args={[0.006, 0.006, 0.005, 14]} />
          </mesh>
          <mesh position={[0.002, 0.009, -0.032]} material={materials.satinAluminumMat}>
            <cylinderGeometry args={[0.0035, 0.0035, 0.008, 12]} />
          </mesh>
        </group>
        <mesh position={[-0.36, 0.768, 0.18]} rotation={[0, 0.28, 0]} geometry={geometries.penGeo} material={materials.satinAluminumMat} castShadow />
      </group>

      {/* Ergonomic Multi-Part Mesh Task Chair positioned cleanly aside ([0.95, 0, -13.9]) */}
      <group position={[0.95, 0, -13.9]} rotation={[0, -0.65, 0]}>
        <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.contactShadowMat}>
          <planeGeometry args={[0.95, 0.95]} />
        </mesh>
        <instancedMesh
          ref={chairCastersRef}
          args={[undefined, materials.steelMat, 5]}
          castShadow
        >
          <cylinderGeometry args={[0.032, 0.032, 0.024, 14]} />
        </instancedMesh>
        {[0, 1, 2, 3, 4].map((i) => {
          const angle = (i / 5) * Math.PI * 2;
          return (
            <mesh
              key={i}
              position={[Math.cos(angle) * 0.13, 0.08, Math.sin(angle) * 0.13]}
              rotation={[0, -angle, 0]}
              material={materials.satinAluminumMat}
              castShadow
            >
              <boxGeometry args={[0.27, 0.026, 0.034]} />
            </mesh>
          );
        })}
        <mesh geometry={geometries.pistonGeo} material={materials.steelMat} castShadow />
        <mesh position={[0, 0.47, 0]} geometry={geometries.seatGeo} material={materials.chairMeshMat} castShadow />
        <mesh position={[0, 0.56, -0.22]} material={materials.satinAluminumMat} castShadow>
          <boxGeometry args={[0.06, 0.24, 0.032]} />
        </mesh>
        <mesh position={[0, 0.78, -0.22]} rotation={[-0.12, 0, 0]} geometry={geometries.backrestGeo} material={materials.chairMeshMat} castShadow />
        {[-0.27, 0.27].map((ax, idx) => (
          <group key={idx} position={[ax, 0.56, 0]}>
            <mesh position={[0, -0.04, 0]} material={materials.satinAluminumMat} castShadow>
              <boxGeometry args={[0.028, 0.16, 0.034]} />
            </mesh>
            <mesh position={[0, 0.045, 0.02]} geometry={geometries.armrestGeo} material={materials.steelMat} castShadow />
          </group>
        ))}
      </group>
    </group>
  );
}
