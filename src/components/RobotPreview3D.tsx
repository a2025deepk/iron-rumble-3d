import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { RobotFighter } from '../data/rosterAndStages';
import { buildHeavyweightRobot, ROBOT_BASE_HIPS_Y } from '../game/robotBuilder';

interface RobotPreview3DProps {
  fighter: RobotFighter;
  playerName: string;
  photoUrl?: string;
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const RobotPreview3D: React.FC<RobotPreview3DProps> = ({
  fighter,
  playerName,
  photoUrl,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const w = Math.max(260, container.clientWidth || 380);
    const h = Math.max(280, container.clientHeight || 380);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#081024');
    scene.fog = new THREE.FogExp2('#081024', 0.055);

    const camera = new THREE.PerspectiveCamera(36, w / h, 0.2, 50);
    camera.position.set(0, 1.98, 5.55);
    camera.lookAt(0, 1.48, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Studio Podium + Lighting
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.9);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff5e4, 2.3);
    key.position.set(3.5, 6.5, 4.5);
    scene.add(key);

    const rim = new THREE.PointLight(new THREE.Color(fighter.glowColor), 12, 16, 1.5);
    rim.position.set(-2.5, 2.8, -2.5);
    scene.add(rim);

    const rim2 = new THREE.PointLight(new THREE.Color(fighter.primaryColor), 9, 16, 1.5);
    rim2.position.set(2.5, 2.4, -2.2);
    scene.add(rim2);

    const podiumGeo = new THREE.CylinderGeometry(1.45, 1.65, 0.22, 32);
    const podiumMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.85,
      roughness: 0.25,
    });
    const podium = new THREE.Mesh(podiumGeo, podiumMat);
    podium.position.y = -0.11;
    scene.add(podium);

    const ringGeo = new THREE.TorusGeometry(1.48, 0.035, 10, 40);
    const ringMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(fighter.glowColor),
      emissive: new THREE.Color(fighter.glowColor),
      emissiveIntensity: 2.2,
    });
    const glowRing = new THREE.Mesh(ringGeo, ringMat);
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = 0.01;
    scene.add(glowRing);

    const rig = buildHeavyweightRobot(fighter, playerName, photoUrl, isSoftwareGl);
    // Heroic movie-poster championship stance matching reference image
    rig.leftShoulder.rotation.x = -0.18;
    rig.leftShoulder.rotation.z = 0.24;
    rig.leftElbow.rotation.x = -0.42;
    rig.rightShoulder.rotation.x = -0.18;
    rig.rightShoulder.rotation.z = -0.24;
    rig.rightElbow.rotation.x = -0.42;
    rig.leftHip.rotation.z = -0.06;
    rig.rightHip.rotation.z = 0.06;
    scene.add(rig.root);

    let disposed = false;
    let frameId = 0;
    let angle = 0.25;
    let dragging = false;
    let lastX = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      angle += dx * 0.012;
    };
    const onPointerUp = () => {
      dragging = false;
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (disposed || !container) return;
      const nw = Math.max(240, container.clientWidth);
      const nh = Math.max(240, container.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    let lastTime = performance.now();
    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 90);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 90);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (!dragging) angle += dt * 0.48;
      rig.root.rotation.y = angle;
      rig.hips.position.y = ROBOT_BASE_HIPS_Y + Math.sin(now * 0.003) * 0.025;

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(() => tick(performance.now()));
      else frameId = requestAnimationFrame(tick);
    };

    tick(lastTime);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      rig.dispose();
      podiumGeo.dispose();
      podiumMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      scene.environment?.dispose();
      renderer.dispose();
    };
  }, [fighter, playerName, photoUrl]);

  return (
    <div
      ref={containerRef}
      className="h-[340px] w-full cursor-grab overflow-hidden rounded-2xl border border-cyan-500/35 bg-[#081024] active:cursor-grabbing sm:h-[420px]"
    />
  );
};
