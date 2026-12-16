import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SpatialAnnotation } from '../SpatialAnnotation';
import {
  createAsphaltTextures,
  createBrushedMetalTextures,
  createCeilingTileTextures,
  createCleanroomEnvDisplayTexture,
  createCmmHmiScreenTexture,
  createConcreteWallTextures,
  createContactShadowTexture,
  createDistantBuildingFacadeTexture,
  createExteriorPaverTextures,
  createFloorTileTextures,
  createGraniteTextures,
  createInstrumentSpecPlateTexture,
  createMachinedPlatenTextures,
  createMetalCladdingTextures,
  createPaintedEnamelTextures,
  createRubberTextures,
  createSignagePylonTexture,
  createWoodGrainTextures,
} from '../textures';
import {
  applyArchitecturalSurfaceShader,
  applyCastWrinkleMetalShader,
  applyDiabaseGraniteShader,
  applyEpoxyFloorShader,
  applyMachinedMetalShader,
  createDaylightShaftMaterial,
  createSkyDomeMaterial,
} from '../shaders';

interface LabArchitectureProps {
  progressRef: React.MutableRefObject<number>;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
}

export function LabArchitecture({
  progressRef,
  isSoftwareGl,
  maxAnisotropy,
}: LabArchitectureProps) {
  const [mountCmmTag, setMountCmmTag] = useState(false);
  const [showCmmTag, setShowCmmTag] = useState(false);
  const mountCmmTagRef = useRef(false);
  const showCmmTagRef = useRef(false);

  const outerLeftDoorRef = useRef<THREE.Group>(null);
  const outerRightDoorRef = useRef<THREE.Group>(null);
  const innerLeftDoorRef = useRef<THREE.Group>(null);
  const innerRightDoorRef = useRef<THREE.Group>(null);
  const entryBeaconMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const mullionsRef = useRef<THREE.InstancedMesh>(null);
  const ceilingLightsRef = useRef<THREE.InstancedMesh>(null);
  const ceilingFramesRef = useRef<THREE.InstancedMesh>(null);
  const bollardsRef = useRef<THREE.InstancedMesh>(null);
  const wallSlatsRef = useRef<THREE.InstancedMesh>(null);
  const windowMullionsRef = useRef<THREE.InstancedMesh>(null);
  const hepaGrillesRef = useRef<THREE.InstancedMesh>(null);
  const impellerVanesRef = useRef<THREE.InstancedMesh>(null);
  const glassSpidersRef = useRef<THREE.InstancedMesh>(null);
  const sprinklersRef = useRef<THREE.InstancedMesh>(null);
  const drainGratesRef = useRef<THREE.InstancedMesh>(null);
  const wallColumnsRef = useRef<THREE.InstancedMesh>(null);

  const textures = useMemo(() => {
    return {
      floor: createFloorTileTextures(maxAnisotropy),
      paver: createExteriorPaverTextures(maxAnisotropy),
      asphalt: createAsphaltTextures(maxAnisotropy),
      metalCladding: createMetalCladdingTextures(maxAnisotropy),
      concrete: createConcreteWallTextures(maxAnisotropy),
      ceiling: createCeilingTileTextures(maxAnisotropy),
      granite: createGraniteTextures(maxAnisotropy),
      machinedPlaten: createMachinedPlatenTextures(maxAnisotropy),
      cmmHmi: createCmmHmiScreenTexture(maxAnisotropy),
      cmmSpecPlate: createInstrumentSpecPlateTexture(
        'CMM-03',
        'BRIDGE COORDINATE SYSTEM',
        'MPE 1.8+L/300 µm · RUBY 0.001 mm',
        maxAnisotropy
      ),
      metal: createBrushedMetalTextures(maxAnisotropy),
      enamel: createPaintedEnamelTextures('#dce2df', maxAnisotropy),
      rubber: createRubberTextures(maxAnisotropy),
      oak: createWoodGrainTextures(maxAnisotropy, 'oak'),
      walnut: createWoodGrainTextures(maxAnisotropy, 'walnut'),
      distantFacade: createDistantBuildingFacadeTexture(maxAnisotropy),
      envDisplay: createCleanroomEnvDisplayTexture(maxAnisotropy),
      signagePylon: createSignagePylonTexture(maxAnisotropy),
      contactShadow: createContactShadowTexture(),
    };
  }, [maxAnisotropy]);

  const geometries = useMemo(() => {
    const beamShape = new THREE.Shape();
    beamShape.moveTo(-0.14, -0.22);
    beamShape.lineTo(0.14, -0.22);
    beamShape.lineTo(0.14, -0.17);
    beamShape.lineTo(0.035, -0.15);
    beamShape.lineTo(0.035, 0.15);
    beamShape.lineTo(0.14, 0.17);
    beamShape.lineTo(0.14, 0.22);
    beamShape.lineTo(-0.14, 0.22);
    beamShape.lineTo(-0.14, 0.17);
    beamShape.lineTo(-0.035, 0.15);
    beamShape.lineTo(-0.035, -0.15);
    beamShape.lineTo(-0.14, -0.17);
    beamShape.closePath();

    const roofBeamGeo = new THREE.ExtrudeGeometry(beamShape, {
      depth: 17.2,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    roofBeamGeo.rotateY(Math.PI / 2);
    roofBeamGeo.translate(-8.6, 0, 0);

    const canopyShape = new THREE.Shape();
    canopyShape.moveTo(0, 0);
    canopyShape.lineTo(3.4, 0.14);
    canopyShape.lineTo(3.4, 0.34);
    canopyShape.lineTo(0, 0.44);
    canopyShape.closePath();

    const canopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
      depth: 9.2,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    canopyGeo.rotateY(-Math.PI / 2);
    canopyGeo.translate(4.6, 0, 0);

    const leftTieGeo = new THREE.TubeGeometry(
      new THREE.LineCurve3(
        new THREE.Vector3(-3.8, 5.15, 12.15),
        new THREE.Vector3(-3.8, 4.58, 15.05)
      ),
      4,
      0.018,
      10,
      false
    );
    const rightTieGeo = new THREE.TubeGeometry(
      new THREE.LineCurve3(
        new THREE.Vector3(3.8, 5.15, 12.15),
        new THREE.Vector3(3.8, 4.58, 15.05)
      ),
      4,
      0.018,
      10,
      false
    );

    const bridgeShape = new THREE.Shape();
    bridgeShape.moveTo(-0.18, 0);
    bridgeShape.lineTo(-0.18, 1.56);
    bridgeShape.lineTo(1.76, 1.56);
    bridgeShape.lineTo(1.76, 0);
    bridgeShape.lineTo(1.48, 0);
    bridgeShape.lineTo(1.48, 1.24);
    bridgeShape.lineTo(0.09, 1.24);
    bridgeShape.lineTo(0.09, 0);
    bridgeShape.closePath();

    const cmmBridgeGeo = new THREE.ExtrudeGeometry(bridgeShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 3,
    });
    cmmBridgeGeo.translate(-0.78, 0, -0.17);

    const dragChainGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.72, 2.25, 0.22),
        new THREE.Vector3(-0.55, 2.52, 0.22),
        new THREE.Vector3(-0.12, 2.48, 0.22),
        new THREE.Vector3(0.08, 2.22, 0.18),
      ]),
      24,
      0.024,
      8,
      false
    );

    const footPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.115, 0.0),
      new THREE.Vector2(0.115, 0.07),
      new THREE.Vector2(0.088, 0.11),
      new THREE.Vector2(0.102, 0.17),
      new THREE.Vector2(0.086, 0.23),
      new THREE.Vector2(0.102, 0.29),
      new THREE.Vector2(0.068, 0.37),
      new THREE.Vector2(0.082, 0.56),
      new THREE.Vector2(0.0, 0.56),
    ];
    const isolationFootGeo = new THREE.LatheGeometry(footPts, 28);

    const probePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.062, 0.0),
      new THREE.Vector2(0.062, -0.04),
      new THREE.Vector2(0.056, -0.045),
      new THREE.Vector2(0.056, -0.14),
      new THREE.Vector2(0.048, -0.15),
      new THREE.Vector2(0.048, -0.19),
      new THREE.Vector2(0.036, -0.21),
      new THREE.Vector2(0.036, -0.34),
      new THREE.Vector2(0.046, -0.355),
      new THREE.Vector2(0.046, -0.43),
      new THREE.Vector2(0.024, -0.46),
      new THREE.Vector2(0.011, -0.485),
      new THREE.Vector2(0.007, -0.59),
      new THREE.Vector2(0.0, -0.59),
    ];
    const probeGeo = new THREE.LatheGeometry(probePts, 44);

    // Curved Machined Turbine Impeller Blade for CMM-03 Rotary Fixture
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, 0);
    bladeShape.quadraticCurveTo(0.048, 0.018, 0.092, 0.01);
    bladeShape.lineTo(0.092, -0.004);
    bladeShape.quadraticCurveTo(0.048, 0.004, 0, -0.012);
    bladeShape.closePath();
    const impellerBladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.046,
      bevelEnabled: true,
      bevelThickness: 0.0025,
      bevelSize: 0.0025,
      bevelSegments: 2,
    });
    impellerBladeGeo.rotateX(Math.PI / 2);
    impellerBladeGeo.translate(-0.045, 0.023, 0);

    const bellowsPts: THREE.Vector2[] = [new THREE.Vector2(0.0, 0.0)];
    for (let i = 0; i < 10; i++) {
      const y = i * 0.045;
      bellowsPts.push(new THREE.Vector2(0.058, y));
      bellowsPts.push(new THREE.Vector2(0.074, y + 0.022));
    }
    bellowsPts.push(new THREE.Vector2(0.058, 0.45));
    bellowsPts.push(new THREE.Vector2(0.0, 0.45));
    const wayBellowsGeo = new THREE.LatheGeometry(bellowsPts, 12);
    wayBellowsGeo.rotateZ(Math.PI / 2);

    const frlPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.036, 0.0),
      new THREE.Vector2(0.036, 0.11),
      new THREE.Vector2(0.044, 0.125),
      new THREE.Vector2(0.044, 0.165),
      new THREE.Vector2(0.028, 0.18),
      new THREE.Vector2(0.028, 0.22),
      new THREE.Vector2(0.0, 0.22),
    ];
    const frlGeo = new THREE.LatheGeometry(frlPts, 20);

    const hvacDuctGeo = new THREE.TubeGeometry(
      new THREE.LineCurve3(
        new THREE.Vector3(5.6, 4.75, 9.5),
        new THREE.Vector3(5.6, 4.75, -17.5)
      ),
      8,
      0.24,
      20,
      false
    );

    const conduit1Geo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(8.28, 5.2, -1.2),
        new THREE.Vector3(8.28, 1.35, -1.2),
      ]),
      8,
      0.016,
      10,
      false
    );
    const conduit2Geo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(8.28, 5.2, -8.4),
        new THREE.Vector3(8.28, 1.35, -8.4),
      ]),
      8,
      0.016,
      10,
      false
    );

    // Chamfered architectural geometries
    const cmmBedGeo = new RoundedBoxGeometry(2.1, 0.24, 2.2, 3, 0.016);
    const pylonBodyGeo = new RoundedBoxGeometry(0.88, 2.28, 0.18, 3, 0.018);
    const plinthGeo = new RoundedBoxGeometry(1.4, 0.44, 6.4, 2, 0.018);
    const cabinetShellGeo = new RoundedBoxGeometry(0.75, 2.1, 2.4, 2, 0.015);
    const facadeWingGeo = new RoundedBoxGeometry(6.8, 5.4, 0.46, 2, 0.015);

    return {
      roofBeamGeo,
      canopyGeo,
      leftTieGeo,
      rightTieGeo,
      cmmBridgeGeo,
      dragChainGeo,
      isolationFootGeo,
      probeGeo,
      impellerBladeGeo,
      wayBellowsGeo,
      frlGeo,
      hvacDuctGeo,
      conduit1Geo,
      conduit2Geo,
      cmmBedGeo,
      pylonBodyGeo,
      plinthGeo,
      cabinetShellGeo,
      facadeWingGeo,
    };
  }, []);

  const materials = useMemo(() => {
    const floorMat = new THREE.MeshStandardMaterial({
      map: textures.floor.map,
      roughnessMap: textures.floor.roughnessMap,
      normalMap: textures.floor.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.42,
      metalness: 0.08,
    });
    applyEpoxyFloorShader(floorMat);

    const paverMat = new THREE.MeshStandardMaterial({
      map: textures.paver.map,
      roughnessMap: textures.paver.roughnessMap,
      normalMap: textures.paver.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.85,
      metalness: 0.02,
    });

    const asphaltMat = new THREE.MeshStandardMaterial({
      map: textures.asphalt.map,
      roughnessMap: textures.asphalt.roughnessMap,
      normalMap: textures.asphalt.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.9,
      metalness: 0.02,
    });

    const claddingMat = new THREE.MeshPhysicalMaterial({
      map: textures.metalCladding.map,
      roughnessMap: textures.metalCladding.roughnessMap,
      normalMap: textures.metalCladding.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.36,
      metalness: 0.72,
      anisotropy: 0.55,
    });

    const concreteMat = new THREE.MeshStandardMaterial({
      map: textures.concrete.map,
      roughnessMap: textures.concrete.roughnessMap,
      normalMap: textures.concrete.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.88,
      metalness: 0.03,
    });

    const ceilingMat = new THREE.MeshStandardMaterial({
      color: '#dfe4e2',
      map: textures.ceiling.map,
      roughnessMap: textures.ceiling.roughnessMap,
      normalMap: textures.ceiling.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.9,
      metalness: 0.04,
    });
    applyArchitecturalSurfaceShader(ceilingMat);

    const darkAnodizedMat = new THREE.MeshPhysicalMaterial({
      color: '#2d353e',
      roughnessMap: textures.metal.roughnessMap,
      normalMap: textures.metal.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.34,
      metalness: 0.86,
      anisotropy: 0.65,
    });
    applyMachinedMetalShader(darkAnodizedMat, 95);

    const brushedSteelMat = new THREE.MeshPhysicalMaterial({
      color: '#b8c2cd',
      roughnessMap: textures.metal.roughnessMap,
      normalMap: textures.metal.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.24,
      metalness: 0.92,
      anisotropy: 0.8,
    });
    applyMachinedMetalShader(brushedSteelMat, 145);

    const aerospaceEnamelMat = new THREE.MeshPhysicalMaterial({
      map: textures.enamel.map,
      roughnessMap: textures.enamel.roughnessMap,
      normalMap: textures.enamel.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.28,
      metalness: 0.16,
      clearcoat: 0.55,
      clearcoatRoughness: 0.18,
    });

    const rubberBellowsMat = new THREE.MeshStandardMaterial({
      map: textures.rubber.map,
      roughnessMap: textures.rubber.roughnessMap,
      normalMap: textures.rubber.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.78,
      metalness: 0.05,
    });

    const castWrinkleMat = new THREE.MeshStandardMaterial({
      color: '#202630',
      roughness: 0.55,
      metalness: 0.35,
    });
    applyCastWrinkleMetalShader(castWrinkleMat);

    const graniteMat = new THREE.MeshStandardMaterial({
      map: textures.granite.map,
      roughnessMap: textures.granite.roughnessMap,
      normalMap: textures.granite.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.2,
      metalness: 0.14,
    });
    applyDiabaseGraniteShader(graniteMat);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#d2e2ef',
      roughness: 0.05,
      metalness: 0.0,
      transmission: isSoftwareGl ? 0 : 0.86,
      transparent: true,
      opacity: isSoftwareGl ? 0.24 : 1.0,
      ior: 1.52,
      thickness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      depthWrite: false,
    });

    const rubyStylusMat = new THREE.MeshPhysicalMaterial({
      color: '#dc2626',
      emissive: '#7f1d1d',
      emissiveIntensity: 0.35,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
    });

    const fireRedMat = new THREE.MeshPhysicalMaterial({
      color: '#991b1b',
      roughness: 0.24,
      metalness: 0.2,
      clearcoat: 0.75,
    });

    const ceramicMasterMat = new THREE.MeshPhysicalMaterial({
      color: '#eef2f6',
      roughness: 0.12,
      metalness: 0.05,
      clearcoat: 0.9,
    });

    const machinedPlatenMat = new THREE.MeshPhysicalMaterial({
      map: textures.machinedPlaten.map,
      roughnessMap: textures.machinedPlaten.roughnessMap,
      normalMap: textures.machinedPlaten.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.28,
      metalness: 0.86,
      anisotropy: 0.65,
    });

    const cmmHmiMat = new THREE.MeshStandardMaterial({
      map: textures.cmmHmi,
      emissiveMap: textures.cmmHmi,
      emissive: '#ffffff',
      emissiveIntensity: 0.65,
      roughness: 0.22,
      metalness: 0.08,
    });

    const cmmSpecPlateMat = new THREE.MeshStandardMaterial({
      map: textures.cmmSpecPlate,
      roughness: 0.34,
      metalness: 0.7,
    });

    const amberElastomerMat = new THREE.MeshStandardMaterial({
      color: '#c48622',
      roughness: 0.64,
      metalness: 0.06,
    });

    const luminaireEmissiveMat = new THREE.MeshStandardMaterial({
      color: '#fff7ea',
      emissive: '#fff2db',
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });

    const warmTimberMat = new THREE.MeshStandardMaterial({
      map: textures.oak.map,
      roughnessMap: textures.oak.roughnessMap,
      normalMap: textures.oak.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.65,
      metalness: 0.03,
    });

    const walnutBoxMat = new THREE.MeshStandardMaterial({
      map: textures.walnut.map,
      roughnessMap: textures.walnut.roughnessMap,
      normalMap: textures.walnut.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.5,
      metalness: 0.04,
    });

    const envDisplayMat = new THREE.MeshStandardMaterial({
      map: textures.envDisplay,
      emissiveMap: textures.envDisplay,
      emissive: '#ffffff',
      emissiveIntensity: 0.68,
      roughness: 0.18,
    });

    const signagePylonMat = new THREE.MeshStandardMaterial({
      map: textures.signagePylon,
      roughness: 0.42,
      metalness: 0.52,
    });

    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });

    const distantCampusMat = new THREE.MeshStandardMaterial({
      map: textures.distantFacade,
      roughness: 0.55,
      metalness: 0.35,
    });

    const safetyStripeMat = new THREE.MeshStandardMaterial({
      color: '#6f7e86',
      roughnessMap: textures.metal.roughnessMap,
      normalMap: textures.metal.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.68,
      metalness: 0.04,
    });

    const shaftMat = createDaylightShaftMaterial();
    const skyDomeMat = createSkyDomeMaterial();

    return {
      floorMat,
      paverMat,
      asphaltMat,
      claddingMat,
      concreteMat,
      ceilingMat,
      darkAnodizedMat,
      brushedSteelMat,
      aerospaceEnamelMat,
      rubberBellowsMat,
      castWrinkleMat,
      graniteMat,
      glassMat,
      rubyStylusMat,
      fireRedMat,
      ceramicMasterMat,
      machinedPlatenMat,
      cmmHmiMat,
      cmmSpecPlateMat,
      amberElastomerMat,
      luminaireEmissiveMat,
      warmTimberMat,
      walnutBoxMat,
      envDisplayMat,
      signagePylonMat,
      contactShadowMat,
      distantCampusMat,
      safetyStripeMat,
      shaftMat,
      skyDomeMat,
    };
  }, [isSoftwareGl, textures]);

  useEffect(() => {
    const dummy = new THREE.Object3D();

    if (mullionsRef.current) {
      const xOffsets = [-8.4, -6.0, -3.6, -1.65, 1.65, 3.6, 6.0, 8.4];
      xOffsets.forEach((x, idx) => {
        dummy.position.set(x, 2.7, 12.0);
        dummy.scale.set(1, 1, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        mullionsRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      mullionsRef.current.instanceMatrix.needsUpdate = true;
      mullionsRef.current.computeBoundingSphere();
    }

    if (windowMullionsRef.current) {
      const zOffsets = [9.5, 6.0, 2.5, -1.0, -4.5, -8.0, -11.5, -15.0, -18.2];
      zOffsets.forEach((z, idx) => {
        dummy.position.set(-8.5, 2.7, z);
        dummy.scale.set(1, 1, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        windowMullionsRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      windowMullionsRef.current.instanceMatrix.needsUpdate = true;
      windowMullionsRef.current.computeBoundingSphere();
    }

    if (ceilingLightsRef.current && ceilingFramesRef.current) {
      let i = 0;
      const zRows = [7.5, 2.5, -2.5, -6.5, -10.5, -14.8];
      const xCols = [-3.6, 3.6];
      for (const z of zRows) {
        for (const x of xCols) {
          dummy.position.set(x, 5.34, z);
          dummy.scale.set(1, 1, 1);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          ceilingLightsRef.current.setMatrixAt(i, dummy.matrix);
          dummy.position.set(x, 5.35, z);
          dummy.updateMatrix();
          ceilingFramesRef.current.setMatrixAt(i, dummy.matrix);
          i++;
        }
      }
      ceilingLightsRef.current.instanceMatrix.needsUpdate = true;
      ceilingLightsRef.current.computeBoundingSphere();
      ceilingFramesRef.current.instanceMatrix.needsUpdate = true;
      ceilingFramesRef.current.computeBoundingSphere();
    }

    if (hepaGrillesRef.current) {
      const zs = [5.0, 0.0, -5.75, -11.0];
      zs.forEach((z, idx) => {
        dummy.position.set(0, 5.34, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        hepaGrillesRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      hepaGrillesRef.current.instanceMatrix.needsUpdate = true;
      hepaGrillesRef.current.computeBoundingSphere();
    }

    if (bollardsRef.current) {
      const coords = [
        [-4.2, 16.5],
        [-2.2, 16.5],
        [2.2, 16.5],
        [4.2, 16.5],
        [-4.2, 22.0],
        [4.2, 22.0],
      ];
      coords.forEach(([x, z], idx) => {
        dummy.position.set(x, 0.45, z);
        dummy.scale.set(1, 1, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        bollardsRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      bollardsRef.current.instanceMatrix.needsUpdate = true;
      bollardsRef.current.computeBoundingSphere();
    }

    if (wallSlatsRef.current) {
      for (let i = 0; i < 42; i++) {
        const z = 8.4 - i * 0.62;
        dummy.position.set(8.35, 2.7, z);
        dummy.scale.set(1, 1, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        wallSlatsRef.current.setMatrixAt(i, dummy.matrix);
      }
      wallSlatsRef.current.instanceMatrix.needsUpdate = true;
      wallSlatsRef.current.computeBoundingSphere();
    }

    if (impellerVanesRef.current) {
      for (let i = 0; i < 9; i++) {
        const angle = (i / 9) * Math.PI * 2;
        dummy.position.set(Math.cos(angle) * 0.13, 0, Math.sin(angle) * 0.13);
        dummy.rotation.set(0, -angle + 0.35, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        impellerVanesRef.current.setMatrixAt(i, dummy.matrix);
      }
      impellerVanesRef.current.instanceMatrix.needsUpdate = true;
      impellerVanesRef.current.computeBoundingSphere();
    }

    if (glassSpidersRef.current) {
      const pts: [number, number, number][] = [
        [-3.6, 2.55, 12.04],
        [-6.0, 2.55, 12.04],
        [3.6, 2.55, 12.04],
        [6.0, 2.55, 12.04],
        [-3.6, 2.55, 9.42],
        [3.6, 2.55, 9.42],
        [-3.6, 2.55, -13.18],
        [3.6, 2.55, -13.18],
      ];
      pts.forEach(([x, y, z], idx) => {
        dummy.position.set(x, y, z);
        dummy.rotation.set(Math.PI / 2, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        glassSpidersRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      glassSpidersRef.current.instanceMatrix.needsUpdate = true;
      glassSpidersRef.current.computeBoundingSphere();
    }

    if (sprinklersRef.current) {
      const zs = [6.0, 0.0, -6.0, -12.0];
      let i = 0;
      for (const z of zs) {
        for (const x of [-2.4, 2.4]) {
          dummy.position.set(x, 5.32, z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          sprinklersRef.current.setMatrixAt(i++, dummy.matrix);
        }
      }
      sprinklersRef.current.instanceMatrix.needsUpdate = true;
      sprinklersRef.current.computeBoundingSphere();
    }

    // Trench drain grates across concrete walkway (Z = 14.2)
    if (drainGratesRef.current) {
      for (let i = 0; i < 18; i++) {
        dummy.position.set(-4.25 + i * 0.5, 0.002, 14.2);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        drainGratesRef.current.setMatrixAt(i, dummy.matrix);
      }
      drainGratesRef.current.instanceMatrix.needsUpdate = true;
      drainGratesRef.current.computeBoundingSphere();
    }

    // Interior vertical steel H-columns along right & back corners
    if (wallColumnsRef.current) {
      const cols: [number, number][] = [
        [8.25, 6.0],
        [8.25, -2.0],
        [8.25, -10.0],
        [8.25, -17.5],
      ];
      cols.forEach(([x, z], idx) => {
        dummy.position.set(x, 2.7, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        wallColumnsRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      wallColumnsRef.current.instanceMatrix.needsUpdate = true;
      wallColumnsRef.current.computeBoundingSphere();
    }
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose());
      Object.values(materials).forEach((m) => m.dispose());
      textures.floor.map.dispose();
      textures.floor.roughnessMap.dispose();
      textures.floor.normalMap.dispose();
      textures.paver.map.dispose();
      textures.paver.roughnessMap.dispose();
      textures.paver.normalMap.dispose();
      textures.asphalt.map.dispose();
      textures.asphalt.roughnessMap.dispose();
      textures.asphalt.normalMap.dispose();
      textures.metalCladding.map.dispose();
      textures.metalCladding.roughnessMap.dispose();
      textures.metalCladding.normalMap.dispose();
      textures.concrete.map.dispose();
      textures.concrete.roughnessMap.dispose();
      textures.concrete.normalMap.dispose();
      textures.ceiling.map.dispose();
      textures.ceiling.roughnessMap.dispose();
      textures.ceiling.normalMap.dispose();
      textures.granite.map.dispose();
      textures.granite.roughnessMap.dispose();
      textures.granite.normalMap.dispose();
      textures.machinedPlaten.map.dispose();
      textures.machinedPlaten.roughnessMap.dispose();
      textures.machinedPlaten.normalMap.dispose();
      textures.cmmHmi.dispose();
      textures.cmmSpecPlate.dispose();
      textures.metal.roughnessMap.dispose();
      textures.metal.normalMap.dispose();
      textures.enamel.map.dispose();
      textures.enamel.roughnessMap.dispose();
      textures.enamel.normalMap.dispose();
      textures.rubber.map.dispose();
      textures.rubber.roughnessMap.dispose();
      textures.rubber.normalMap.dispose();
      textures.oak.map.dispose();
      textures.oak.roughnessMap.dispose();
      textures.oak.normalMap.dispose();
      textures.walnut.map.dispose();
      textures.walnut.roughnessMap.dispose();
      textures.walnut.normalMap.dispose();
      textures.distantFacade.dispose();
      textures.envDisplay.dispose();
      textures.signagePylon.dispose();
      textures.contactShadow.dispose();
    };
  }, [geometries, materials, textures]);

  useFrame((_, delta) => {
    const p = progressRef.current;

    const cmmMounted = p >= 0.185 && p <= 0.385;
    if (cmmMounted !== mountCmmTagRef.current) {
      mountCmmTagRef.current = cmmMounted;
      setMountCmmTag(cmmMounted);
    }

    const cmmVisible = p >= 0.215 && p <= 0.345;
    if (cmmVisible !== showCmmTagRef.current) {
      showCmmTagRef.current = cmmVisible;
      setShowCmmTag(cmmVisible);
    }

    const outerOpen = THREE.MathUtils.smoothstep(p, 0.075, 0.165);
    const outerOffset = outerOpen * 1.45;
    if (outerLeftDoorRef.current && outerRightDoorRef.current) {
      outerLeftDoorRef.current.position.x = THREE.MathUtils.damp(
        outerLeftDoorRef.current.position.x,
        -0.82 - outerOffset,
        9,
        delta
      );
      outerRightDoorRef.current.position.x = THREE.MathUtils.damp(
        outerRightDoorRef.current.position.x,
        0.82 + outerOffset,
        9,
        delta
      );
    }

    const innerOpen = THREE.MathUtils.smoothstep(p, 0.13, 0.22);
    const innerOffset = innerOpen * 1.45;
    if (innerLeftDoorRef.current && innerRightDoorRef.current) {
      innerLeftDoorRef.current.position.x = THREE.MathUtils.damp(
        innerLeftDoorRef.current.position.x,
        -0.82 - innerOffset,
        9,
        delta
      );
      innerRightDoorRef.current.position.x = THREE.MathUtils.damp(
        innerRightDoorRef.current.position.x,
        0.82 + innerOffset,
        9,
        delta
      );
    }

    if (entryBeaconMatRef.current) {
      const glow = 0.72 + outerOpen * 0.95;
      entryBeaconMatRef.current.emissiveIntensity = THREE.MathUtils.damp(
        entryBeaconMatRef.current.emissiveIntensity,
        glow,
        8,
        delta
      );
    }
  });

  const roofBeamZs = [10.0, 6.0, 2.0, -2.0, -6.0, -10.0, -14.0, -17.5];

  return (
    <group name="LabArchitecture">
      {/* Realistic Early-Morning Atmospheric Sky Dome */}
      <mesh material={materials.skyDomeMat} renderOrder={-10}>
        <sphereGeometry args={[95, 32, 20]} />
      </mesh>

      {/* Distant Multi-Story Glazed Industrial Campus Buildings */}
      <group>
        <mesh position={[-28, 4.8, 6]} material={materials.distantCampusMat}>
          <boxGeometry args={[10, 9.6, 24]} />
        </mesh>
        <mesh position={[-28, 10.1, 2]} material={materials.darkAnodizedMat}>
          <boxGeometry args={[4.2, 1.1, 6.5]} />
        </mesh>
        <mesh position={[-26, 4.2, -18]} material={materials.distantCampusMat}>
          <boxGeometry args={[8, 8.4, 16]} />
        </mesh>
        <mesh position={[24, 5.2, 26]} material={materials.distantCampusMat}>
          <boxGeometry args={[12, 10.4, 22]} />
        </mesh>
        <mesh position={[-24, 5.4, 34]} material={materials.distantCampusMat}>
          <boxGeometry args={[14, 10.8, 18]} />
        </mesh>
      </group>

      {/* Exterior Asphalt Drive Apron + Brushed Concrete Entry Walkway */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.025, 38]}
        receiveShadow
        material={materials.asphaltMat}
      >
        <planeGeometry args={[96, 62]} />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.008, 23]}
        receiveShadow
        material={materials.paverMat}
      >
        <planeGeometry args={[9.4, 22]} />
      </mesh>
      {/* Crisp Painted Pedestrian Walkway Lines + Stainless Trench Drain */}
      {[-4.65, 4.65].map((sx, idx) => (
        <mesh key={idx} position={[sx, -0.003, 23]} rotation={[-Math.PI / 2, 0, 0]} material={materials.safetyStripeMat}>
          <planeGeometry args={[0.12, 22]} />
        </mesh>
      ))}
      <instancedMesh ref={drainGratesRef} args={[undefined, materials.brushedSteelMat, 18]} receiveShadow>
        <boxGeometry args={[0.42, 0.012, 0.28]} />
      </instancedMesh>

      {/* Architectural Concrete Plinths & Stainless Handrails flanking Approach Walkway */}
      {[-5.4, 5.4].map((px, idx) => (
        <group key={idx} position={[px, 0, 18.5]}>
          <mesh position={[0, 0.22, 0]} geometry={geometries.plinthGeo} material={materials.concreteMat} castShadow receiveShadow />
          <mesh position={[0, 0.46, 0]} material={materials.darkAnodizedMat}>
            <boxGeometry args={[1.46, 0.04, 6.46]} />
          </mesh>
          {[-2.6, 0, 2.6].map((rz, rIdx) => (
            <mesh key={rIdx} position={[px < 0 ? 0.56 : -0.56, 0.78, rz]} material={materials.brushedSteelMat} castShadow>
              <cylinderGeometry args={[0.022, 0.022, 0.68, 12]} />
            </mesh>
          ))}
          <mesh
            position={[px < 0 ? 0.56 : -0.56, 1.12, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            material={materials.brushedSteelMat}
            castShadow
          >
            <cylinderGeometry args={[0.024, 0.024, 5.4, 14]} />
          </mesh>
        </group>
      ))}

      {/* Architectural Facility Monolith Signage Pylon (Left Courtyard) */}
      <group position={[-3.25, 0, 17.2]} rotation={[0, 0.28, 0]}>
        <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.contactShadowMat}>
          <planeGeometry args={[1.65, 0.85]} />
        </mesh>
        <mesh position={[0, 0.09, 0]} material={materials.concreteMat} castShadow receiveShadow>
          <boxGeometry args={[1.05, 0.18, 0.34]} />
        </mesh>
        <mesh position={[0, 1.32, 0]} geometry={geometries.pylonBodyGeo} material={materials.darkAnodizedMat} castShadow receiveShadow />
        <mesh position={[0, 1.32, 0.092]} material={materials.signagePylonMat}>
          <planeGeometry args={[0.82, 2.18]} />
        </mesh>
      </group>

      {/* Exterior Card-Reader Security Badge Pedestal beside Airlock Entry */}
      <group position={[2.05, 0, 13.4]}>
        <mesh position={[0, 0.58, 0]} material={materials.darkAnodizedMat} castShadow>
          <boxGeometry args={[0.1, 1.16, 0.1]} />
        </mesh>
        <mesh position={[0, 1.16, 0.055]} rotation={[-0.35, 0, 0]} material={materials.brushedSteelMat}>
          <boxGeometry args={[0.12, 0.16, 0.02]} />
        </mesh>
        <mesh position={[0, 1.16, 0.068]} rotation={[-0.35, 0, 0]}>
          <planeGeometry args={[0.06, 0.015]} />
          <meshStandardMaterial color="#347253" emissive="#347253" emissiveIntensity={0.85} />
        </mesh>
      </group>

      {/* Low Exterior Perimeter Architectural Curbs */}
      <mesh position={[-12, 0.18, 22]} receiveShadow castShadow material={materials.concreteMat}>
        <boxGeometry args={[0.5, 0.4, 24]} />
      </mesh>
      <mesh position={[12, 0.18, 22]} receiveShadow castShadow material={materials.concreteMat}>
        <boxGeometry args={[0.5, 0.4, 24]} />
      </mesh>

      {/* Instanced Brushed Steel Exterior Bollards */}
      <instancedMesh
        ref={bollardsRef}
        args={[undefined, undefined, 6]}
        castShadow
        receiveShadow
        material={materials.brushedSteelMat}
      >
        <cylinderGeometry args={[0.085, 0.095, 0.9, 18]} />
      </instancedMesh>

      {/* Brushed Steel Entry Threshold Grating Mat (Z = 12.8) */}
      <mesh position={[0, 0.004, 12.8]} rotation={[-Math.PI / 2, 0, 0]} material={materials.darkAnodizedMat} receiveShadow>
        <planeGeometry args={[3.2, 1.3]} />
      </mesh>

      {/* Cantilevered Entrance Canopy + Tension Tie-Rods */}
      <mesh
        position={[0, 4.35, 12.0]}
        geometry={geometries.canopyGeo}
        material={materials.darkAnodizedMat}
        castShadow
        receiveShadow
      />
      <mesh geometry={geometries.leftTieGeo} material={materials.brushedSteelMat} castShadow />
      <mesh geometry={geometries.rightTieGeo} material={materials.brushedSteelMat} castShadow />
      <mesh position={[0, 4.33, 13.5]} material={materials.warmTimberMat} receiveShadow>
        <boxGeometry args={[8.8, 0.04, 2.8]} />
      </mesh>
      <mesh position={[0, 4.29, 12.45]}>
        <boxGeometry args={[3.4, 0.03, 0.14]} />
        <meshStandardMaterial
          ref={entryBeaconMatRef}
          color="#fff6e6"
          emissive="#ffedd5"
          emissiveIntensity={1.0}
        />
      </mesh>

      {/* Exterior Facade: Dark Anodized Rainscreen Wings, Precast Parapet, Brushed Roof Coping & Rooftop HVAC */}
      <mesh position={[-5.1, 2.7, 12.0]} geometry={geometries.facadeWingGeo} castShadow receiveShadow material={materials.claddingMat} />
      <mesh position={[5.1, 2.7, 12.0]} geometry={geometries.facadeWingGeo} castShadow receiveShadow material={materials.claddingMat} />
      <mesh position={[0, 4.7, 12.0]} castShadow receiveShadow material={materials.concreteMat}>
        <boxGeometry args={[17.4, 1.4, 0.48]} />
      </mesh>
      <mesh position={[0, 5.44, 12.0]} material={materials.brushedSteelMat} castShadow>
        <boxGeometry args={[17.6, 0.12, 0.56]} />
      </mesh>
      {/* Rooftop Mechanical Louvered Chiller Penthouse */}
      <mesh position={[4.2, 6.2, 6.0]} material={materials.claddingMat} castShadow>
        <boxGeometry args={[5.2, 1.4, 4.2]} />
      </mesh>

      {/* Front Glass Curtain Wall Glazing & Horizontal Transoms */}
      <mesh position={[-5.1, 2.0, 12.02]} material={materials.glassMat} renderOrder={2}>
        <boxGeometry args={[6.6, 3.9, 0.03]} />
      </mesh>
      <mesh position={[5.1, 2.0, 12.02]} material={materials.glassMat} renderOrder={2}>
        <boxGeometry args={[6.6, 3.9, 0.03]} />
      </mesh>
      <mesh position={[-5.1, 2.55, 12.04]} material={materials.darkAnodizedMat}>
        <boxGeometry args={[6.8, 0.08, 0.14]} />
      </mesh>
      <mesh position={[5.1, 2.55, 12.04]} material={materials.darkAnodizedMat}>
        <boxGeometry args={[6.8, 0.08, 0.14]} />
      </mesh>

      {/* Instanced Front Facade Mullions */}
      <instancedMesh
        ref={mullionsRef}
        args={[undefined, undefined, 8]}
        castShadow
        receiveShadow
        material={materials.darkAnodizedMat}
      >
        <boxGeometry args={[0.14, 5.4, 0.24]} />
      </instancedMesh>

      {/* Instanced Brushed Stainless Glass Spider Clamps */}
      <instancedMesh
        ref={glassSpidersRef}
        args={[undefined, undefined, 8]}
        material={materials.brushedSteelMat}
      >
        <cylinderGeometry args={[0.048, 0.048, 0.045, 16]} />
      </instancedMesh>

      {/* Outer Animated Sliding Glass Doors (Z = 12.0) */}
      <group position={[0, 0, 12.0]}>
        <group ref={outerLeftDoorRef} position={[-0.82, 1.85, 0]}>
          <mesh material={materials.glassMat} renderOrder={3}>
            <boxGeometry args={[1.6, 3.65, 0.03]} />
          </mesh>
          <mesh position={[0, -1.78, 0]} material={materials.darkAnodizedMat}>
            <boxGeometry args={[1.64, 0.1, 0.08]} />
          </mesh>
          <mesh position={[0.68, -0.2, 0.04]} material={materials.brushedSteelMat}>
            <cylinderGeometry args={[0.018, 0.018, 1.2, 12]} />
          </mesh>
        </group>

        <group ref={outerRightDoorRef} position={[0.82, 1.85, 0]}>
          <mesh material={materials.glassMat} renderOrder={3}>
            <boxGeometry args={[1.6, 3.65, 0.03]} />
          </mesh>
          <mesh position={[0, -1.78, 0]} material={materials.darkAnodizedMat}>
            <boxGeometry args={[1.64, 0.1, 0.08]} />
          </mesh>
          <mesh position={[-0.68, -0.2, 0.04]} material={materials.brushedSteelMat}>
            <cylinderGeometry args={[0.018, 0.018, 1.2, 12]} />
          </mesh>
        </group>
      </group>

      {/* Inner Vestibule Sliding Glass Airlock Doors (Z = 9.4) */}
      <group position={[0, 0, 9.4]}>
        <mesh position={[-5.1, 2.7, 0]} material={materials.glassMat} renderOrder={2}>
          <boxGeometry args={[6.8, 5.3, 0.03]} />
        </mesh>
        <mesh position={[5.1, 2.7, 0]} material={materials.glassMat} renderOrder={2}>
          <boxGeometry args={[6.8, 5.3, 0.03]} />
        </mesh>
        <mesh position={[0, 4.5, 0]} material={materials.darkAnodizedMat}>
          <boxGeometry args={[3.4, 1.6, 0.14]} />
        </mesh>

        <group ref={innerLeftDoorRef} position={[-0.82, 1.85, 0]}>
          <mesh material={materials.glassMat} renderOrder={3}>
            <boxGeometry args={[1.6, 3.65, 0.03]} />
          </mesh>
          <mesh position={[0, -1.78, 0]} material={materials.darkAnodizedMat}>
            <boxGeometry args={[1.64, 0.1, 0.08]} />
          </mesh>
        </group>

        <group ref={innerRightDoorRef} position={[0.82, 1.85, 0]}>
          <mesh material={materials.glassMat} renderOrder={3}>
            <boxGeometry args={[1.6, 3.65, 0.03]} />
          </mesh>
          <mesh position={[0, -1.78, 0]} material={materials.darkAnodizedMat}>
            <boxGeometry args={[1.64, 0.1, 0.08]} />
          </mesh>
        </group>
      </group>

      {/* Main Cleanroom Epoxy Concrete Floor Slab */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.0, -3.5]}
        receiveShadow
        material={materials.floorMat}
      >
        <planeGeometry args={[17.4, 31.2]} />
      </mesh>

      {/* Subtle Bay 02 Calibration Perimeter Floor Ring + Safety Zone Striping */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, -5.75]} receiveShadow>
        <ringGeometry args={[2.15, 2.21, 56]} />
        <meshStandardMaterial
          color="#315b72"
          roughness={0.55}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[3.7, 0.012, 2.2]} receiveShadow>
        <ringGeometry args={[1.95, 1.99, 4]} />
        <meshStandardMaterial color="#959d97" roughness={0.62} />
      </mesh>

      {/* Left Wall — Floor-to-Ceiling North Daylight Curtain Windows with Anodized Sill */}
      <mesh position={[-8.52, 0.45, -3.5]} receiveShadow castShadow material={materials.concreteMat}>
        <boxGeometry args={[0.35, 0.9, 31.2]} />
      </mesh>
      <mesh position={[-8.44, 0.92, -3.5]} receiveShadow material={materials.darkAnodizedMat}>
        <boxGeometry args={[0.42, 0.05, 31.2]} />
      </mesh>
      <mesh position={[-8.52, 4.95, -3.5]} receiveShadow castShadow material={materials.concreteMat}>
        <boxGeometry args={[0.35, 0.9, 31.2]} />
      </mesh>
      <mesh position={[-8.5, 2.7, -3.5]} material={materials.glassMat} renderOrder={2}>
        <boxGeometry args={[0.04, 3.6, 30.8]} />
      </mesh>
      <instancedMesh
        ref={windowMullionsRef}
        args={[undefined, undefined, 9]}
        castShadow
        receiveShadow
        material={materials.darkAnodizedMat}
      >
        <boxGeometry args={[0.2, 5.4, 0.16]} />
      </instancedMesh>

      {/* Soft Morning Sunlight Shafts entering through Left Windows (GPU only) */}
      {!isSoftwareGl &&
        [3.5, -2.5, -8.5].map((wz, idx) => (
          <mesh
            key={idx}
            position={[-4.8, 2.4, wz]}
            rotation={[0, 0, -0.52]}
            material={materials.shaftMat}
            renderOrder={5}
          >
            <planeGeometry args={[8.5, 3.2]} />
          </mesh>
        ))}

      {/* Exterior Ground Beyond Left Daylight Windows */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[-22, -0.04, -3.5]}
        receiveShadow
        material={materials.asphaltMat}
      >
        <planeGeometry args={[28, 62]} />
      </mesh>

      {/* Right Wall — Concrete + Acoustic Wood-Grain Timber Slats + Vertical Steel H-Columns + EMT Conduits */}
      <mesh position={[8.6, 2.7, -3.5]} receiveShadow castShadow material={materials.concreteMat}>
        <boxGeometry args={[0.4, 5.4, 31.2]} />
      </mesh>
      <mesh position={[8.32, 0.08, -3.5]} material={materials.darkAnodizedMat} receiveShadow>
        <boxGeometry args={[0.12, 0.16, 31.0]} />
      </mesh>
      <instancedMesh
        ref={wallSlatsRef}
        args={[undefined, undefined, 42]}
        castShadow
        receiveShadow
        material={materials.warmTimberMat}
      >
        <boxGeometry args={[0.08, 4.8, 0.16]} />
      </instancedMesh>
      <instancedMesh
        ref={wallColumnsRef}
        args={[undefined, undefined, 4]}
        castShadow
        receiveShadow
        material={materials.darkAnodizedMat}
      >
        <boxGeometry args={[0.22, 5.4, 0.24]} />
      </instancedMesh>

      {/* EMT Electrical Conduits & Brushed Steel Outlet Boxes on Right Wall */}
      <mesh geometry={geometries.conduit1Geo} material={materials.brushedSteelMat} />
      <mesh geometry={geometries.conduit2Geo} material={materials.brushedSteelMat} />
      {[-1.2, -8.4].map((ez, idx) => (
        <mesh key={idx} position={[8.26, 1.32, ez]} material={materials.brushedSteelMat} castShadow>
          <boxGeometry args={[0.08, 0.14, 0.12]} />
        </mesh>
      ))}

      {/* Glass-Front Wall Fire Extinguisher Cabinet (Right Wall near Entrance) */}
      <group position={[8.26, 1.45, 7.2]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh material={materials.darkAnodizedMat} castShadow>
          <boxGeometry args={[0.38, 0.72, 0.14]} />
        </mesh>
        <mesh position={[0, -0.04, 0.01]} material={materials.fireRedMat}>
          <cylinderGeometry args={[0.075, 0.075, 0.46, 18]} />
        </mesh>
        <mesh position={[0, 0, 0.072]} material={materials.glassMat} renderOrder={2}>
          <planeGeometry args={[0.32, 0.62]} />
        </mesh>
      </group>

      {/* Wall-Mounted Cleanroom Environmental Telemetry Display (Bay 02 Right Wall) */}
      <group position={[8.22, 1.85, -3.2]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh material={materials.darkAnodizedMat} castShadow>
          <boxGeometry args={[0.88, 0.46, 0.06]} />
        </mesh>
        <mesh position={[0, 0, 0.032]} material={materials.envDisplayMat}>
          <planeGeometry args={[0.82, 0.4]} />
        </mesh>
      </group>

      {/* Back Laboratory Wall behind Workstation */}
      <mesh position={[0, 2.7, -18.8]} receiveShadow castShadow material={materials.claddingMat}>
        <boxGeometry args={[17.6, 5.4, 0.5]} />
      </mesh>

      {/* Cleanroom Acoustic Drop-Ceiling Grid, Structural Trusses, Troffer Housings & Overhead Spiral HVAC Duct */}
      <mesh position={[0, 5.42, -3.5]} rotation={[Math.PI / 2, 0, 0]} receiveShadow material={materials.ceilingMat}>
        <planeGeometry args={[17.4, 31.2]} />
      </mesh>
      <mesh geometry={geometries.hvacDuctGeo} material={materials.brushedSteelMat} castShadow />

      {roofBeamZs.map((z) => (
        <mesh
          key={z}
          position={[0, 5.2, z]}
          geometry={geometries.roofBeamGeo}
          material={materials.darkAnodizedMat}
          castShadow
        />
      ))}

      <instancedMesh
        ref={hepaGrillesRef}
        args={[undefined, undefined, 4]}
        material={materials.brushedSteelMat}
      >
        <boxGeometry args={[1.6, 0.06, 1.6]} />
      </instancedMesh>

      <instancedMesh
        ref={sprinklersRef}
        args={[undefined, undefined, 8]}
        material={materials.brushedSteelMat}
      >
        <cylinderGeometry args={[0.028, 0.018, 0.09, 12]} />
      </instancedMesh>

      <instancedMesh
        ref={ceilingFramesRef}
        args={[undefined, undefined, 12]}
        material={materials.darkAnodizedMat}
      >
        <boxGeometry args={[2.32, 0.07, 0.34]} />
      </instancedMesh>

      <instancedMesh
        ref={ceilingLightsRef}
        args={[undefined, undefined, 12]}
        material={materials.luminaireEmissiveMat}
      >
        <boxGeometry args={[2.2, 0.04, 0.24]} />
      </instancedMesh>

      {/* Midground Glass Cleanroom Partition dividing Bay 03 & Workstation (Z = -13.2) */}
      <group position={[0, 0, -13.2]}>
        <mesh position={[-5.1, 2.7, 0]} material={materials.glassMat} renderOrder={2}>
          <boxGeometry args={[6.8, 5.2, 0.04]} />
        </mesh>
        <mesh position={[5.1, 2.7, 0]} material={materials.glassMat} renderOrder={2}>
          <boxGeometry args={[6.8, 5.2, 0.04]} />
        </mesh>
        <mesh position={[-1.7, 2.7, 0]} material={materials.darkAnodizedMat} castShadow>
          <boxGeometry args={[0.12, 5.4, 0.14]} />
        </mesh>
        <mesh position={[1.7, 2.7, 0]} material={materials.darkAnodizedMat} castShadow>
          <boxGeometry args={[0.12, 5.4, 0.14]} />
        </mesh>
        <mesh position={[0, 4.65, 0]} material={materials.darkAnodizedMat}>
          <boxGeometry args={[3.4, 1.5, 0.14]} />
        </mesh>
      </group>

      {/* Upgraded Realistic Bridge CMM-03 Machine in Bay 01 (X = +3.7, Z = +2.2) */}
      <group position={[3.7, 0, 2.2]} rotation={[0, -0.18, 0]}>
        <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.contactShadowMat}>
          <planeGeometry args={[3.15, 3.25]} />
        </mesh>

        {/* Industrial Bay Floor Safety Striping */}
        <group position={[0, 0.005, 0]}>
          <mesh position={[0, 0, 1.38]} material={materials.safetyStripeMat}>
            <boxGeometry args={[2.76, 0.004, 0.045]} />
          </mesh>
          <mesh position={[0, 0, -1.38]} material={materials.safetyStripeMat}>
            <boxGeometry args={[2.76, 0.004, 0.045]} />
          </mesh>
          <mesh position={[-1.36, 0, 0]} material={materials.safetyStripeMat}>
            <boxGeometry args={[0.045, 0.004, 2.8]} />
          </mesh>
          <mesh position={[1.36, 0, 0]} material={materials.safetyStripeMat}>
            <boxGeometry args={[0.045, 0.004, 2.8]} />
          </mesh>
        </group>

        {/* 4 Pneumatic Isolation Feet with Amber Elastomer Pads */}
        {[
          [-0.85, -0.85],
          [0.85, -0.85],
          [-0.85, 0.85],
          [0.85, 0.85],
        ].map(([fx, fz], idx) => (
          <group key={idx} position={[fx, 0, fz]}>
            <mesh position={[0, 0.025, 0]} material={materials.amberElastomerMat} castShadow>
              <cylinderGeometry args={[0.132, 0.142, 0.05, 24]} />
            </mesh>
            <mesh
              geometry={geometries.isolationFootGeo}
              material={materials.castWrinkleMat}
              castShadow
            />
          </group>
        ))}

        {/* Heavy Diabase Granite Machine Bed + T-Slotted Machined Steel Platen */}
        <mesh position={[0, 0.67, 0]} geometry={geometries.cmmBedGeo} material={materials.graniteMat} castShadow receiveShadow />
        <mesh position={[0, 0.802, 0]} material={materials.machinedPlatenMat} castShadow receiveShadow>
          <boxGeometry args={[1.64, 0.032, 1.88]} />
        </mesh>

        {/* Machined Side Linear Guideway Housings, End-Caps & Bolted Covers */}
        <mesh position={[-1.06, 0.68, 0]} material={materials.brushedSteelMat} castShadow>
          <boxGeometry args={[0.06, 0.22, 2.18]} />
        </mesh>
        <mesh position={[1.06, 0.68, 0]} material={materials.brushedSteelMat} castShadow>
          <boxGeometry args={[0.06, 0.22, 2.18]} />
        </mesh>
        <mesh position={[0, 0.68, 1.11]} material={materials.darkAnodizedMat} castShadow>
          <boxGeometry args={[2.18, 0.22, 0.04]} />
        </mesh>
        {/* Front Spec Plate & Emergency Stop / Status Module */}
        <mesh position={[-0.62, 0.68, 1.132]} material={materials.cmmSpecPlateMat}>
          <planeGeometry args={[0.38, 0.14]} />
        </mesh>
        <mesh position={[0.72, 0.68, 1.135]} material={materials.fireRedMat}>
          <cylinderGeometry args={[0.028, 0.032, 0.028, 18]} />
        </mesh>

        <mesh
          position={[0.88, 0.85, -0.45]}
          rotation={[0, Math.PI / 2, 0]}
          geometry={geometries.wayBellowsGeo}
          material={materials.rubberBellowsMat}
        />
        <mesh
          position={[-0.88, 0.85, -0.45]}
          rotation={[0, Math.PI / 2, 0]}
          geometry={geometries.wayBellowsGeo}
          material={materials.rubberBellowsMat}
        />

        {/* Dual-Column Bridge Gantry + Machined Stiffener Ribs + Top Servo Tie-Rods */}
        <mesh
          position={[0, 0.8, 0.15]}
          geometry={geometries.cmmBridgeGeo}
          material={materials.aerospaceEnamelMat}
          castShadow
        />
        {[-0.8, 0.82].map((cx, idx) => (
          <group key={idx} position={[cx, 1.56, 0.15]}>
            <mesh material={materials.brushedSteelMat} castShadow>
              <boxGeometry args={[0.06, 1.44, 0.36]} />
            </mesh>
            <mesh position={[0, 0.82, 0]} material={materials.darkAnodizedMat} castShadow>
              <cylinderGeometry args={[0.075, 0.085, 0.14, 20]} />
            </mesh>
          </group>
        ))}

        {/* Linear Glass Encoder Scale & Dual Guide Rails across Gantry */}
        <mesh position={[0, 2.21, 0.326]} material={materials.brushedSteelMat}>
          <boxGeometry args={[1.48, 0.036, 0.014]} />
        </mesh>
        <mesh position={[0, 2.13, 0.324]} material={materials.darkAnodizedMat}>
          <boxGeometry args={[1.48, 0.022, 0.012]} />
        </mesh>
        <mesh position={[-0.78, 0.82, 0.15]} material={materials.darkAnodizedMat} castShadow>
          <boxGeometry args={[0.32, 0.06, 0.42]} />
        </mesh>
        <mesh position={[0.78, 0.82, 0.15]} material={materials.darkAnodizedMat} castShadow>
          <boxGeometry args={[0.32, 0.06, 0.42]} />
        </mesh>

        {/* Side-Mounted Operator Controller HMI Screen on Left Bridge Column */}
        <group position={[-0.96, 1.54, 0.34]} rotation={[0, 0.28, 0]}>
          <mesh material={materials.darkAnodizedMat} castShadow>
            <boxGeometry args={[0.34, 0.26, 0.036]} />
          </mesh>
          <mesh position={[0, 0, 0.019]} material={materials.cmmHmiMat}>
            <planeGeometry args={[0.3, 0.22]} />
          </mesh>
        </group>

        <mesh geometry={geometries.dragChainGeo} material={materials.rubberBellowsMat} castShadow />
        <mesh position={[-0.88, 1.05, 0.36]} geometry={geometries.frlGeo} material={materials.brushedSteelMat} castShadow />

        {/* Z-Axis Carriage + Articulated Motorized Probe Head + Ruby Stylus */}
        <mesh position={[0.12, 2.14, 0.15]} material={materials.brushedSteelMat} castShadow>
          <boxGeometry args={[0.24, 0.28, 0.38]} />
        </mesh>
        <mesh
          position={[0.12, 1.98, 0.15]}
          geometry={geometries.probeGeo}
          material={materials.darkAnodizedMat}
          castShadow
        />
        <mesh position={[0.12, 1.39, 0.15]} material={materials.rubyStylusMat}>
          <sphereGeometry args={[0.016, 16, 16]} />
        </mesh>
        <group position={[-0.78, 0.82, -0.78]}>
          <mesh position={[0, 0.09, 0]} material={materials.brushedSteelMat} castShadow>
            <cylinderGeometry args={[0.012, 0.018, 0.18, 14]} />
          </mesh>
          <mesh position={[0, 0.19, 0]} material={materials.ceramicMasterMat} castShadow>
            <sphereGeometry args={[0.025, 20, 20]} />
          </mesh>
        </group>
        <group position={[0.12, 0.86, 0.15]}>
          <mesh position={[0, -0.02, 0]} material={materials.darkAnodizedMat} receiveShadow>
            <boxGeometry args={[0.62, 0.03, 0.62]} />
          </mesh>
          <mesh material={materials.brushedSteelMat} castShadow>
            <cylinderGeometry args={[0.21, 0.23, 0.08, 36]} />
          </mesh>
          <mesh position={[0, 0.055, 0]} material={materials.darkAnodizedMat} castShadow>
            <cylinderGeometry args={[0.075, 0.095, 0.06, 28]} />
          </mesh>
          <mesh position={[0, 0.09, 0]} material={materials.brushedSteelMat} castShadow>
            <cylinderGeometry args={[0.032, 0.032, 0.024, 6]} />
          </mesh>
          <instancedMesh
            ref={impellerVanesRef}
            args={[geometries.impellerBladeGeo, materials.brushedSteelMat, 9]}
            position={[0, 0.055, 0]}
            castShadow
          />
        </group>
        {mountCmmTag && (
          <SpatialAnnotation
            position={[0.18, 1.48, 0.18]}
            visible={showCmmTag}
            identifier="BAY 01 / COORDINATE TABLE"
            identifierTone="steel"
            title="CMM-03"
            subtitle="Bridge coordinate measuring system"
            specs={[
              { label: 'PROBE STYLUS', value: 'Ruby · 0.001 mm' },
              { label: 'MEASUREMENT LOG', value: '48,120 records' },
              { label: 'STATUS', value: 'VERIFIED ACTIVE', tone: 'steel' },
            ]}
          />
        )}
      </group>

      {/* Glass-Door Metrology Cabinet with Internal Shelves & Instrument Cases (Bay 01 Left) */}
      <group position={[-5.9, 0, -2.6]}>
        <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.contactShadowMat}>
          <planeGeometry args={[1.35, 2.95]} />
        </mesh>
        <mesh position={[0, 1.05, 0]} geometry={geometries.cabinetShellGeo} material={materials.darkAnodizedMat} castShadow receiveShadow />
        {[0.48, 0.95, 1.42, 1.85].map((sy, idx) => (
          <group key={idx} position={[0.04, sy, 0]}>
            <mesh material={materials.brushedSteelMat}>
              <boxGeometry args={[0.64, 0.03, 2.25]} />
            </mesh>
            <mesh position={[0.05, 0.09, -0.45]} material={materials.walnutBoxMat} castShadow>
              <boxGeometry args={[0.32, 0.12, 0.55]} />
            </mesh>
            <mesh position={[0.05, 0.07, 0.48]} material={materials.brushedSteelMat} castShadow>
              <cylinderGeometry args={[0.12, 0.12, 0.08, 20]} />
            </mesh>
          </group>
        ))}
        <mesh position={[0.38, 1.05, 0]} material={materials.glassMat} renderOrder={2}>
          <boxGeometry args={[0.02, 1.9, 2.25]} />
        </mesh>
      </group>

      {/* Bay 03 Open Stainless Shelving Rack stocked with Gauge Cases & Master Canisters */}
      <group position={[5.9, 0, -9.2]}>
        <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.contactShadowMat}>
          <planeGeometry args={[1.35, 3.15]} />
        </mesh>
        {[
          [-0.36, -1.24],
          [0.36, -1.24],
          [-0.36, 1.24],
          [0.36, 1.24],
        ].map(([px, pz], idx) => (
          <mesh key={idx} position={[px, 0.95, pz]} material={materials.darkAnodizedMat} castShadow>
            <boxGeometry args={[0.045, 1.9, 0.045]} />
          </mesh>
        ))}
        {[0.25, 0.78, 1.32, 1.85].map((sy, idx) => (
          <group key={idx} position={[0, sy, 0]}>
            <mesh material={materials.brushedSteelMat} castShadow receiveShadow>
              <boxGeometry args={[0.78, 0.035, 2.54]} />
            </mesh>
            {idx < 3 && (
              <>
                <mesh position={[-0.04, 0.095, -0.62]} material={materials.walnutBoxMat} castShadow>
                  <boxGeometry args={[0.42, 0.15, 0.62]} />
                </mesh>
                <mesh position={[0.02, 0.14, 0.25]} material={materials.castWrinkleMat} castShadow>
                  <boxGeometry args={[0.48, 0.24, 0.56]} />
                </mesh>
                <mesh position={[-0.05, 0.085, 0.88]} material={materials.brushedSteelMat} castShadow>
                  <cylinderGeometry args={[0.15, 0.15, 0.13, 20]} />
                </mesh>
              </>
            )}
          </group>
        ))}
      </group>
    </group>
  );
}
