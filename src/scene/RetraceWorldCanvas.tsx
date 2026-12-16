import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette, N8AO, Noise, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import {
  sampleCameraRigAtProgress,
  _currentTarget,
  _desiredPos,
  _desiredTarget,
  _nextDesiredPos,
  _tangentVec,
  _toTargetVec,
  applyMonitorCameraSolve,
  computeResponsiveFov,
} from './cameraRig';
import { LabArchitecture } from './models/LabArchitecture';
import { CalibrationBenchHero } from './models/CalibrationBenchHero';
import { HistoricalTraceBay } from './models/HistoricalTraceBay';
import { WorkstationBay } from './models/WorkstationBay';
import type { TransitionSnapshot } from './transitionStateMachine';

interface RetraceWorldCanvasProps {
  progressRef: React.MutableRefObject<number>;
  transitionRef: React.MutableRefObject<TransitionSnapshot>;
  labVisible: boolean;
  reducedMotion: boolean;
  onSceneReady: () => void;
  onContextLostFallback?: () => void;
}

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

/**
 * Builds an off-screen architectural laboratory IBL scene for PMREM reflections:
 * cool north-daylight curtain windows on -X, crisp warm morning sun bounce,
 * recessed cleanroom linear ceiling troffers, and dark floor bounce.
 */
function createArchitecturalLabEnvScene(): {
  scene: THREE.Scene;
  dispose: () => void;
} {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#dce6ee');

  const disposables: Array<{ dispose: () => void }> = [];
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const planeGeo = new THREE.PlaneGeometry(1, 1);
  disposables.push(boxGeo, planeGeo);

  const floorMat = new THREE.MeshBasicMaterial({ color: '#9aa4ae' });
  const floor = new THREE.Mesh(planeGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -4, 0);
  floor.scale.set(28, 28, 1);
  envScene.add(floor);
  disposables.push(floorMat);

  const skyMat = new THREE.MeshBasicMaterial({ color: '#e4ecf2' });
  const sky = new THREE.Mesh(planeGeo, skyMat);
  sky.rotation.x = Math.PI / 2;
  sky.position.set(0, 8, 0);
  sky.scale.set(28, 28, 1);
  envScene.add(sky);
  disposables.push(skyMat);

  const windowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 3.55, 3.75) });
  disposables.push(windowMat);
  for (let z = -12; z <= 10; z += 3.6) {
    const win = new THREE.Mesh(boxGeo, windowMat);
    win.position.set(-10, 2.5, z);
    win.scale.set(0.2, 4.4, 2.6);
    envScene.add(win);
  }

  // Opposite clerestory reflection strip for balanced metallic highlights on both sides of CAL-014 & CMM-03
  const eastWindowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.3, 2.45) });
  disposables.push(eastWindowMat);
  for (let z = -10; z <= 8; z += 4.5) {
    const eWin = new THREE.Mesh(boxGeo, eastWindowMat);
    eWin.position.set(10, 3.4, z);
    eWin.scale.set(0.2, 2.4, 2.8);
    envScene.add(eWin);
  }

  const trofferMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.1, 3.05, 2.95) });
  disposables.push(trofferMat);
  for (const x of [-3.6, 0, 3.6]) {
    for (let z = -10; z <= 10; z += 4.2) {
      const strip = new THREE.Mesh(boxGeo, trofferMat);
      strip.position.set(x, 6.2, z);
      strip.scale.set(0.32, 0.14, 2.8);
      envScene.add(strip);
    }
  }

  const sunMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5.0, 4.6, 4.0) });
  const sun = new THREE.Mesh(boxGeo, sunMat);
  sun.position.set(-11, 7.5, 9);
  sun.scale.set(2.4, 2.4, 2.4);
  envScene.add(sun);
  disposables.push(sunMat);

  return {
    scene: envScene,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

function EnvironmentAndRig({
  progressRef,
  transitionRef,
  labVisible,
  reducedMotion,
  isSoftwareGl,
  onSceneReady,
}: {
  progressRef: React.MutableRefObject<number>;
  transitionRef: React.MutableRefObject<TransitionSnapshot>;
  labVisible: boolean;
  reducedMotion: boolean;
  isSoftwareGl: boolean;
  onSceneReady: () => void;
}) {
  const { gl, scene, camera, size, invalidate } = useThree();
  const pointerRef = useRef({ x: 0, y: 0 });
  const rollRef = useRef(0);
  const compiledRef = useRef(false);
  const monitorScreenRef = useRef<THREE.Object3D | null>(null);
  const lastProgressRef = useRef<number>(progressRef.current);

  useEffect(() => {
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
    }

    const pmrem = new THREE.PMREMGenerator(gl);
    const archEnv = createArchitecturalLabEnvScene();
    const envTarget = pmrem.fromScene(archEnv.scene, 0.032);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.84;

    archEnv.dispose();
    pmrem.dispose();

    return () => {
      scene.environment = null;
      envTarget.dispose();
    };
  }, [gl, isSoftwareGl, scene]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointerRef.current.y = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, []);

  useEffect(() => {
    if (!compiledRef.current) {
      compiledRef.current = true;
      if (!isSoftwareGl) {
        try {
          gl.compile(scene, camera);
        } catch {
          // Ignore compile edge cases
        }
      }
      const id = window.requestAnimationFrame(() => {
        onSceneReady();
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [camera, gl, isSoftwareGl, onSceneReady, scene]);

  // Wake R3F renderer immediately whenever lab becomes visible again or retrace:render fires
  useEffect(() => {
    if (labVisible) {
      invalidate();
    }
  }, [invalidate, labVisible]);

  // Software-WebGL afterDraw pacer: prevents SwiftShader from starving Chromium compositor/screenshots
  const pacerTimeoutRef = useRef<number>(0);
  const activeUntilRef = useRef<number>(performance.now() + 900);
  const pacerBusyRef = useRef<boolean>(false);

  useEffect(() => {
    if (!isSoftwareGl) return;
    const wake = () => {
      activeUntilRef.current = performance.now() + 1100;
      if (labVisible && !pacerBusyRef.current) {
        invalidate();
      }
    };
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', wake);
    window.addEventListener('retrace:render', wake);
    return () => {
      window.clearTimeout(pacerTimeoutRef.current);
      pacerBusyRef.current = false;
      window.removeEventListener('scroll', wake);
      window.removeEventListener('resize', wake);
      window.removeEventListener('retrace:render', wake);
    };
  }, [invalidate, isSoftwareGl, labVisible]);

  useFrame((_, rawDelta) => {
    const delta = isSoftwareGl ? Math.min(rawDelta, 0.18) : Math.min(rawDelta, 0.05);
    const p = THREE.MathUtils.clamp(progressRef.current, 0, 1);
    const largeJump = Math.abs(p - lastProgressRef.current) > (isSoftwareGl ? 0.12 : 0.22);
    lastProgressRef.current = p;
    const tSnap = transitionRef.current;

    if (!monitorScreenRef.current) {
      monitorScreenRef.current = scene.getObjectByName('WorkstationMonitorScreen') ?? null;
    }

    const aspect = size.width / Math.max(1, size.height);
    const targetFov = computeResponsiveFov(aspect, p);

    if (camera instanceof THREE.PerspectiveCamera) {
      if (Math.abs(camera.fov - targetFov) > 0.02) {
        camera.fov =
          reducedMotion ||
          largeJump ||
          (tSnap.direction === 'reverse' && tSnap.phase === 'BLACKOUT')
            ? targetFov
            : THREE.MathUtils.damp(camera.fov, targetFov, 7, delta);
        camera.updateProjectionMatrix();
      }
    }

    sampleCameraRigAtProgress(p, _desiredPos, _desiredTarget);

    // Zero out parallax once we enter MONITOR_ALIGNMENT so alignment is strictly perpendicular
    if (!reducedMotion) {
      const parallaxStrength = (1 - THREE.MathUtils.smoothstep(p, 0.85, 0.915)) * 0.055;
      _desiredPos.x += pointerRef.current.x * parallaxStrength;
      _desiredPos.y -= pointerRef.current.y * parallaxStrength * 0.65;
    }

    // Solve perpendicular monitor alignment + screen push-in using actual monitor screen mesh transform
    applyMonitorCameraSolve({
      progress: p,
      pushProgress: tSnap.pushProgress,
      fovDeg: camera instanceof THREE.PerspectiveCamera ? camera.fov : targetFov,
      aspect,
      screenObj: monitorScreenRef.current,
      outPos: _desiredPos,
      outTarget: _desiredTarget,
    });

    // Snap cleanly on large programmatic jumps or during reverse BLACKOUT before curtain lifts
    const snapImmediate =
      reducedMotion ||
      largeJump ||
      (tSnap.direction === 'reverse' && tSnap.phase === 'BLACKOUT');

    if (snapImmediate) {
      camera.position.copy(_desiredPos);
      _currentTarget.copy(_desiredTarget);
    } else {
      // Responsive damping during MONITOR_ALIGNMENT and GSAP push-in / pull-out so GSAP drives exact motion
      const dampLambda =
        tSnap.phase === 'SCREEN_PUSH_IN' || tSnap.pushProgress > 0.001
          ? 36
          : isSoftwareGl
            ? 16
            : p >= 0.915
              ? 12
              : 7.5;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredPos.x, dampLambda, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredPos.y, dampLambda, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredPos.z, dampLambda, delta);

      _currentTarget.x = THREE.MathUtils.damp(_currentTarget.x, _desiredTarget.x, dampLambda, delta);
      _currentTarget.y = THREE.MathUtils.damp(_currentTarget.y, _desiredTarget.y, dampLambda, delta);
      _currentTarget.z = THREE.MathUtils.damp(_currentTarget.z, _desiredTarget.z, dampLambda, delta);
    }

    camera.lookAt(_currentTarget);

    // Subtle cinematic Steadicam banking roll on lateral turns, settling completely flat by MONITOR_ALIGNMENT
    if (reducedMotion || p >= 0.915 || tSnap.pushProgress > 0) {
      rollRef.current = 0;
    } else {
      sampleCameraRigAtProgress(Math.min(1, p + 0.015), _nextDesiredPos);
      _tangentVec.subVectors(_nextDesiredPos, _desiredPos);
      if (_tangentVec.lengthSq() > 1e-6) {
        _tangentVec.normalize();
        _toTargetVec.subVectors(_desiredTarget, _desiredPos).normalize();
        const lateralTurn = _tangentVec.z * _toTargetVec.x - _tangentVec.x * _toTargetVec.z;
        const horizonAtten = 1 - THREE.MathUtils.smoothstep(p, 0.85, 0.915);
        const targetRoll = THREE.MathUtils.clamp(lateralTurn * 0.045, -0.028, 0.028) * horizonAtten;
        rollRef.current = THREE.MathUtils.damp(rollRef.current, targetRoll, 5.5, delta);
        camera.rotateZ(rollRef.current);
      }
    }

    // Pace subsequent software-WebGL frames with gl.fenceSync + cooldown after draw completes
    if (isSoftwareGl && labVisible) {
      const stillDamping =
        camera.position.distanceToSquared(_desiredPos) > 1e-4 ||
        _currentTarget.distanceToSquared(_desiredTarget) > 1e-4;
      const shouldContinue =
        tSnap.direction !== 'idle' ||
        stillDamping ||
        performance.now() < activeUntilRef.current;

      if (shouldContinue && !pacerBusyRef.current) {
        pacerBusyRef.current = true;
        window.clearTimeout(pacerTimeoutRef.current);
        const cooldownMs = tSnap.phase === 'SCREEN_PUSH_IN' || stillDamping ? 20 : 80;
        const context = gl.getContext() as WebGL2RenderingContext | null;
        if (!context || context.isContextLost()) {
          pacerBusyRef.current = false;
          return;
        }
        const sync = context.fenceSync
          ? context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0)
          : null;
        context.flush();

        const poll = () => {
          if (!sync || context.isContextLost()) {
            pacerTimeoutRef.current = window.setTimeout(() => {
              pacerBusyRef.current = false;
              invalidate();
            }, cooldownMs);
            return;
          }
          const status = context.getSyncParameter(sync, context.SYNC_STATUS);
          if (status === context.UNSIGNALED) {
            pacerTimeoutRef.current = window.setTimeout(poll, 5);
          } else {
            context.deleteSync(sync);
            pacerTimeoutRef.current = window.setTimeout(() => {
              pacerBusyRef.current = false;
              invalidate();
            }, cooldownMs);
          }
        };
        pacerTimeoutRef.current = window.setTimeout(poll, 5);
      }
    }
  });

  return null;
}

export function RetraceWorldCanvas({
  progressRef,
  transitionRef,
  labVisible,
  reducedMotion,
  onSceneReady,
  onContextLostFallback,
}: RetraceWorldCanvasProps) {
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);
  const [contextLost, setContextLost] = useState(false);
  const [maxAnisotropy, setMaxAnisotropy] = useState(8);

  if (contextLost) {
    return (
      <div
        className={`fixed inset-0 z-0 flex items-center justify-center bg-[#F7F7F4] p-8 text-center ${
          labVisible ? 'visible opacity-100' : 'invisible opacity-0 pointer-events-none'
        }`}
      >
        <div className="max-w-md space-y-4 rounded-[4px] border border-[#DDE1DC] bg-[#FFFFFF] p-6 shadow-sm">
          <img
            src="/src/assets/images/retrace_hero_lab_1797107805848.jpg"
            alt="ReTRACE calibration facility fallback view"
            className="aspect-video w-full rounded-[4px] object-cover"
          />
          <p className="text-sm text-[#515A55]">
            3D WebGL rendering was paused by the browser graphics driver. You can proceed directly
            into the ReTRACE investigation workspace.
          </p>
          {onContextLostFallback && (
            <button
              type="button"
              onClick={onContextLostFallback}
              className="rounded-[4px] bg-[#315B72] px-4 py-2 text-xs font-semibold text-white cursor-pointer transition-colors hover:bg-[#254759]"
            >
              Open Investigation Workspace
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="retrace-lab-viewport"
      aria-hidden={!labVisible}
      style={{
        visibility: labVisible ? 'visible' : 'hidden',
        opacity: labVisible ? 1 : 0,
      }}
      className="fixed inset-0 z-0 h-[100svh] w-full bg-[#DCE3E7] pointer-events-none"
    >
      <Canvas
        frameloop={!labVisible ? 'never' : isSoftwareGl ? 'demand' : 'always'}
        shadows={isSoftwareGl ? false : 'percentage'}
        dpr={isSoftwareGl ? 1 : [1, 2]}
        camera={{
          position: [3.4, 2.25, 25.5],
          fov: 45,
          near: 0.08,
          far: 150,
        }}
        gl={{
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 0.96,
        }}
        onCreated={({ gl }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
          setMaxAnisotropy(Math.min(8, gl.capabilities.getMaxAnisotropy()));

          const canvas = gl.domElement;
          const handleLost = (e: Event) => {
            e.preventDefault();
            setContextLost(true);
          };
          const handleRestored = () => {
            setContextLost(false);
          };
          canvas.addEventListener('webglcontextlost', handleLost, false);
          canvas.addEventListener('webglcontextrestored', handleRestored, false);
        }}
      >
        <color attach="background" args={['#DCE3E7']} />
        <fog attach="fog" args={['#DCE3E7', 28, 86]} />

        <hemisphereLight args={['#EEF4F9', '#BCC3C8', 0.65]} />

        <directionalLight
          position={[-16, 14, 18]}
          intensity={2.75}
          color="#FFF7EA"
          castShadow={!isSoftwareGl}
          shadow-mapSize={[2048, 2048]}
          shadow-camera-near={1}
          shadow-camera-far={65}
          shadow-camera-left={-18}
          shadow-camera-right={18}
          shadow-camera-top={18}
          shadow-camera-bottom={-18}
          shadow-bias={-0.00025}
          shadow-normalBias={0.012}
        />

        <directionalLight position={[12, 8, -10]} intensity={0.48} color="#CFE0EE" />

        {!isSoftwareGl && (
          <>
            <rectAreaLight
              position={[0, 4.9, -5.75]}
              rotation={[-Math.PI / 2, 0, 0]}
              width={4.2}
              height={1.4}
              intensity={2.7}
              color="#FFF9F0"
            />
            <rectAreaLight
              position={[-7.8, 2.7, -4.5]}
              rotation={[0, Math.PI / 2, 0]}
              width={10}
              height={3.2}
              intensity={2.2}
              color="#EEF5FB"
            />
            <rectAreaLight
              position={[-0.25, 4.8, -14.5]}
              rotation={[-Math.PI / 2, 0, 0]}
              width={3.0}
              height={1.2}
              intensity={2.2}
              color="#F7FAFC"
            />
          </>
        )}

        <spotLight
          position={[0.2, 4.8, -5.2]}
          angle={0.44}
          penumbra={0.72}
          intensity={3.5}
          distance={12}
          decay={1.6}
          color="#fff7ea"
        />

        <pointLight position={[-0.25, 4.4, -14.2]} intensity={1.7} distance={10} decay={1.7} color="#eef5ff" />

        <EnvironmentAndRig
          progressRef={progressRef}
          transitionRef={transitionRef}
          labVisible={labVisible}
          reducedMotion={reducedMotion}
          isSoftwareGl={isSoftwareGl}
          onSceneReady={onSceneReady}
        />

        <LabArchitecture
          progressRef={progressRef}
          isSoftwareGl={isSoftwareGl}
          maxAnisotropy={maxAnisotropy}
        />

        <CalibrationBenchHero
          progressRef={progressRef}
          isSoftwareGl={isSoftwareGl}
          maxAnisotropy={maxAnisotropy}
        />

        <HistoricalTraceBay
          progressRef={progressRef}
          maxAnisotropy={maxAnisotropy}
        />

        <WorkstationBay
          progressRef={progressRef}
          maxAnisotropy={maxAnisotropy}
        />

        {!isSoftwareGl && (
          <EffectComposer multisampling={0}>
            <N8AO aoRadius={0.72} intensity={1.05} distanceFalloff={0.85} />
            <Bloom
              luminanceThreshold={1.45}
              mipmapBlur
              intensity={0.09}
              radius={0.35}
            />
            <Vignette eskil={false} offset={0.24} darkness={0.14} />
            <Noise opacity={0.01} />
            <ToneMapping mode={ToneMappingMode.AGX} />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
