import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SpatialAnnotation } from '../SpatialAnnotation';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  createBenchConsoleScreen,
  createBottleLabelTexture,
  createBrushedMetalTextures,
  createContactShadowTexture,
  createDialGaugeTexture,
  createEsdMatTextures,
  createFabricWeaveTextures,
  createFlightCaseTextures,
  createGraniteTextures,
  createInstrumentSpecPlateTexture,
  createKnurlingTextures,
  createMasterRingFaceTexture,
  createMicrometerPodScreen,
  createMicrometerSleeveTexture,
  createPaperWorkOrderTexture,
  createRubberTextures,
  createWoodGrainTextures,
  createWovenMeshTextures,
  drawBenchConsoleScreen,
  drawMicrometerPodScreen,
} from '../textures';
import {
  applyCastWrinkleMetalShader,
  applyDiabaseGraniteShader,
  applyMachinedMetalShader,
} from '../shaders';

interface CalibrationBenchHeroProps {
  progressRef: React.MutableRefObject<number>;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
}

export function CalibrationBenchHero({
  progressRef,
  isSoftwareGl,
  maxAnisotropy,
}: CalibrationBenchHeroProps) {
  const [mountCalCard, setMountCalCard] = useState(false);
  const [showCalCard, setShowCalCard] = useState(false);
  const mountCalCardRef = useRef(false);
  const showCalCardRef = useRef(false);

  const thimbleRef = useRef<THREE.Mesh>(null);
  const spindleRef = useRef<THREE.Mesh>(null);
  const dialNeedleRef = useRef<THREE.Group>(null);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const beaconLightRef = useRef<THREE.PointLight>(null);
  const keypadRef = useRef<THREE.InstancedMesh>(null);
  const benchScrewsRef = useRef<THREE.InstancedMesh>(null);
  const lastScreenWarnRef = useRef<boolean | null>(null);
  const lastScreenDriftRef = useRef<number>(-1);

  const textures = useMemo(() => {
    return {
      granite: createGraniteTextures(maxAnisotropy),
      metal: createBrushedMetalTextures(maxAnisotropy),
      knurling: createKnurlingTextures(maxAnisotropy),
      rubber: createRubberTextures(maxAnisotropy),
      walnut: createWoodGrainTextures(maxAnisotropy, 'walnut'),
      fabric: createFabricWeaveTextures(maxAnisotropy),
      esd: createEsdMatTextures(maxAnisotropy),
      flightCase: createFlightCaseTextures(maxAnisotropy),
      bottleLabel: createBottleLabelTexture(maxAnisotropy),
      baizeWeave: createWovenMeshTextures('#1c4234', '#265845', maxAnisotropy),
      sleeveScale: createMicrometerSleeveTexture(maxAnisotropy),
      specPlate: createInstrumentSpecPlateTexture(
        'CAL-014',
        'DIGITAL BORE MICROMETER',
        '25–50 mm · RES 0.001 mm · ISO 3611',
        maxAnisotropy
      ),
      dial: createDialGaugeTexture(maxAnisotropy),
      ringFace: createMasterRingFaceTexture(maxAnisotropy),
      calCert: createPaperWorkOrderTexture(
        'CERT · CAL-014',
        'ISO-3611 As-Found Audit',
        'Error +0.018 mm · 2026-12-03',
        'QUARANTINE · INV-044',
        '#a96c20',
        maxAnisotropy
      ),
      consoleScreen: createBenchConsoleScreen(maxAnisotropy),
      podScreen: createMicrometerPodScreen(maxAnisotropy),
      contactShadow: createContactShadowTexture(),
    };
  }, [maxAnisotropy]);

  const geometries = useMemo(() => {
    // 1. Sculpted Forged Micrometer C-Frame
    const cShape = new THREE.Shape();
    cShape.moveTo(-0.22, 0.02);
    cShape.quadraticCurveTo(-0.27, 0.14, -0.18, 0.225);
    cShape.lineTo(-0.08, 0.242);
    cShape.lineTo(-0.08, 0.185);
    cShape.lineTo(-0.15, 0.175);
    cShape.quadraticCurveTo(-0.2, 0.12, -0.15, 0.062);
    cShape.lineTo(0.06, 0.062);
    cShape.quadraticCurveTo(0.11, 0.062, 0.11, 0.115);
    cShape.lineTo(0.11, 0.19);
    cShape.lineTo(0.175, 0.19);
    cShape.lineTo(0.175, 0.06);
    cShape.quadraticCurveTo(0.175, 0.01, 0.09, 0.01);
    cShape.closePath();

    const cFrameGeo = new THREE.ExtrudeGeometry(cShape, {
      depth: 0.034,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 5,
    });
    cFrameGeo.translate(0, 0, -0.017);

    // Forged C-frame recessed web pocket (adds realistic depth to satin-chrome drop forging)
    const pocketShape = new THREE.Shape();
    pocketShape.moveTo(-0.205, 0.036);
    pocketShape.quadraticCurveTo(-0.245, 0.135, -0.175, 0.205);
    pocketShape.lineTo(-0.152, 0.188);
    pocketShape.quadraticCurveTo(-0.21, 0.125, -0.158, 0.052);
    pocketShape.lineTo(0.08, 0.05);
    pocketShape.lineTo(0.08, 0.025);
    pocketShape.closePath();

    const cFramePocketGeo = new THREE.ExtrudeGeometry(pocketShape, {
      depth: 0.039,
      bevelEnabled: true,
      bevelThickness: 0.0015,
      bevelSize: 0.0015,
      bevelSegments: 2,
    });
    cFramePocketGeo.translate(0, 0, -0.0195);

    // 2. High-detail LatheGeometry Precision Micrometer Rotating Thimble & Ratchet Stop with circumferential grooves
    const thimblePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.023, 0.0),
      new THREE.Vector2(0.024, 0.005),
      new THREE.Vector2(0.0215, 0.01),
      new THREE.Vector2(0.0235, 0.014),
      new THREE.Vector2(0.0235, 0.058),
      new THREE.Vector2(0.0205, 0.062),
      new THREE.Vector2(0.023, 0.066),
      new THREE.Vector2(0.0175, 0.075),
      new THREE.Vector2(0.0175, 0.088),
      new THREE.Vector2(0.0155, 0.091),
      new THREE.Vector2(0.0175, 0.094),
      new THREE.Vector2(0.0175, 0.106),
      new THREE.Vector2(0.0135, 0.113),
      new THREE.Vector2(0.0135, 0.126),
      new THREE.Vector2(0.010, 0.132),
      new THREE.Vector2(0.0, 0.132),
    ];
    const thimbleGeo = new THREE.LatheGeometry(thimblePts, 48);
    thimbleGeo.rotateZ(-Math.PI / 2);

    // 3. Cast-iron Tilting Micrometer Stand Jaw Profile
    const standShape = new THREE.Shape();
    standShape.moveTo(-0.075, 0);
    standShape.lineTo(0.075, 0);
    standShape.lineTo(0.06, 0.024);
    standShape.lineTo(0.032, 0.032);
    standShape.lineTo(0.024, 0.088);
    standShape.lineTo(-0.024, 0.088);
    standShape.lineTo(-0.032, 0.032);
    standShape.lineTo(-0.06, 0.024);
    standShape.closePath();
    const standGeo = new THREE.ExtrudeGeometry(standShape, {
      depth: 0.11,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 3,
    });
    standGeo.translate(0, 0, -0.055);

    // 4. Precision Machined Master Grade 0 Ring Gauge (LatheGeometry with inner/outer chamfers & grip groove)
    const ringPts = [
      new THREE.Vector2(0.032, -0.022),
      new THREE.Vector2(0.0345, -0.024),
      new THREE.Vector2(0.0555, -0.024),
      new THREE.Vector2(0.0585, -0.021),
      new THREE.Vector2(0.0585, -0.006),
      new THREE.Vector2(0.0562, -0.003),
      new THREE.Vector2(0.0562, 0.003),
      new THREE.Vector2(0.0585, 0.006),
      new THREE.Vector2(0.0585, 0.021),
      new THREE.Vector2(0.0555, 0.024),
      new THREE.Vector2(0.0345, 0.024),
      new THREE.Vector2(0.032, 0.022),
      new THREE.Vector2(0.032, -0.022),
    ];
    const masterRingGeo = new THREE.LatheGeometry(ringPts, 48);
    masterRingGeo.rotateX(Math.PI / 2);

    const ringFaceGeo = new THREE.RingGeometry(0.0335, 0.055, 48);

    // 5. Pneumatic Vibration Isolation Table Leg with Double Bellows + Leveling Pad
    const legPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.105, 0.0),
      new THREE.Vector2(0.105, 0.028),
      new THREE.Vector2(0.044, 0.038),
      new THREE.Vector2(0.044, 0.072),
      new THREE.Vector2(0.066, 0.086),
      new THREE.Vector2(0.066, 0.56),
      new THREE.Vector2(0.09, 0.59),
      new THREE.Vector2(0.074, 0.63),
      new THREE.Vector2(0.092, 0.67),
      new THREE.Vector2(0.088, 0.74),
      new THREE.Vector2(0.0, 0.74),
    ];
    const legGeo = new THREE.LatheGeometry(legPts, 28);

    // 6. Sloped Benchtop Reference Analyzer Enclosure
    const consoleShape = new THREE.Shape();
    consoleShape.moveTo(0, 0);
    consoleShape.lineTo(0.34, 0);
    consoleShape.lineTo(0.34, 0.075);
    consoleShape.lineTo(0.24, 0.23);
    consoleShape.lineTo(0.02, 0.23);
    consoleShape.lineTo(0, 0.065);
    consoleShape.closePath();

    const consoleGeo = new THREE.ExtrudeGeometry(consoleShape, {
      depth: 0.36,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 3,
    });
    consoleGeo.rotateY(-Math.PI / 2);
    consoleGeo.translate(0.18, 0, -0.17);

    // 7. Armored Braided Calibration Probe Cable plugged into BNC Collar
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.32, 1.07, -5.75),
      new THREE.Vector3(0.39, 0.96, -5.85),
      new THREE.Vector3(0.04, 0.935, -6.1),
      new THREE.Vector3(-0.36, 0.94, -6.06),
      new THREE.Vector3(-0.46, 1.03, -6.02),
    ]);
    const cableGeo = new THREE.TubeGeometry(cableCurve, 36, 0.0085, 12, false);

    // 8. Ribbed Benchtop Inspection Beacon Tower
    const domePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.03, 0.0),
      new THREE.Vector2(0.03, 0.015),
      new THREE.Vector2(0.025, 0.02),
      new THREE.Vector2(0.03, 0.026),
      new THREE.Vector2(0.03, 0.042),
      new THREE.Vector2(0.022, 0.06),
      new THREE.Vector2(0.0, 0.066),
    ];
    const beaconDomeGeo = new THREE.LatheGeometry(domePts, 24);

    // 9. Cleanroom Isopropyl Solvent Bottle LatheGeometry
    const bottlePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.032, 0.0),
      new THREE.Vector2(0.032, 0.115),
      new THREE.Vector2(0.014, 0.138),
      new THREE.Vector2(0.014, 0.16),
      new THREE.Vector2(0.017, 0.165),
      new THREE.Vector2(0.005, 0.195),
      new THREE.Vector2(0.0, 0.195),
    ];
    const bottleGeo = new THREE.LatheGeometry(bottlePts, 20);

    // Rounded chamfered boxes for realistic rim highlights
    const granitePlateGeo = new RoundedBoxGeometry(2.6, 0.16, 1.3, 3, 0.014);
    const stainlessTopGeo = new RoundedBoxGeometry(2.48, 0.024, 1.18, 3, 0.006);
    const subFrameGeo = new RoundedBoxGeometry(2.32, 0.08, 1.05, 2, 0.008);
    const flightCaseGeo = new RoundedBoxGeometry(0.56, 0.18, 0.42, 3, 0.018);
    const esdMatGeo = new RoundedBoxGeometry(2.1, 0.016, 0.72, 2, 0.005);
    const gripPadGeo = new RoundedBoxGeometry(0.068, 0.088, 0.036, 2, 0.006);
    const podHousingGeo = new RoundedBoxGeometry(0.126, 0.066, 0.034, 3, 0.006);
    const standFlangeGeo = new RoundedBoxGeometry(0.18, 0.014, 0.145, 2, 0.004);
    const dialBaseGeo = new RoundedBoxGeometry(0.145, 0.064, 0.115, 3, 0.006);
    const clampBlockGeo = new RoundedBoxGeometry(0.042, 0.042, 0.042, 2, 0.004);
    const walnutBaseGeo = new RoundedBoxGeometry(0.34, 0.048, 0.22, 3, 0.005);
    const walnutLidGeo = new RoundedBoxGeometry(0.34, 0.024, 0.22, 3, 0.005);
    const bezelFrameGeo = new RoundedBoxGeometry(0.312, 0.196, 0.014, 2, 0.004);

    return {
      cFrameGeo,
      cFramePocketGeo,
      thimbleGeo,
      standGeo,
      masterRingGeo,
      ringFaceGeo,
      legGeo,
      consoleGeo,
      cableGeo,
      beaconDomeGeo,
      bottleGeo,
      granitePlateGeo,
      stainlessTopGeo,
      subFrameGeo,
      flightCaseGeo,
      esdMatGeo,
      gripPadGeo,
      podHousingGeo,
      standFlangeGeo,
      dialBaseGeo,
      clampBlockGeo,
      walnutBaseGeo,
      walnutLidGeo,
      bezelFrameGeo,
    };
  }, []);

  const materials = useMemo(() => {
    const graniteMat = new THREE.MeshStandardMaterial({
      map: textures.granite.map,
      roughnessMap: textures.granite.roughnessMap,
      normalMap: textures.granite.normalMap,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughness: 0.2,
      metalness: 0.14,
    });
    applyDiabaseGraniteShader(graniteMat);

    const darkFrameMat = new THREE.MeshPhysicalMaterial({
      color: '#2a313a',
      roughnessMap: textures.metal.roughnessMap,
      normalMap: textures.metal.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.36,
      metalness: 0.86,
      anisotropy: 0.6,
    });
    applyMachinedMetalShader(darkFrameMat, 110);

    const castWrinkleMat = new THREE.MeshStandardMaterial({
      color: '#2e3640',
      roughness: 0.56,
      metalness: 0.32,
    });
    applyCastWrinkleMetalShader(castWrinkleMat);

    const satinChromeMat = new THREE.MeshPhysicalMaterial({
      color: '#d8e0e8',
      roughnessMap: textures.metal.roughnessMap,
      normalMap: textures.metal.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.16,
      metalness: 0.96,
      anisotropy: 0.85,
      clearcoat: 0.25,
    });
    applyMachinedMetalShader(satinChromeMat, 180);

    const knurledChromeMat = new THREE.MeshPhysicalMaterial({
      color: '#cdd6df',
      roughnessMap: textures.knurling.roughnessMap,
      normalMap: textures.knurling.normalMap,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 0.35,
      metalness: 0.92,
      anisotropy: 0.4,
    });

    const sleeveScaleMat = new THREE.MeshStandardMaterial({
      map: textures.sleeveScale,
      roughness: 0.22,
      metalness: 0.78,
    });

    const specPlateMat = new THREE.MeshStandardMaterial({
      map: textures.specPlate,
      roughness: 0.3,
      metalness: 0.72,
    });

    const rubberMat = new THREE.MeshStandardMaterial({
      color: '#1b2026',
      roughnessMap: textures.rubber.roughnessMap,
      normalMap: textures.rubber.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.88,
      metalness: 0.04,
    });

    const brushedBenchMat = new THREE.MeshPhysicalMaterial({
      color: '#c7d0d8',
      roughnessMap: textures.metal.roughnessMap,
      normalMap: textures.metal.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.24,
      metalness: 0.9,
      anisotropy: 0.85,
      clearcoat: 0.12,
    });
    applyMachinedMetalShader(brushedBenchMat, 140);

    const brassMat = new THREE.MeshPhysicalMaterial({
      color: '#cfa858',
      roughnessMap: textures.metal.roughnessMap,
      normalMap: textures.metal.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.22,
      metalness: 0.94,
      anisotropy: 0.75,
    });
    applyMachinedMetalShader(brassMat, 160);

    const ringFaceMat = new THREE.MeshStandardMaterial({
      map: textures.ringFace,
      roughness: 0.28,
      metalness: 0.82,
    });

    const walnutMat = new THREE.MeshStandardMaterial({
      map: textures.walnut.map,
      roughnessMap: textures.walnut.roughnessMap,
      normalMap: textures.walnut.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.46,
      metalness: 0.04,
    });

    const baizeMat = new THREE.MeshStandardMaterial({
      map: textures.baizeWeave.map,
      roughnessMap: textures.baizeWeave.roughnessMap,
      normalMap: textures.baizeWeave.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.92,
      metalness: 0.0,
    });

    const esdMat = new THREE.MeshStandardMaterial({
      map: textures.esd.map,
      roughnessMap: textures.esd.roughnessMap,
      normalMap: textures.esd.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.84,
      metalness: 0.04,
    });

    const flightCaseMat = new THREE.MeshPhysicalMaterial({
      map: textures.flightCase.map,
      roughnessMap: textures.flightCase.roughnessMap,
      normalMap: textures.flightCase.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.34,
      metalness: 0.78,
      anisotropy: 0.6,
    });

    const hdpeBottleMat = new THREE.MeshPhysicalMaterial({
      map: textures.bottleLabel,
      roughness: 0.36,
      metalness: 0.02,
      clearcoat: 0.32,
    });

    const calCertMat = new THREE.MeshStandardMaterial({
      map: textures.calCert,
      roughness: 0.88,
    });

    const dialFaceMat = new THREE.MeshStandardMaterial({
      map: textures.dial,
      roughness: 0.32,
      metalness: 0.04,
    });

    const dialCrystalMat = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      roughness: 0.04,
      metalness: 0.0,
      transmission: isSoftwareGl ? 0 : 0.92,
      transparent: true,
      opacity: isSoftwareGl ? 0.18 : 1.0,
      ior: 1.5,
      thickness: 0.01,
      clearcoat: 1.0,
      depthWrite: false,
    });

    const consoleScreenMat = new THREE.MeshStandardMaterial({
      map: textures.consoleScreen.texture,
      emissiveMap: textures.consoleScreen.texture,
      emissive: '#ffffff',
      emissiveIntensity: 0.9,
      roughness: 0.16,
      metalness: 0.1,
    });

    const podScreenMat = new THREE.MeshStandardMaterial({
      map: textures.podScreen.texture,
      emissiveMap: textures.podScreen.texture,
      emissive: '#ffffff',
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });

    const cableMat = new THREE.MeshStandardMaterial({
      color: '#1c222b',
      roughnessMap: textures.knurling.roughnessMap,
      normalMap: textures.knurling.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.62,
      metalness: 0.35,
    });

    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
    });

    return {
      graniteMat,
      darkFrameMat,
      castWrinkleMat,
      satinChromeMat,
      knurledChromeMat,
      sleeveScaleMat,
      specPlateMat,
      rubberMat,
      brushedBenchMat,
      brassMat,
      ringFaceMat,
      walnutMat,
      baizeMat,
      esdMat,
      flightCaseMat,
      hdpeBottleMat,
      calCertMat,
      dialFaceMat,
      dialCrystalMat,
      consoleScreenMat,
      podScreenMat,
      cableMat,
      contactShadowMat,
    };
  }, [isSoftwareGl, textures]);

  useEffect(() => {
    const dummy = new THREE.Object3D();

    if (keypadRef.current) {
      let i = 0;
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 4; c++) {
          dummy.position.set(-0.09 + c * 0.055, 0.072, 0.145 + r * 0.036);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          keypadRef.current.setMatrixAt(i++, dummy.matrix);
        }
      }
      keypadRef.current.instanceMatrix.needsUpdate = true;
      keypadRef.current.computeBoundingSphere();
    }

    // Stainless socket-head screws securing brass calibration plaque & grip pads
    if (benchScrewsRef.current) {
      const screwCoords: [number, number, number, number][] = [
        [-1.05, 0.83, -5.085, Math.PI / 2],
        [-0.85, 0.83, -5.085, Math.PI / 2],
        [-0.175, 1.12, -5.732, Math.PI / 2],
        [-0.175, 1.01, -5.732, Math.PI / 2],
      ];
      screwCoords.forEach(([x, y, z, rx], idx) => {
        dummy.position.set(x, y, z);
        dummy.rotation.set(rx, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        benchScrewsRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      benchScrewsRef.current.instanceMatrix.needsUpdate = true;
      benchScrewsRef.current.computeBoundingSphere();
    }
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose());
      Object.values(materials).forEach((m) => m.dispose());
      textures.granite.map.dispose();
      textures.granite.roughnessMap.dispose();
      textures.granite.normalMap.dispose();
      textures.metal.roughnessMap.dispose();
      textures.metal.normalMap.dispose();
      textures.knurling.normalMap.dispose();
      textures.knurling.roughnessMap.dispose();
      textures.walnut.map.dispose();
      textures.walnut.roughnessMap.dispose();
      textures.walnut.normalMap.dispose();
      textures.fabric.roughnessMap.dispose();
      textures.fabric.normalMap.dispose();
      textures.esd.map.dispose();
      textures.esd.roughnessMap.dispose();
      textures.esd.normalMap.dispose();
      textures.flightCase.map.dispose();
      textures.flightCase.roughnessMap.dispose();
      textures.flightCase.normalMap.dispose();
      textures.bottleLabel.dispose();
      textures.baizeWeave.map.dispose();
      textures.baizeWeave.roughnessMap.dispose();
      textures.baizeWeave.normalMap.dispose();
      textures.sleeveScale.dispose();
      textures.specPlate.dispose();
      textures.rubber.roughnessMap.dispose();
      textures.rubber.normalMap.dispose();
      textures.dial.dispose();
      textures.ringFace.dispose();
      textures.calCert.dispose();
      textures.consoleScreen.texture.dispose();
      textures.podScreen.texture.dispose();
      textures.contactShadow.dispose();
    };
  }, [geometries, materials, textures]);

  const colorStandby = useMemo(() => new THREE.Color('#315b72'), []);
  const colorWarning = useMemo(() => new THREE.Color('#a96c20'), []);
  const colorTmp = useMemo(() => new THREE.Color(), []);

  useFrame((_, delta) => {
    const p = progressRef.current;

    const calCardMounted = p >= 0.415 && p <= 0.685;
    if (calCardMounted !== mountCalCardRef.current) {
      mountCalCardRef.current = calCardMounted;
      setMountCalCard(calCardMounted);
    }

    const calCardVisible = p >= 0.445 && p <= 0.645;
    if (calCardVisible !== showCalCardRef.current) {
      showCalCardRef.current = calCardVisible;
      setShowCalCard(calCardVisible);
    }

    const inspectT = THREE.MathUtils.smoothstep(p, 0.46, 0.64);
    const driftMm = THREE.MathUtils.lerp(0.002, 0.018, inspectT);
    const isWarning = p >= 0.54;

    if (thimbleRef.current) {
      thimbleRef.current.rotation.x = THREE.MathUtils.damp(
        thimbleRef.current.rotation.x,
        inspectT * Math.PI * 1.4,
        10,
        delta
      );
    }
    if (spindleRef.current) {
      spindleRef.current.position.x = THREE.MathUtils.damp(
        spindleRef.current.position.x,
        0.045 - inspectT * 0.016,
        10,
        delta
      );
    }

    if (dialNeedleRef.current) {
      const targetAngle = -(driftMm / 0.025) * (Math.PI * 0.72);
      dialNeedleRef.current.rotation.z = THREE.MathUtils.damp(
        dialNeedleRef.current.rotation.z,
        targetAngle,
        9,
        delta
      );
    }

    const warnBlend = THREE.MathUtils.smoothstep(p, 0.52, 0.6);
    colorTmp.copy(colorStandby).lerp(colorWarning, warnBlend);

    if (beaconMatRef.current) {
      beaconMatRef.current.color.copy(colorTmp);
      beaconMatRef.current.emissive.copy(colorTmp);
      beaconMatRef.current.emissiveIntensity = THREE.MathUtils.damp(
        beaconMatRef.current.emissiveIntensity,
        0.55 + warnBlend * 1.25,
        8,
        delta
      );
    }
    if (beaconLightRef.current) {
      beaconLightRef.current.color.copy(colorTmp);
      beaconLightRef.current.intensity = THREE.MathUtils.damp(
        beaconLightRef.current.intensity,
        0.15 + warnBlend * 1.05,
        8,
        delta
      );
    }

    if (
      Math.abs(driftMm - lastScreenDriftRef.current) > 0.0004 ||
      isWarning !== lastScreenWarnRef.current
    ) {
      lastScreenDriftRef.current = driftMm;
      lastScreenWarnRef.current = isWarning;

      drawBenchConsoleScreen(textures.consoleScreen.ctx, driftMm, isWarning);
      textures.consoleScreen.texture.needsUpdate = true;

      drawMicrometerPodScreen(textures.podScreen.ctx, 35.0 + driftMm, isWarning);
      textures.podScreen.texture.needsUpdate = true;
    }
  });

  return (
    <group name="CalibrationBenchBay02">
      {/* Ground Contact Shadow & ESD Anti-Fatigue Floor Mat in front of Bay 02 */}
      <mesh position={[0, 0.004, -5.75]} rotation={[-Math.PI / 2, 0, 0]} material={materials.contactShadowMat}>
        <planeGeometry args={[3.4, 2.0]} />
      </mesh>
      <mesh position={[0, 0.008, -4.65]} geometry={geometries.esdMatGeo} material={materials.esdMat} receiveShadow />

      {/* Vibration-Isolated Granite Table Base at [0, 0, -5.75] */}
      <group position={[0, 0, -5.75]}>
        {[
          [-1.08, -0.46],
          [1.08, -0.46],
          [-1.08, 0.46],
          [1.08, 0.46],
        ].map(([lx, lz], idx) => (
          <mesh
            key={idx}
            position={[lx, 0, lz]}
            geometry={geometries.legGeo}
            material={materials.castWrinkleMat}
            castShadow
            receiveShadow
          />
        ))}

        {/* Welded Sub-Frame Cross-Bracing, Front Drawer & Aluminum Instrument Flight Case */}
        <mesh position={[0, 0.68, 0]} geometry={geometries.subFrameGeo} material={materials.darkFrameMat} castShadow receiveShadow />
        {/* Under-bench Front Instrument Drawer + Recessed Brushed Pull */}
        <group position={[0.42, 0.68, 0.53]}>
          <mesh material={materials.castWrinkleMat} castShadow>
            <boxGeometry args={[0.76, 0.11, 0.03]} />
          </mesh>
          <mesh position={[0, 0.015, 0.022]} material={materials.satinChromeMat}>
            <boxGeometry args={[0.24, 0.014, 0.018]} />
          </mesh>
        </group>
        {/* Structural Horizontal Side Cross-Tie Rails */}
        <mesh position={[-1.08, 0.28, 0]} material={materials.darkFrameMat} castShadow>
          <boxGeometry args={[0.045, 0.045, 0.92]} />
        </mesh>
        <mesh position={[1.08, 0.28, 0]} material={materials.darkFrameMat} castShadow>
          <boxGeometry args={[0.045, 0.045, 0.92]} />
        </mesh>
        <mesh position={[0, 0.24, 0]} material={materials.darkFrameMat} castShadow receiveShadow>
          <boxGeometry args={[2.22, 0.035, 0.94]} />
        </mesh>
        <group position={[-0.45, 0.35, 0.04]} rotation={[0, 0.08, 0]}>
          <mesh geometry={geometries.flightCaseGeo} material={materials.flightCaseMat} castShadow receiveShadow />
          <mesh position={[0, 0.01, 0]} material={materials.darkFrameMat}>
            <boxGeometry args={[0.57, 0.022, 0.43]} />
          </mesh>
          {/* Corner Aluminum Reinforcement Extrusions + Carry Handle */}
          {[
            [-0.275, -0.205],
            [0.275, -0.205],
            [-0.275, 0.205],
            [0.275, 0.205],
          ].map(([cx, cz], idx) => (
            <mesh key={idx} position={[cx, 0, cz]} material={materials.satinChromeMat}>
              <boxGeometry args={[0.036, 0.184, 0.036]} />
            </mesh>
          ))}
          <mesh position={[0, 0.01, 0.228]} material={materials.rubberMat}>
            <boxGeometry args={[0.14, 0.026, 0.024]} />
          </mesh>
          {[-0.16, 0.16].map((lx, idx) => (
            <mesh key={idx} position={[lx, 0.02, 0.215]} material={materials.satinChromeMat}>
              <boxGeometry args={[0.045, 0.055, 0.012]} />
            </mesh>
          ))}
        </group>

        {/* Chamfered Heavy Diabase Granite Surface Plate + Precision Brushed Stainless Top */}
        <mesh position={[0, 0.82, 0]} geometry={geometries.granitePlateGeo} material={materials.graniteMat} castShadow receiveShadow />
        <mesh position={[0, 0.908, 0]} geometry={geometries.stainlessTopGeo} material={materials.brushedBenchMat} castShadow receiveShadow />

        {/* Stainless Edge Trim Bumper & Etched Asset Plaque */}
        <mesh position={[0, 0.83, 0.655]} material={materials.darkFrameMat}>
          <boxGeometry args={[2.62, 0.04, 0.02]} />
        </mesh>
        <mesh position={[-0.95, 0.83, 0.662]} material={materials.brassMat}>
          <boxGeometry args={[0.24, 0.06, 0.008]} />
        </mesh>
      </group>

      {/* Instanced Socket-Head Cap Screws on Plaque & Micrometer Grip */}
      <instancedMesh ref={benchScrewsRef} args={[undefined, materials.satinChromeMat, 4]}>
        <cylinderGeometry args={[0.0045, 0.0045, 0.006, 10]} />
      </instancedMesh>

      {/* Left Reference Granite Blocks & Stacked Stainless Master Ring Gauges (Bay 02) */}
      <group position={[-0.29, 0.92, -5.66]}>
        <mesh position={[0, 0.048, 0]} material={materials.graniteMat} castShadow receiveShadow>
          <boxGeometry args={[0.095, 0.096, 0.09]} />
        </mesh>
        <mesh position={[0, 0.097, 0]} material={materials.satinChromeMat}>
          <boxGeometry args={[0.072, 0.004, 0.068]} />
        </mesh>
        <mesh position={[-0.088, 0.034, 0.02]} material={materials.graniteMat} castShadow receiveShadow>
          <boxGeometry args={[0.068, 0.068, 0.068]} />
        </mesh>
        {/* Stacked Stainless Master Ring Gauges */}
        <group position={[-0.185, 0.026, 0.05]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.satinChromeMat} castShadow>
            <torusGeometry args={[0.03, 0.013, 18, 36]} />
          </mesh>
          <mesh position={[0, 0.024, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.satinChromeMat} castShadow>
            <torusGeometry args={[0.028, 0.011, 18, 36]} />
          </mesh>
        </group>
      </group>

      {/* HERO INSTRUMENT: CAL-014 Digital Bore Micrometer Assembly */}
      <group position={[0.02, 0.92, -5.75]}>
        <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.contactShadowMat}>
          <planeGeometry args={[0.56, 0.34]} />
        </mesh>

        {/* Precision Black-Anodized V-Block Stand + Beveled Base Flange + Socket Bolts + Knurled Clamp */}
        <mesh position={[-0.08, 0.007, 0]} geometry={geometries.standFlangeGeo} material={materials.darkFrameMat} castShadow receiveShadow />
        {[
          [-0.15, 0.015, -0.055],
          [-0.01, 0.015, -0.055],
          [-0.15, 0.015, 0.055],
          [-0.01, 0.015, 0.055],
        ].map(([bx, by, bz], idx) => (
          <mesh key={idx} position={[bx, by, bz]} material={materials.satinChromeMat}>
            <cylinderGeometry args={[0.005, 0.005, 0.006, 10]} />
          </mesh>
        ))}
        <mesh position={[-0.08, 0.008, 0]} geometry={geometries.standGeo} material={materials.castWrinkleMat} castShadow receiveShadow />
        <mesh position={[-0.08, 0.066, 0.066]} rotation={[Math.PI / 2, 0, 0]} material={materials.knurledChromeMat} castShadow>
          <cylinderGeometry args={[0.015, 0.015, 0.024, 18]} />
        </mesh>
        <mesh position={[-0.08, 0.075, -0.056]} material={materials.brassMat} castShadow>
          <boxGeometry args={[0.036, 0.034, 0.018]} />
        </mesh>

        {/* Sculpted Forged Satin-Chrome C-Frame + Forged Inner Web Recess */}
        <mesh
          position={[0, 0.04, 0]}
          geometry={geometries.cFrameGeo}
          material={materials.satinChromeMat}
          castShadow
        />
        <mesh
          position={[0, 0.04, 0]}
          geometry={geometries.cFramePocketGeo}
          material={materials.darkFrameMat}
        />

        {/* Thermal-Insulating Rubber Grip Pads & Laser-Etched CAL-014 Spec Plate */}
        <mesh position={[-0.175, 0.145, 0]} geometry={geometries.gripPadGeo} material={materials.rubberMat} castShadow />
        <mesh position={[-0.175, 0.145, 0.019]} material={materials.specPlateMat}>
          <planeGeometry args={[0.052, 0.024]} />
        </mesh>

        {/* Hardened Carbide Anvil Pad + Brass Collar + Moving Spindle */}
        <mesh
          position={[-0.114, 0.15, 0]}
          rotation={[0, 0, Math.PI / 2]}
          material={materials.brassMat}
        >
          <cylinderGeometry args={[0.011, 0.011, 0.012, 20]} />
        </mesh>
        <mesh
          position={[-0.102, 0.15, 0]}
          rotation={[0, 0, Math.PI / 2]}
          material={materials.darkFrameMat}
        >
          <cylinderGeometry args={[0.0085, 0.0085, 0.014, 20]} />
        </mesh>
        <mesh
          ref={spindleRef}
          position={[0.045, 0.15, 0]}
          rotation={[0, 0, Math.PI / 2]}
          material={materials.satinChromeMat}
          castShadow
        >
          <cylinderGeometry args={[0.0085, 0.0085, 0.15, 24]} />
        </mesh>

        {/* Graduated Vernier Barrel Sleeve (0..25 mm Markings) */}
        <mesh
          position={[0.115, 0.15, 0]}
          rotation={[0, 0, -Math.PI / 2]}
          material={materials.sleeveScaleMat}
          castShadow
        >
          <cylinderGeometry args={[0.0155, 0.0155, 0.095, 28]} />
        </mesh>

        {/* Diamond-Knurled Rotating Thimble, Ratchet Cap & BNC Strain-Relief Boot */}
        <mesh
          ref={thimbleRef}
          position={[0.185, 0.15, 0]}
          geometry={geometries.thimbleGeo}
          material={materials.knurledChromeMat}
          castShadow
        />
        <mesh position={[0.312, 0.15, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.rubberMat} castShadow>
          <cylinderGeometry args={[0.008, 0.012, 0.026, 16]} />
        </mesh>

        {/* Micrometer Spindle Lock Lever */}
        <mesh position={[0.135, 0.198, 0.016]} rotation={[0, 0, 0.25]} material={materials.darkFrameMat}>
          <boxGeometry args={[0.042, 0.012, 0.012]} />
        </mesh>

        {/* Grade 0 Master Ring Gauge Specimen with Laser-Etched Face Markings */}
        <group position={[-0.045, 0.145, 0]}>
          <mesh geometry={geometries.masterRingGeo} material={materials.brassMat} castShadow />
          <mesh position={[0, 0, 0.024]} geometry={geometries.ringFaceGeo} material={materials.ringFaceMat} />
        </group>

        {/* Integrated Digital Micrometer Readout Pod with Recessed Bezel, Corner Micro-Screws, Tactile Buttons & Glass Lens */}
        <group position={[-0.01, 0.252, 0.012]}>
          <mesh geometry={geometries.podHousingGeo} material={materials.darkFrameMat} castShadow />
          {/* Inner Recessed Display Bezel Frame */}
          <mesh position={[0, 0.004, 0.0155]} material={materials.castWrinkleMat}>
            <boxGeometry args={[0.114, 0.054, 0.006]} />
          </mesh>
          <mesh position={[0, 0.004, 0.019]} material={materials.podScreenMat}>
            <planeGeometry args={[0.102, 0.044]} />
          </mesh>
          <mesh position={[0, 0.004, 0.02]} material={materials.dialCrystalMat}>
            <planeGeometry args={[0.104, 0.046]} />
          </mesh>
          {/* 4 Corner Bezel Micro-Screws */}
          {[
            [-0.054, 0.025],
            [0.054, 0.025],
            [-0.054, -0.022],
            [0.054, -0.022],
          ].map(([sx, sy], idx) => (
            <mesh key={idx} position={[sx, sy, 0.018]} rotation={[Math.PI / 2, 0, 0]} material={materials.satinChromeMat}>
              <cylinderGeometry args={[0.0024, 0.0024, 0.003, 10]} />
            </mesh>
          ))}
          {[-0.032, 0, 0.032].map((bx, idx) => (
            <mesh key={idx} position={[bx, -0.026, 0.0185]} material={idx === 1 ? materials.brassMat : materials.satinChromeMat}>
              <boxGeometry args={[0.018, 0.005, 0.004]} />
            </mesh>
          ))}
        </group>

        {mountCalCard && (
          <SpatialAnnotation
            position={[0.14, 0.22, 0.0]}
            visible={showCalCard}
            identifier="BAY 02 / MASTER PLATE"
            identifierTone="steel"
            title="CAL-014"
            subtitle="Digital Bore Micrometer (25–50 mm)"
            specs={[
              { label: 'AS-FOUND BIAS', value: '+0.018 mm', tone: 'amber' },
              { label: 'TOLERANCE LIMIT', value: '±0.005 mm' },
              { label: 'STATUS', value: 'OUTSIDE TOLERANCE', tone: 'amber' },
            ]}
          />
        )}
      </group>

      {/* GRANITE-BASE COMPARATOR DIAL STAND ([0.44, 0.92, -5.65]) */}
      <group position={[0.44, 0.92, -5.65]} rotation={[0, -0.35, 0]}>
        <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.contactShadowMat}>
          <planeGeometry args={[0.26, 0.22]} />
        </mesh>
        <mesh position={[0, 0.032, 0]} geometry={geometries.dialBaseGeo} material={materials.graniteMat} castShadow receiveShadow />
        <mesh position={[0, 0.068, 0]} material={materials.satinChromeMat}>
          <boxGeometry args={[0.11, 0.008, 0.085]} />
        </mesh>
        {/* Ground Stainless Reference Gauge Block resting beneath Indicator Plunger */}
        <mesh position={[-0.042, 0.086, 0.015]} material={materials.satinChromeMat} castShadow>
          <boxGeometry args={[0.032, 0.028, 0.024]} />
        </mesh>
        {/* Vertical Column + Rack-and-Pinion Fine Elevation Knob */}
        <mesh position={[0.045, 0.23, -0.02]} material={materials.satinChromeMat} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.34, 18]} />
        </mesh>
        <mesh
          position={[-0.02, 0.34, 0.005]}
          rotation={[0, 0, Math.PI / 2]}
          material={materials.satinChromeMat}
          castShadow
        >
          <cylinderGeometry args={[0.0085, 0.0085, 0.16, 14]} />
        </mesh>
        <mesh position={[0.045, 0.34, -0.02]} geometry={geometries.clampBlockGeo} material={materials.castWrinkleMat} castShadow />
        <mesh position={[0.075, 0.34, -0.02]} rotation={[0, 0, Math.PI / 2]} material={materials.knurledChromeMat}>
          <cylinderGeometry args={[0.016, 0.016, 0.024, 18]} />
        </mesh>

        {/* Machined Brass Dial Housing + Knurled Bezel + Plunger Stem + Crystal */}
        <group position={[-0.042, 0.31, 0.015]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.brassMat} castShadow>
            <cylinderGeometry args={[0.074, 0.074, 0.026, 36]} />
          </mesh>
          <mesh position={[0, 0, 0.013]} material={materials.knurledChromeMat}>
            <torusGeometry args={[0.071, 0.0065, 12, 42]} />
          </mesh>
          <mesh position={[0.056, 0.048, 0.012]} rotation={[0, 0, -0.7]} material={materials.knurledChromeMat}>
            <cylinderGeometry args={[0.008, 0.008, 0.018, 12]} />
          </mesh>
          <mesh position={[0, 0, 0.014]} material={materials.dialFaceMat}>
            <circleGeometry args={[0.065, 36]} />
          </mesh>
          <group ref={dialNeedleRef} position={[0, 0, 0.016]}>
            <mesh position={[0, 0.022, 0]}>
              <boxGeometry args={[0.004, 0.052, 0.002]} />
              <meshStandardMaterial color="#b91c1c" roughness={0.3} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.darkFrameMat}>
              <cylinderGeometry args={[0.008, 0.008, 0.004, 16]} />
            </mesh>
          </group>
          <mesh position={[0, 0, 0.022]} material={materials.dialCrystalMat} renderOrder={4}>
            <circleGeometry args={[0.067, 36]} />
          </mesh>
          <mesh position={[0, -0.135, 0]} material={materials.satinChromeMat} castShadow>
            <cylinderGeometry args={[0.006, 0.0045, 0.14, 14]} />
          </mesh>
          <mesh position={[0, -0.206, 0]} material={materials.brassMat}>
            <sphereGeometry args={[0.0065, 14, 14]} />
          </mesh>
        </group>
      </group>

      {/* BENCHTOP REFERENCE ANALYZER & INSPECTION BEACON ([-0.56, 0.92, -5.92]) */}
      <group position={[-0.56, 0.92, -5.92]} rotation={[0, 0.32, 0]}>
        <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.contactShadowMat}>
          <planeGeometry args={[0.52, 0.5]} />
        </mesh>
        <mesh geometry={geometries.consoleGeo} material={materials.castWrinkleMat} castShadow receiveShadow />
        <mesh position={[0, 0.146, 0.115]} rotation={[-0.58, 0, 0]} geometry={geometries.bezelFrameGeo} material={materials.darkFrameMat} />
        <mesh position={[0, 0.149, 0.123]} rotation={[-0.58, 0, 0]} material={materials.consoleScreenMat}>
          <planeGeometry args={[0.295, 0.18]} />
        </mesh>

        <instancedMesh
          ref={keypadRef}
          args={[undefined, materials.satinChromeMat, 8]}
          castShadow
        >
          <boxGeometry args={[0.036, 0.012, 0.022]} />
        </instancedMesh>

        <mesh position={[0.14, 0.11, -0.08]} rotation={[0, 0, Math.PI / 2]} material={materials.satinChromeMat}>
          <cylinderGeometry args={[0.015, 0.015, 0.035, 16]} />
        </mesh>
        <mesh position={[0.165, 0.11, -0.08]} rotation={[0, 0, Math.PI / 2]} material={materials.darkFrameMat}>
          <cylinderGeometry args={[0.009, 0.013, 0.026, 14]} />
        </mesh>

        <group position={[0.11, 0.23, -0.08]}>
          <mesh position={[0, 0.025, 0]} material={materials.satinChromeMat} castShadow>
            <cylinderGeometry args={[0.029, 0.033, 0.05, 22]} />
          </mesh>
          <mesh position={[0, 0.05, 0]} geometry={geometries.beaconDomeGeo}>
            <meshStandardMaterial
              ref={beaconMatRef}
              color="#315b72"
              emissive="#315b72"
              emissiveIntensity={0.55}
              roughness={0.18}
              metalness={0.1}
            />
          </mesh>
          <pointLight
            ref={beaconLightRef}
            position={[0, 0.12, 0]}
            color="#315b72"
            intensity={0.2}
            distance={2.6}
            decay={2}
          />
        </group>
      </group>

      {/* Armored Braided Cable connecting CAL-014 to Benchtop Analyzer */}
      <mesh geometry={geometries.cableGeo} material={materials.cableMat} castShadow />

      {/* Cleanroom Solvent Bottle + Printed Audit Clipboard (Left Rear of Bay 02 Plate) */}
      <group position={[-0.98, 0.92, -6.08]}>
        <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.contactShadowMat}>
          <planeGeometry args={[0.16, 0.16]} />
        </mesh>
        <mesh geometry={geometries.bottleGeo} material={materials.hdpeBottleMat} castShadow />
        <mesh position={[0, 0.165, 0]} material={materials.darkFrameMat}>
          <cylinderGeometry args={[0.017, 0.018, 0.032, 16]} />
        </mesh>
      </group>
      <group position={[-0.95, 0.928, -5.58]} rotation={[-Math.PI / 2, 0, 0.28]}>
        <mesh material={materials.darkFrameMat} castShadow>
          <boxGeometry args={[0.21, 0.28, 0.008]} />
        </mesh>
        <mesh position={[0, 0, 0.006]} material={materials.calCertMat}>
          <planeGeometry args={[0.19, 0.25]} />
        </mesh>
      </group>

      {/* Open Hinged Walnut Gauge Block Case with Brass Hinges & Baize Liner ([0.74, 0.92, -5.92]) */}
      <group position={[0.74, 0.92, -5.92]} rotation={[0, -0.25, 0]}>
        <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.contactShadowMat}>
          <planeGeometry args={[0.48, 0.36]} />
        </mesh>
        <mesh position={[0, 0.024, 0]} geometry={geometries.walnutBaseGeo} material={materials.walnutMat} castShadow receiveShadow />
        <mesh position={[0, 0.049, 0]} material={materials.baizeMat}>
          <boxGeometry args={[0.31, 0.004, 0.19]} />
        </mesh>
        <mesh position={[0, 0.034, 0.112]} material={materials.brassMat}>
          <boxGeometry args={[0.038, 0.022, 0.008]} />
        </mesh>
        {[-0.1, 0.1].map((hx, idx) => (
          <mesh key={idx} position={[hx, 0.048, -0.11]} rotation={[0, 0, Math.PI / 2]} material={materials.brassMat}>
            <cylinderGeometry args={[0.006, 0.006, 0.028, 12]} />
          </mesh>
        ))}
        <group position={[0, 0.048, -0.105]} rotation={[-1.78, 0, 0]}>
          <mesh position={[0, 0.015, 0.105]} geometry={geometries.walnutLidGeo} material={materials.walnutMat} castShadow />
        </group>
        {[-0.1, -0.06, -0.02, 0.02, 0.06, 0.1].map((gx, idx) => (
          <mesh
            key={idx}
            position={[gx, 0.057, 0]}
            material={materials.satinChromeMat}
            castShadow
          >
            <boxGeometry args={[0.022, 0.012, 0.08 + idx * 0.012]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
