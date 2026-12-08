import * as THREE from 'three';
import type { ArenaStage } from '../data/rosterAndStages';

export interface RingArena {
  group: THREE.Group;
  ropes: THREE.Mesh[];
  spotlights: THREE.Mesh[];
  crowdFlashes: THREE.InstancedMesh;
  flashMeta: { pos: THREE.Vector3; phase: number; speed: number }[];
  updateEffects: (elapsed: number, ropeShake: number) => void;
  dispose: () => void;
}

function createMatTexture(stage: ArenaStage, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Base wrestling canvas mat
  ctx.fillStyle = stage.matColor;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle canvas weave & scuff texture
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.045)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 1024; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  // Outer colored border frame
  ctx.strokeStyle = stage.matAccent;
  ctx.lineWidth = 28;
  ctx.strokeRect(46, 46, 932, 932);

  // Inner sharp line
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.lineWidth = 6;
  ctx.strokeRect(86, 86, 852, 852);

  // Center Championship Circle Emblem
  ctx.save();
  ctx.translate(512, 512);
  ctx.beginPath();
  ctx.arc(0, 0, 210, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = stage.matAccent;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 175, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = stage.neonPrimary;
  ctx.stroke();

  ctx.fillStyle = stage.matAccent;
  ctx.font = 'italic 700 66px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('IRON RUMBLE', 0, -24);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 34px "Chakra Petch", sans-serif';
  ctx.fillText(`STAGE ${stage.stageNumber}`, 0, 38);

  ctx.fillStyle = 'rgba(15,23,42,0.55)';
  ctx.font = '600 22px "Chakra Petch", sans-serif';
  ctx.fillText(stage.name, 0, 82);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createApronTexture(stage: ArenaStage, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, '#070b14');
  grad.addColorStop(0.5, stage.matAccent);
  grad.addColorStop(1, '#070b14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.fillStyle = stage.neonPrimary;
  ctx.fillRect(0, 0, 1024, 14);
  ctx.fillStyle = stage.neonSecondary;
  ctx.fillRect(0, 242, 1024, 14);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 700 78px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('IRON RUMBLE 3D', 512, 106);

  ctx.fillStyle = '#fde047';
  ctx.font = '700 36px "Chakra Petch", sans-serif';
  ctx.fillText(`STAGE ${stage.stageNumber} · ${stage.name}`, 512, 184);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createJumbotronTexture(stage: ArenaStage, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 1024, 512);
  bg.addColorStop(0, '#060c1f');
  bg.addColorStop(0.5, stage.matAccent);
  bg.addColorStop(1, '#060c1f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Diagonal stage stripes
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let i = -200; i < 1200; i += 120) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 55, 0);
    ctx.lineTo(i - 95, 512);
    ctx.lineTo(i - 150, 512);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = stage.neonPrimary;
  ctx.lineWidth = 14;
  ctx.strokeRect(16, 16, 992, 480);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 700 124px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VS', 512, 190);

  ctx.fillStyle = '#fde047';
  ctx.font = '700 54px "Chakra Petch", sans-serif';
  ctx.fillText(stage.name, 512, 330);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 32px "Chakra Petch", sans-serif';
  ctx.fillText(`${stage.city} · CHAMPIONSHIP ARENA`, 512, 405);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function buildWrestlingStadium(
  stage: ArenaStage,
  maxAnisotropy: number,
  isSoftwareGl = false
): RingArena {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const ropes: THREE.Mesh[] = [];
  const spotlights: THREE.Mesh[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const RING_HALF = 4.2; // 8.4m x 8.4m big pro ring for 8-foot giant robots!

  // 1. Stadium Floor around the ring
  const floor = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(38, 48)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b101d,
        roughness: 0.78,
        metalness: 0.22,
      })
    )
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.05;
  floor.receiveShadow = true;
  group.add(floor);

  // 2. Elevated Wrestling Ring Mat (Top surface sits at y = 0.0!)
  const matTex = createMatTexture(stage, maxAnisotropy);
  const apronTex = createApronTexture(stage, maxAnisotropy);
  textures.push(matTex, apronTex);

  const matTopMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: matTex,
      roughness: 0.65,
      metalness: 0.06,
    })
  );
  const apronMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: apronTex,
      roughness: 0.45,
      metalness: 0.15,
    })
  );
  const deckBottomMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a }));

  const ringDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(RING_HALF * 2, 1.05, RING_HALF * 2)),
    [apronMat, apronMat, matTopMat, deckBottomMat, apronMat, apronMat]
  );
  ringDeck.position.y = -0.525;
  ringDeck.receiveShadow = true;
  group.add(ringDeck);

  // Steel Ring Steps on the front-left outside
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.88,
      roughness: 0.25,
    })
  );
  const step1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 0.35, 0.7)), steelMat);
  step1.position.set(-RING_HALF - 0.55, -0.88, 2.2);
  group.add(step1);
  const step2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.65, 0.65)), steelMat);
  step2.position.set(-RING_HALF - 0.35, -0.72, 2.2);
  group.add(step2);

  // 3. Four Massive Corner Turnbuckle Posts + Corner Pads + Neon Tops
  const postMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(stage.turnbuckleColor),
      metalness: 0.8,
      roughness: 0.24,
      clearcoat: 0.7,
    })
  );
  const padMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.52,
      metalness: 0.25,
    })
  );
  const postGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(stage.neonPrimary),
      emissive: new THREE.Color(stage.neonPrimary),
      emissiveIntensity: 2.0,
    })
  );

  const corners: [number, number][] = [
    [-RING_HALF, -RING_HALF],
    [RING_HALF, -RING_HALF],
    [-RING_HALF, RING_HALF],
    [RING_HALF, RING_HALF],
  ];

  const postGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.19, 3.25, 14));
  const capGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 14));
  const padGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.32, 0.22));
  const ropeHeights = [0.75, 1.38, 2.02];

  corners.forEach(([cx, cz]) => {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(cx, 0.58, cz);
    post.castShadow = !isSoftwareGl;
    group.add(post);

    const cap = new THREE.Mesh(capGeo, postGlowMat);
    cap.position.set(cx, 2.24, cz);
    group.add(cap);

    // 3 Turnbuckle Cushions facing ring center
    const angle = Math.atan2(-cx, -cz);
    ropeHeights.forEach((ry) => {
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(cx * 0.93, ry, cz * 0.93);
      pad.rotation.y = angle;
      group.add(pad);
    });
  });

  // 4. Ring Ropes (3 levels on back, left, right + semi-transparent low front ropes so robots are never obscured)
  const ropeLength = RING_HALF * 2 - 0.2;
  const ropeGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.042, ropeLength, 10));

  ropeHeights.forEach((ry, idx) => {
    const ropeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(stage.ropeColors[idx]),
        roughness: 0.35,
        metalness: 0.2,
        emissive: new THREE.Color(stage.ropeColors[idx]),
        emissiveIntensity: 0.18,
      })
    );
    const frontRopeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(stage.ropeColors[idx]),
        roughness: 0.35,
        transparent: true,
        opacity: 0.22,
      })
    );

    // Back rope
    const back = new THREE.Mesh(ropeGeo, ropeMat);
    back.rotation.z = Math.PI / 2;
    back.position.set(0, ry, -RING_HALF + 0.08);
    group.add(back);
    ropes.push(back);

    // Front rope (subtle translucent so camera view stays 100% clear)
    const front = new THREE.Mesh(ropeGeo, frontRopeMat);
    front.rotation.z = Math.PI / 2;
    front.position.set(0, ry, RING_HALF - 0.08);
    group.add(front);
    ropes.push(front);

    // Left rope
    const left = new THREE.Mesh(ropeGeo, ropeMat);
    left.rotation.x = Math.PI / 2;
    left.position.set(-RING_HALF + 0.08, ry, 0);
    group.add(left);
    ropes.push(left);

    // Right rope
    const right = new THREE.Mesh(ropeGeo, ropeMat);
    right.rotation.x = Math.PI / 2;
    right.position.set(RING_HALF - 0.08, ry, 0);
    group.add(right);
    ropes.push(right);
  });

  // 5. Giant Twin Jumbotron LED Screens & Neon Stadium Ribbons
  const jumboTex = createJumbotronTexture(stage, maxAnisotropy);
  textures.push(jumboTex);
  const jumboMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: jumboTex,
    })
  );
  const frameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.8,
      roughness: 0.3,
    })
  );

  // Center TitanTron behind the ring
  const titanFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.6, 5.8, 0.6)), frameMat);
  titanFrame.position.set(0, 6.0, -14.2);
  group.add(titanFrame);

  const titanScreen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(11.0, 5.2)), jumboMat);
  titanScreen.position.set(0, 6.0, -13.88);
  group.add(titanScreen);

  // Glowing Neon Arena Ribbons wrapping the stadium
  const ribbonMat1 = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(stage.neonPrimary),
      side: THREE.DoubleSide,
    })
  );
  const ribbonMat2 = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(stage.neonSecondary),
      side: THREE.DoubleSide,
    })
  );
  const ribbon1 = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(24, 24, 0.45, 48, 1, true)),
    ribbonMat1
  );
  ribbon1.position.y = 4.6;
  group.add(ribbon1);

  const ribbon2 = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(26.5, 26.5, 0.45, 48, 1, true)),
    ribbonMat2
  );
  ribbon2.position.y = 8.4;
  group.add(ribbon2);

  // 6. Stadium Crowd Bleachers + Instanced Cheering Spectators
  const standMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x090e1c,
      roughness: 0.9,
      metalness: 0.1,
    })
  );
  for (let tier = 0; tier < 4; tier++) {
    const r = 13.5 + tier * 3.2;
    const h = 1.4 + tier * 1.55;
    const stand = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(r + 1.5, r, 1.2, 36, 1, true)),
      standMat
    );
    stand.position.y = h - 1.2;
    stand.material.side = THREE.DoubleSide;
    group.add(stand);
  }

  // Instanced Crowd Silhouettes (220 spectators around arena perimeter)
  const crowdCount = 220;
  const specGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.95, 0.34));
  const specMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.05,
    })
  );
  const crowdMesh = new THREE.InstancedMesh(specGeo, specMat, crowdCount);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const shirtPalette = [
    stage.neonPrimary,
    stage.neonSecondary,
    '#334155',
    '#475569',
    '#1e293b',
    '#64748b',
  ];

  for (let i = 0; i < crowdCount; i++) {
    const tier = i % 4;
    const angle = (i / crowdCount) * Math.PI * 2 + (tier * 0.17);
    const radius = 12.6 + tier * 3.1 + (Math.sin(i * 7.3) * 0.4);
    const y = 0.0 + tier * 1.55 + (Math.cos(i * 5.1) * 0.12);
    dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    dummy.lookAt(0, y, 0);
    const sc = 0.85 + ((i * 19) % 30) / 100;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    crowdMesh.setMatrixAt(i, dummy.matrix);
    color.set(shirtPalette[i % shirtPalette.length]).multiplyScalar(0.55);
    crowdMesh.setColorAt(i, color);
  }
  crowdMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  crowdMesh.computeBoundingSphere();
  group.add(crowdMesh);

  // Camera Flash Sparkles in Crowd (InstancedMesh)
  const flashCount = 36;
  const flashGeo = trackGeo(new THREE.OctahedronGeometry(0.18, 0));
  const flashMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
    })
  );
  const crowdFlashes = new THREE.InstancedMesh(flashGeo, flashMat, flashCount);
  crowdFlashes.frustumCulled = false;
  const flashMeta: { pos: THREE.Vector3; phase: number; speed: number }[] = [];
  for (let i = 0; i < flashCount; i++) {
    const angle = (i / flashCount) * Math.PI * 2;
    const radius = 14 + (i % 4) * 2.8;
    const y = 1.2 + (i % 4) * 1.7;
    flashMeta.push({
      pos: new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius),
      phase: i * 1.37,
      speed: 2.2 + (i % 5) * 0.7,
    });
  }
  group.add(crowdFlashes);

  // 7. Overhead Lighting Truss & Volumetric Spotlight Cones
  const truss = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(6.8, 0.16, 8, 4)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.3 }))
  );
  truss.rotation.x = Math.PI / 2;
  truss.rotation.z = Math.PI / 4;
  truss.position.y = 9.4;
  group.add(truss);

  const beamGeo = trackGeo(new THREE.ConeGeometry(2.6, 10.5, 16, 1, true));
  const beamConfigs: { x: number; z: number; col: string; rotZ: number }[] = [
    { x: -5.4, z: -4.2, col: stage.neonPrimary, rotZ: -0.26 },
    { x: 5.4, z: -4.2, col: stage.neonSecondary, rotZ: 0.26 },
    { x: 0, z: -6.2, col: '#ffffff', rotZ: 0 },
  ];
  beamConfigs.forEach((b) => {
    const bm = trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(b.col),
        transparent: true,
        opacity: 0.085,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const beam = new THREE.Mesh(beamGeo, bm);
    beam.position.set(b.x, 4.4, b.z);
    beam.rotation.z = b.rotZ;
    group.add(beam);
    spotlights.push(beam);
  });

  const flashDummy = new THREE.Object3D();

  const updateEffects = (elapsed: number, ropeShake: number) => {
    // Subtle crowd camera flashes
    for (let i = 0; i < flashCount; i++) {
      const m = flashMeta[i];
      const pulse = Math.sin(elapsed * m.speed + m.phase);
      const scale = pulse > 0.92 ? (pulse - 0.92) * 14 : 0.001;
      flashDummy.position.copy(m.pos);
      flashDummy.scale.setScalar(scale);
      flashDummy.updateMatrix();
      crowdFlashes.setMatrixAt(i, flashDummy.matrix);
    }
    crowdFlashes.instanceMatrix.needsUpdate = true;

    // Gentle spotlight sway
    spotlights.forEach((beam, idx) => {
      beam.rotation.x = Math.sin(elapsed * 0.7 + idx * 1.9) * 0.14;
    });

    // Ring rope impact vibration
    if (ropeShake > 0.001) {
      const j = Math.sin(elapsed * 48) * ropeShake * 0.06;
      ropes.forEach((r, idx) => {
        r.scale.x = 1 + (idx % 2 === 0 ? j : -j);
      });
    }
  };

  return {
    group,
    ropes,
    spotlights,
    crowdFlashes,
    flashMeta,
    updateEffects,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
