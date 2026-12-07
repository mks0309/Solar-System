import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { getBodySceneRadius } from '../astronomy/ephemeris';
import { BODY_MAP, BodyId, PlanetId } from '../astronomy/planetsData';
import { CameraPreset, SimulationRefs } from './types';

interface CameraRigProps {
  simRefs: React.MutableRefObject<SimulationRefs>;
  selectedBody: BodyId;
  cameraPreset: CameraPreset;
  cameraTrigger: number;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export const CameraRig: React.FC<CameraRigProps> = ({
  simRefs,
  selectedBody,
  cameraPreset,
  cameraTrigger,
}) => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();

  const animRef = useRef({
    active: false,
    progress: 0,
    duration: 1.35,
    startPos: new THREE.Vector3(),
    endOffset: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    arcHeight: 4,
    isFixedTarget: false,
    fixedTarget: new THREE.Vector3(),
  });

  const prevTrackedPosRef = useRef<THREE.Vector3>(new THREE.Vector3());
  const hasPrevTrackedRef = useRef(false);
  const userInteractingRef = useRef(false);
  const driftAngleRef = useRef(0.45);

  const getBodyWorldPos = (id: BodyId, out = new THREE.Vector3()): THREE.Vector3 => {
    if (id === 'sun') return out.set(0, 0, 0);
    return out.copy(simRefs.current.planetPositions[id as PlanetId]);
  };

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    const anim = animRef.current;
    anim.startPos.copy(camera.position);
    anim.startTarget.copy(controls.target);
    anim.progress = 0;
    anim.active = true;

    if (cameraPreset === 'topdown' && selectedBody === 'sun') {
      anim.isFixedTarget = true;
      anim.fixedTarget.set(0, 0, 0);
      anim.endOffset.set(0, 168, 8);
      anim.duration = 1.45;
      anim.arcHeight = 14;
    } else if (cameraPreset === 'inner' && selectedBody === 'sun') {
      anim.isFixedTarget = true;
      anim.fixedTarget.set(0, 0, 0);
      anim.endOffset.set(22, 16, 30);
      anim.duration = 1.35;
      anim.arcHeight = 6;
    } else if (cameraPreset === 'overview' && selectedBody === 'sun') {
      anim.isFixedTarget = true;
      anim.fixedTarget.set(0, 0, 0);
      anim.endOffset.set(42, 46, 86);
      anim.duration = 1.5;
      anim.arcHeight = 10;
    } else if (cameraPreset === 'cinematic' && selectedBody === 'sun') {
      anim.isFixedTarget = true;
      anim.fixedTarget.set(0, 0, 0);
      anim.endOffset.set(52, 26, 68);
      anim.duration = 1.4;
      anim.arcHeight = 8;
    } else {
      anim.isFixedTarget = false;
      const spec = BODY_MAP[selectedBody];
      const radius = getBodySceneRadius(selectedBody, simRefs.current.scaleMix);
      const bodyPos = getBodyWorldPos(selectedBody);

      // Compensate framing distance on portrait mobile viewports so planets never clip horizontally
      const aspect =
        camera instanceof THREE.PerspectiveCamera ? camera.aspect : window.innerWidth / Math.max(window.innerHeight, 1);
      const portraitBoost = aspect < 1 ? Math.min(1.85, 1.08 / Math.max(aspect, 0.45)) : 1.0;

      const distMult =
        selectedBody === 'sun'
          ? 3.9
          : selectedBody === 'saturn'
            ? 5.5
            : spec.hasRings
              ? 4.8
              : 4.0;
      const dist = radius * distMult * portraitBoost;

      let toSun = new THREE.Vector3(0, 0, 0).sub(bodyPos);
      if (toSun.lengthSq() < 0.001) {
        toSun.set(0.6, 0.25, 0.8);
      }
      toSun.normalize();

      // Dramatic three-quarter lighting: Earth shows glowing night city lights, Saturn shows crisp ring shadow
      const angle =
        selectedBody === 'saturn' ? 1.32 : selectedBody === 'earth' ? 1.28 : 1.02;
      const sideDir = toSun.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
      const elev = selectedBody === 'saturn' ? 0.42 : 0.24;

      anim.endOffset.set(sideDir.x * dist, dist * elev, sideDir.z * dist);
      anim.duration = 1.4;
      anim.arcHeight = Math.min(18, anim.startPos.distanceTo(bodyPos) * 0.12);
    }

    getBodyWorldPos(selectedBody, prevTrackedPosRef.current);
    hasPrevTrackedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBody, cameraPreset, cameraTrigger]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const onStart = () => {
      userInteractingRef.current = true;
      animRef.current.active = false;
    };
    const onEnd = () => {
      userInteractingRef.current = false;
    };
    controls.addEventListener('start', onStart);
    controls.addEventListener('end', onEnd);
    return () => {
      controls.removeEventListener('start', onStart);
      controls.removeEventListener('end', onEnd);
    };
  }, []);

  const currentTargetPos = useRef(new THREE.Vector3());
  const deltaVec = useRef(new THREE.Vector3());
  const desiredEndPos = useRef(new THREE.Vector3());

  useFrame((_, rawDelta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const delta = Math.min(rawDelta, 0.05);

    const bodyPos = getBodyWorldPos(selectedBody, currentTargetPos.current);
    const anim = animRef.current;

    if (anim.active) {
      anim.progress = Math.min(1, anim.progress + delta / anim.duration);
      const eased = easeInOutCubic(anim.progress);

      const targetDest = anim.isFixedTarget ? anim.fixedTarget : bodyPos;
      desiredEndPos.current.copy(targetDest).add(anim.endOffset);

      camera.position.lerpVectors(anim.startPos, desiredEndPos.current, eased);
      camera.position.y += Math.sin(eased * Math.PI) * anim.arcHeight;
      controls.target.lerpVectors(anim.startTarget, targetDest, eased);

      if (anim.progress >= 1) {
        anim.active = false;
      }
      prevTrackedPosRef.current.copy(bodyPos);
      hasPrevTrackedRef.current = true;
    } else {
      if (selectedBody !== 'sun' && hasPrevTrackedRef.current) {
        deltaVec.current.copy(bodyPos).sub(prevTrackedPosRef.current);
        camera.position.add(deltaVec.current);
        controls.target.add(deltaVec.current);
      }
      prevTrackedPosRef.current.copy(bodyPos);
      hasPrevTrackedRef.current = true;

      if (cameraPreset === 'cinematic' && !userInteractingRef.current) {
        driftAngleRef.current += delta * 0.085;
        const focusCenter = selectedBody === 'sun' ? new THREE.Vector3(0, 0, 0) : bodyPos;
        const offset = camera.position.clone().sub(focusCenter);
        offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), delta * 0.09);
        camera.position.copy(focusCenter).add(offset);
      }
    }

    const r = getBodySceneRadius(selectedBody, simRefs.current.scaleMix);
    controls.minDistance = Math.max(1.1, r * 1.65);
    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.055}
      rotateSpeed={0.62}
      zoomSpeed={0.85}
      panSpeed={0.65}
      maxDistance={320}
    />
  );
};
