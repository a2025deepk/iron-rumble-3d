import * as THREE from 'three';
import type { RobotFighter } from '../data/rosterAndStages';

export interface RobotRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  coreMesh: THREE.Mesh;
  nameplateSprite: THREE.Sprite;
  contactShadow: THREE.Mesh;
  armorMaterials: THREE.MeshPhysicalMaterial[];
  glowMaterial: THREE.MeshStandardMaterial;
  setNameplate: (playerName: string, photoUrl?: string, isBoss?: boolean) => void;
  dispose: () => void;
}

export const ROBOT_BASE_HIPS_Y = 1.38;

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural micro-brushed metal + subtle machined armor seam bump map
 * Gives every rounded armor shell realistic Hollywood CGI specular breakup.
 */
function createBrushedArmorBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  // Fine directional brushed metal streaks
  for (let i = 0; i < 600; i++) {
    const y = Math.random() * 256;
    const x = Math.random() * 256;
    const w = 18 + Math.random() * 64;
    const v = 112 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, w, 1);
  }

  // Subtle recessed machined panel lines
  ctx.strokeStyle = '#404040';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, 236, 114);
  ctx.strokeRect(10, 132, 236, 114);

  // Micro-bevel highlight edge next to seams
  ctx.strokeStyle = '#a8a8a8';
  ctx.lineWidth = 1;
  ctx.strokeRect(12, 12, 232, 110);
  ctx.strokeRect(12, 134, 232, 110);

  // Precision corner rivets
  const rivets = [
    [22, 22],
    [234, 22],
    [22, 112],
    [234, 112],
    [22, 144],
    [234, 144],
    [22, 234],
    [234, 234],
  ];
  for (const [rx, ry] of rivets) {
    ctx.beginPath();
    ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#383838';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(rx, ry, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = '#cccccc';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/**
 * Procedural carbon-titanium ribbed endoskeleton bump map for neck, waist & inner joints
 */
function createEndoRibBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#555555';
  ctx.fillRect(0, 0, 128, 128);

  for (let y = 0; y < 128; y += 8) {
    ctx.fillStyle = '#999999';
    ctx.fillRect(0, y, 128, 4);
    ctx.fillStyle = '#252525';
    ctx.fillRect(0, y + 4, 128, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 4);
  return tex;
}

/**
 * High-resolution engraved gold Championship Belt Center Plate + matching bump map
 */
function createChampionshipBeltTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 768;
  const h = 384;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext('2d')!;

  // Dark hammered antique gold background
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#3d2807');
  bg.addColorStop(0.3, '#8b6216');
  bg.addColorStop(0.5, '#b6841f');
  bg.addColorStop(0.7, '#7c5511');
  bg.addColorStop(1, '#362206');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, w, h);

  // Subtle stippled gold engraving grain inside center plate
  for (let i = 0; i < 1400; i++) {
    const gx = 90 + Math.random() * (w - 180);
    const gy = 48 + Math.random() * (h - 96);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,220,120,0.28)' : 'rgba(40,24,4,0.3)';
    ctx.fillRect(gx, gy, 3, 3);
    bctx.fillStyle = i % 2 === 0 ? '#787878' : '#2a2a2a';
    bctx.fillRect(gx, gy, 3, 3);
  }

  // Sculpted heptagonal Championship Plate Gold Frame
  const drawFrame = (c: CanvasRenderingContext2D, stroke: string, lineW: number, inset: number) => {
    c.beginPath();
    c.moveTo(w * 0.5, inset);
    c.lineTo(w - inset - 54, inset + 34);
    c.lineTo(w - inset, h * 0.5);
    c.lineTo(w - inset - 54, h - inset - 34);
    c.lineTo(w * 0.5, h - inset);
    c.lineTo(inset + 54, h - inset - 34);
    c.lineTo(inset, h * 0.5);
    c.lineTo(inset + 54, inset + 34);
    c.closePath();
    c.strokeStyle = stroke;
    c.lineWidth = lineW;
    c.stroke();
  };

  drawFrame(ctx, '#facc15', 26, 22);
  drawFrame(ctx, '#fef08a', 6, 44);
  drawFrame(bctx, '#e8e8e8', 26, 22);
  drawFrame(bctx, '#ffffff', 6, 44);

  // Bold metallic diamond-studded "W" Champion Crest
  const drawW = (c: CanvasRenderingContext2D, stroke: string, lineW: number, offsetY = 0) => {
    c.save();
    c.strokeStyle = stroke;
    c.lineWidth = lineW;
    c.lineCap = 'round';
    c.lineJoin = 'miter';
    c.beginPath();
    c.moveTo(192, 82 + offsetY);
    c.lineTo(290, 296 + offsetY);
    c.lineTo(384, 142 + offsetY);
    c.lineTo(478, 296 + offsetY);
    c.lineTo(576, 82 + offsetY);
    c.stroke();
    c.restore();
  };

  // Shadow outline + bright diamond chrome W + glowing blue inner jewel inlay
  drawW(ctx, '#1e1304', 44, 5);
  drawW(ctx, '#e2e8f0', 34, 0);
  drawW(ctx, '#38bdf8', 10, 0);

  drawW(bctx, '#ffffff', 36, 0);

  // Signature crimson-red championship swoosh beneath W
  ctx.save();
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(234, 320);
  ctx.quadraticCurveTo(384, 296, 534, 304);
  ctx.stroke();
  ctx.restore();

  bctx.save();
  bctx.strokeStyle = '#dddddd';
  bctx.lineWidth = 18;
  bctx.beginPath();
  bctx.moveTo(234, 320);
  bctx.quadraticCurveTo(384, 296, 534, 304);
  bctx.stroke();
  bctx.restore();

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);

  return { map, bumpMap };
}

/**
 * Soft radial glow sprite texture for cinematic optic eye bloom
 */
function createEyeHaloTexture(glowHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 3, 32, 32, 30);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.28, glowHex);
  grad.addColorStop(0.65, 'rgba(56, 189, 248, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawNameplateCanvas(
  canvas: HTMLCanvasElement,
  playerName: string,
  accentHex: string,
  avatarImg: HTMLImageElement | null,
  isBoss?: boolean
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(14, 16, w - 28, h - 32, 22);
  ctx.fillStyle = 'rgba(7, 13, 28, 0.9)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = isBoss ? '#fbbf24' : accentHex;
  ctx.stroke();
  ctx.restore();

  const cx = 64;
  const cy = h / 2;
  const r = 34;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = accentHex;
  ctx.fill();
  ctx.clip();

  if (avatarImg && avatarImg.complete && avatarImg.naturalWidth > 0) {
    ctx.drawImage(avatarImg, cx - r, cy - r, r * 2, r * 2);
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 34px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((playerName.trim()[0] || 'R').toUpperCase(), cx, cy + 2);
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#facc15';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 32px "Chakra Petch", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const label = playerName.toUpperCase().slice(0, 16);
  ctx.fillText(label, 114, h / 2 - (isBoss ? 10 : 0));

  if (isBoss) {
    ctx.fillStyle = '#fbbf24';
    ctx.font = '700 18px "Chakra Petch", sans-serif';
    ctx.fillText('CHAMPIONSHIP BOSS', 114, h / 2 + 20);
  }
}

/**
 * Helper to create smooth anatomical LatheGeometry from [radius, y] profile pairs
 */
function makeLathe(
  profile: Array<[number, number]>,
  segments = 24,
  phiStart = 0,
  phiLength = Math.PI * 2
): THREE.LatheGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, segments, phiStart, phiLength);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to create a curved hydraulic cable or muscle tendon tube
 */
function makeCableTube(
  points: Array<[number, number, number]>,
  radius: number,
  tubularSegments = 14,
  radialSegments = 8
): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
}

/**
 * Builds a towering 8-foot (~2.76m tall) Movie-Grade Sculpted Human-Robot Hybrid Champion:
 * - Tall, athletic, sculpted humanoid proportions ("lamba sudol") with smooth rounded curves ("gol matol")
 * - LatheGeometry anatomical quads, calves, biceps, forearms, V-tapered ribcage & contoured helmet
 * - Curved cylindrical Championship Belt hugging the waist with engraved diamond "W" relief
 * - Brushed metallic PBR clearcoat armor with procedural machined bump maps & chrome hydraulic pistons
 * - Articulated curved fingers, glowing electric eyes with optical bloom, and zero sharp blocky boxes!
 */
export function buildHeavyweightRobot(
  fighter: RobotFighter,
  playerName: string,
  photoUrl?: string,
  isSoftwareGl = false
): RobotRig {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const armorBump = trackTex(createBrushedArmorBumpTexture());
  const endoBump = trackTex(createEndoRibBumpTexture());

  // Primary Sculpted Outer Armor (Brushed Gold on Hero Champion, fighter signature color on rivals)
  const primaryArmor = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(fighter.primaryColor),
      metalness: Math.max(0.88, fighter.metalness),
      roughness: Math.min(0.24, fighter.roughness),
      clearcoat: isSoftwareGl ? 0.45 : 0.92,
      clearcoatRoughness: 0.14,
      anisotropy: isSoftwareGl ? 0 : 0.65,
      bumpMap: armorBump,
      bumpScale: 0.012,
      envMapIntensity: 1.65,
    })
  );

  // Secondary Anatomical Under-Armor (Metallic Cobalt Blue sculpted muscle shells)
  const secondaryArmor = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(fighter.secondaryColor),
      metalness: 0.86,
      roughness: 0.25,
      clearcoat: isSoftwareGl ? 0.35 : 0.82,
      clearcoatRoughness: 0.18,
      anisotropy: isSoftwareGl ? 0 : 0.5,
      bumpMap: armorBump,
      bumpScale: 0.01,
      envMapIntensity: 1.5,
    })
  );

  // Mirror-Polished Silver Chrome Pistons, Tendons & Rotary Actuators
  const pistonChrome = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(fighter.accentColor),
      metalness: 0.98,
      roughness: 0.12,
      clearcoat: 0.5,
      envMapIntensity: 1.75,
    })
  );

  // Sculpted Titanium-Gunmetal Robot Faceplate & Chin Armor
  const gunmetalFace = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x4b5b6e,
      metalness: 0.82,
      roughness: 0.32,
      clearcoat: 0.4,
      envMapIntensity: 1.4,
    })
  );

  // Dark Ribbed Carbon-Titanium Mechanical Endoskeleton (high roughness delta for contrast!)
  const darkEndo = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x151c28,
      metalness: 0.52,
      roughness: 0.58,
      bumpMap: endoBump,
      bumpScale: 0.018,
    })
  );

  // Ornate Curved Gold Championship Belt Materials
  const beltTex = createChampionshipBeltTextures();
  trackTex(beltTex.map);
  trackTex(beltTex.bumpMap);

  const beltPlateMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: beltTex.map,
      bumpMap: beltTex.bumpMap,
      bumpScale: 0.025,
      metalness: 0.9,
      roughness: 0.2,
      clearcoat: isSoftwareGl ? 0.3 : 0.85,
      envMapIntensity: 1.5,
      side: THREE.DoubleSide,
    })
  );

  const beltGoldTrimMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xeab308,
      metalness: 0.95,
      roughness: 0.18,
      clearcoat: 0.85,
      envMapIntensity: 1.6,
    })
  );

  // Electric Glowing Eyes & Plasma Energy Channels
  const glowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(fighter.glowColor),
      emissive: new THREE.Color(fighter.glowColor),
      emissiveIntensity: 3.4,
      roughness: 0.08,
      metalness: 0.05,
    })
  );

  const eyeHaloTex = trackTex(createEyeHaloTexture(fighter.glowColor));
  const eyeHaloMat = trackMat(
    new THREE.SpriteMaterial({
      map: eyeHaloTex,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );

  const castShadows = !isSoftwareGl;
  const makeMesh = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = castShadows;
    m.receiveShadow = true;
    return m;
  };

  // Contact shadow disc grounded at y = 0.018
  const shadowTex = trackTex(createContactShadowTexture());
  const contactShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.92, 1.48)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    )
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.018;
  root.add(contactShadow);

  // =========================================================================
  // 1. HIPS / PELVIS + CURVED CHAMPIONSHIP BELT (y = 1.38m => tall ~8'6" heroic stature)
  // =========================================================================
  const hips = new THREE.Group();
  hips.position.y = ROBOT_BASE_HIPS_Y;
  root.add(hips);

  // Sculpted rounded athletic pelvis & tapered codpiece (LatheGeometry, scaled elliptical!)
  const pelvisGeo = trackGeo(
    makeLathe(
      [
        [0.01, -0.2],
        [0.095, -0.17],
        [0.14, -0.09],
        [0.24, 0.0],
        [0.295, 0.1],
        [0.275, 0.19],
        [0.22, 0.22],
      ],
      24
    )
  );
  const pelvisCore = makeMesh(pelvisGeo, secondaryArmor);
  pelvisCore.scale.set(1.06, 1.0, 0.78);
  hips.add(pelvisCore);

  // Sculpted rounded center groin shield + glowing blue micro-slit
  const codpiece = makeMesh(trackGeo(new THREE.SphereGeometry(0.145, 20, 16)), secondaryArmor);
  codpiece.scale.set(0.86, 1.25, 0.78);
  codpiece.position.set(0, -0.04, 0.14);
  hips.add(codpiece);

  // Curved chrome hydraulic waist & hip-flexor pistons (left & right)
  [-1, 1].forEach((side) => {
    const hipPiston = makeMesh(
      trackGeo(
        makeCableTube(
          [
            [side * 0.22, -0.02, 0.12],
            [side * 0.27, 0.11, 0.14],
            [side * 0.29, 0.25, 0.11],
          ],
          0.026
        )
      ),
      pistonChrome
    );
    hips.add(hipPiston);

    const hipCable = makeMesh(
      trackGeo(
        makeCableTube(
          [
            [side * 0.19, -0.08, 0.11],
            [side * 0.25, 0.04, 0.08],
            [side * 0.26, 0.18, 0.04],
          ],
          0.019
        )
      ),
      darkEndo
    );
    hips.add(hipCable);
  });

  // Rounded Black Championship Belt Strap hugging the athletic waist
  const beltStrapGeo = trackGeo(new THREE.CylinderGeometry(0.305, 0.295, 0.21, 32));
  const beltStrap = makeMesh(beltStrapGeo, darkEndo);
  beltStrap.scale.set(1.06, 1.0, 0.82);
  beltStrap.position.y = 0.13;
  hips.add(beltStrap);

  // Sculpted Curved Gold Championship Belt Main Plate + Curved Side Medallions
  const hasBigBelt = fighter.accessory === 'belt' || fighter.accessory === 'crown' || fighter.isBoss;
  if (hasBigBelt) {
    // True curved arc hugging the front waist!
    const curvedPlateGeo = trackGeo(
      new THREE.CylinderGeometry(0.328, 0.32, 0.29, 32, 1, true, -0.64, 1.28)
    );
    const centerPlate = makeMesh(curvedPlateGeo, beltPlateMat);
    centerPlate.scale.set(1.06, 1.0, 0.86);
    centerPlate.position.set(0, 0.14, 0.012);
    hips.add(centerPlate);

    // Sculpted gold top & bottom curved trim rims framing the belt
    [0.275, 0.005].forEach((ry) => {
      const trimArc = makeMesh(
        trackGeo(new THREE.TorusGeometry(0.322, 0.014, 10, 28, 1.28)),
        beltGoldTrimMat
      );
      trimArc.rotation.x = Math.PI / 2;
      trimArc.rotation.z = Math.PI * 0.5 - 0.64;
      trimArc.scale.set(1.06, 0.86, 1.0);
      trimArc.position.set(0, ry, 0.012);
      hips.add(trimArc);
    });

    // Curved Gold Side Medallion Plates hugging left & right waist
    [-1, 1].forEach((side) => {
      const sideMedallion = makeMesh(
        trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.036, 20)),
        beltGoldTrimMat
      );
      sideMedallion.rotation.z = Math.PI / 2;
      sideMedallion.rotation.y = side * 0.28;
      sideMedallion.position.set(side * 0.32, 0.14, 0.06);
      hips.add(sideMedallion);

      const innerStud = makeMesh(
        trackGeo(new THREE.CylinderGeometry(0.062, 0.062, 0.044, 16)),
        secondaryArmor
      );
      innerStud.rotation.z = Math.PI / 2;
      innerStud.rotation.y = side * 0.28;
      innerStud.position.set(side * 0.322, 0.14, 0.06);
      hips.add(innerStud);
    });
  } else {
    // Sleek contoured cyber-buckle for non-belt challengers
    const buckleArc = makeMesh(
      trackGeo(new THREE.CylinderGeometry(0.322, 0.315, 0.19, 24, 1, true, -0.45, 0.9)),
      primaryArmor
    );
    buckleArc.scale.set(1.06, 1.0, 0.85);
    buckleArc.position.set(0, 0.13, 0.01);
    hips.add(buckleArc);

    const buckleCore = makeMesh(trackGeo(new THREE.CapsuleGeometry(0.035, 0.11, 8, 12)), glowMat);
    buckleCore.rotation.z = Math.PI / 2;
    buckleCore.position.set(0, 0.13, 0.285);
    hips.add(buckleCore);
  }

  // =========================================================================
  // 2. ATHLETIC V-TAPERED SCULPTED TORSO (Human-Robot Muscular Upper Body)
  // =========================================================================
  const torso = new THREE.Group();
  torso.position.y = 0.2;
  hips.add(torso);

  // Smooth anatomical V-tapered inner human-mech ribcage & lats (LatheGeometry, 28 segs!)
  const torsoCoreGeo = trackGeo(
    makeLathe(
      [
        [0.24, 0.0],
        [0.265, 0.12],
        [0.31, 0.26],
        [0.39, 0.42],
        [0.455, 0.57],
        [0.44, 0.69],
        [0.34, 0.77],
        [0.21, 0.81],
        [0.14, 0.82],
      ],
      28
    )
  );
  const torsoCore = makeMesh(torsoCoreGeo, secondaryArmor);
  torsoCore.scale.set(1.08, 1.0, 0.68);
  torso.add(torsoCore);

  // Dark mechanical inner waist core & articulated spine
  const waistCore = makeMesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.22, 0.32, 20)), darkEndo);
  waistCore.scale.set(1.0, 1.0, 0.72);
  waistCore.position.set(0, 0.15, 0);
  torso.add(waistCore);

  // Sculpted Human-Style Rounded 6-Pack Abdominal Armor Plates
  const abHeights = [0.13, 0.24, 0.35];
  const abWidths = [0.17, 0.21, 0.24];
  abHeights.forEach((ay, idx) => {
    const abPlate = makeMesh(
      trackGeo(new THREE.SphereGeometry(abWidths[idx], 20, 14)),
      idx === 1 ? primaryArmor : secondaryArmor
    );
    abPlate.scale.set(1.08, 0.36, 0.56);
    abPlate.position.set(0, ay, 0.175 + idx * 0.015);
    torso.add(abPlate);
  });

  // Sculpted Curved Oblique Rib Armor & Chrome Hydraulic Tendons (side muscles!)
  [-1, 1].forEach((side) => {
    // Rounded golden oblique rib plate
    const obliqueShell = makeMesh(trackGeo(new THREE.SphereGeometry(0.18, 18, 14)), primaryArmor);
    obliqueShell.scale.set(0.74, 1.12, 1.05);
    obliqueShell.position.set(side * 0.285, 0.36, 0.08);
    obliqueShell.rotation.z = -side * 0.28;
    obliqueShell.rotation.y = -side * 0.22;
    torso.add(obliqueShell);

    // Glowing electric-blue rib energy slit curving beneath pecs
    const ribEnergy = makeMesh(
      trackGeo(
        makeCableTube(
          [
            [side * 0.16, 0.42, 0.27],
            [side * 0.29, 0.41, 0.22],
            [side * 0.37, 0.45, 0.11],
          ],
          0.017
        )
      ),
      glowMat
    );
    torso.add(ribEnergy);

    // Twin exposed diagonal chrome hydraulic abdominal pistons
    const abPiston = makeMesh(
      trackGeo(
        makeCableTube(
          [
            [side * 0.2, 0.08, 0.19],
            [side * 0.26, 0.2, 0.19],
            [side * 0.31, 0.34, 0.16],
          ],
          0.022
        )
      ),
      pistonChrome
    );
    torso.add(abPiston);
  });

  // Sculpted Rounded Gold Pectoral Muscle Armor Domes (Anatomical movie-robot chest!)
  [-1, 1].forEach((side) => {
    // Smooth elliptical domed pectoral shell
    const pecDome = makeMesh(trackGeo(new THREE.SphereGeometry(0.265, 24, 18)), primaryArmor);
    pecDome.scale.set(1.02, 0.76, 0.62);
    pecDome.position.set(side * 0.215, 0.585, 0.205);
    pecDome.rotation.y = -side * 0.26;
    pecDome.rotation.z = -side * 0.1;
    torso.add(pecDome);

    // Upper Clavicle / Collarbone Gold Armor Sweep
    const clavicle = makeMesh(trackGeo(new THREE.CapsuleGeometry(0.068, 0.24, 10, 16)), primaryArmor);
    clavicle.rotation.z = Math.PI * 0.5 - side * 0.32;
    clavicle.rotation.y = -side * 0.24;
    clavicle.position.set(side * 0.26, 0.74, 0.12);
    torso.add(clavicle);

    // Recessed Metallic Blue Sculpted Chest Intake Gill
    const pecIntake = makeMesh(trackGeo(new THREE.CapsuleGeometry(0.036, 0.11, 8, 12)), secondaryArmor);
    pecIntake.rotation.z = Math.PI * 0.5 + side * 0.22;
    pecIntake.rotation.y = -side * 0.26;
    pecIntake.position.set(side * 0.26, 0.62, 0.325);
    torso.add(pecIntake);

    // Curved Electric-Blue Lower Pectoral Glow Trim
    const pecGlow = makeMesh(
      trackGeo(
        makeCableTube(
          [
            [side * 0.08, 0.48, 0.31],
            [side * 0.21, 0.47, 0.325],
            [side * 0.34, 0.52, 0.25],
          ],
          0.015
        )
      ),
      glowMat
    );
    torso.add(pecGlow);

    // Sculpted Upper-Back Latissimus / Shoulder-Blade Armor Dome
    const backLat = makeMesh(trackGeo(new THREE.SphereGeometry(0.24, 20, 16)), primaryArmor);
    backLat.scale.set(0.92, 1.05, 0.56);
    backLat.position.set(side * 0.21, 0.58, -0.22);
    backLat.rotation.y = side * 0.24;
    torso.add(backLat);
  });

  // Sculpted Center Sternum Column + Glowing Arc Core Nodes
  const sternum = makeMesh(trackGeo(new THREE.CapsuleGeometry(0.065, 0.28, 10, 16)), secondaryArmor);
  sternum.scale.set(1.0, 1.0, 0.72);
  sternum.position.set(0, 0.58, 0.295);
  torso.add(sternum);

  const coreMesh = makeMesh(trackGeo(new THREE.CapsuleGeometry(0.032, 0.09, 8, 12)), glowMat);
  coreMesh.position.set(0, 0.61, 0.342);
  torso.add(coreMesh);

  const lowerCoreNode = makeMesh(trackGeo(new THREE.SphereGeometry(0.032, 12, 10)), glowMat);
  lowerCoreNode.position.set(0, 0.49, 0.338);
  torso.add(lowerCoreNode);

  // Smooth Rounded Trapezius Collar Ring sloping into Neck
  const trapCollar = makeMesh(trackGeo(new THREE.TorusGeometry(0.185, 0.052, 12, 24)), primaryArmor);
  trapCollar.rotation.x = Math.PI * 0.5 + 0.14;
  trapCollar.position.set(0, 0.79, 0.01);
  torso.add(trapCollar);

  // Articulated Back Spine Vertebrae
  for (let i = 0; i < 4; i++) {
    const vert = makeMesh(trackGeo(new THREE.SphereGeometry(0.068, 14, 10)), pistonChrome);
    vert.scale.set(1.0, 0.72, 0.9);
    vert.position.set(0, 0.28 + i * 0.14, -0.27 - (i === 2 ? 0.02 : 0));
    torso.add(vert);
  }

  // Unique Dorsal Accessories for Rival Champions (kept smooth & cinematic)
  if (fighter.accessory === 'spikes' || fighter.accessory === 'reaper') {
    const spikeGeo = trackGeo(new THREE.ConeGeometry(0.05, 0.3, 12));
    for (let i = -2; i <= 2; i++) {
      const sp = makeMesh(spikeGeo, fighter.accessory === 'reaper' ? beltGoldTrimMat : pistonChrome);
      sp.position.set(i * 0.15, 0.85 - Math.abs(i) * 0.03, -0.22);
      sp.rotation.x = -0.35;
      torso.add(sp);
    }
  } else if (fighter.accessory === 'tesla') {
    [-0.24, 0.24].forEach((x) => {
      const coil = makeMesh(trackGeo(new THREE.CylinderGeometry(0.048, 0.068, 0.4, 16)), pistonChrome);
      coil.position.set(x, 0.92, -0.24);
      torso.add(coil);
      const tip = makeMesh(trackGeo(new THREE.SphereGeometry(0.082, 16, 14)), glowMat);
      tip.position.set(x, 1.13, -0.24);
      torso.add(tip);
    });
  } else if (fighter.accessory === 'thrusters') {
    [-0.22, 0.22].forEach((x) => {
      const jet = makeMesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.125, 0.38, 16)), pistonChrome);
      jet.position.set(x, 0.56, -0.38);
      jet.rotation.x = 0.24;
      torso.add(jet);
      const flame = makeMesh(trackGeo(new THREE.ConeGeometry(0.065, 0.14, 14)), glowMat);
      flame.rotation.x = Math.PI;
      flame.position.set(x, 0.36, -0.44);
      torso.add(flame);
    });
  } else if (fighter.accessory === 'frost') {
    [-0.28, 0, 0.28].forEach((x) => {
      const crystal = makeMesh(trackGeo(new THREE.OctahedronGeometry(0.13, 0)), glowMat);
      crystal.scale.set(0.65, 1.85, 0.65);
      crystal.position.set(x, 0.9, -0.26);
      torso.add(crystal);
    });
  }

  // =========================================================================
  // 3. MUSCULAR NECK + SCULPTED HUMAN-ROBOT MOVIE HEAD (100% Smooth Contours!)
  // =========================================================================
  const head = new THREE.Group();
  head.position.set(0, 0.81, 0.01);
  torso.add(head);

  // Ribbed Cylindrical Mechanical Neck Core
  const neckCore = makeMesh(trackGeo(new THREE.CylinderGeometry(0.095, 0.12, 0.18, 20)), darkEndo);
  neckCore.position.y = 0.06;
  head.add(neckCore);

  // 4 Curved Chrome Hydraulic Sternocleidomastoid Neck Tendons (Human-Robot hybrid look!)
  [-1, 1].forEach((side) => {
    const frontTendon = makeMesh(
      trackGeo(
        makeCableTube(
          [
            [side * 0.115, -0.02, 0.075],
            [side * 0.082, 0.07, 0.085],
            [side * 0.068, 0.16, 0.055],
          ],
          0.02
        )
      ),
      pistonChrome
    );
    head.add(frontTendon);

    const sideTendon = makeMesh(
      trackGeo(
        makeCableTube(
          [
            [side * 0.14, -0.02, -0.01],
            [side * 0.11, 0.08, -0.02],
            [side * 0.095, 0.17, -0.02],
          ],
          0.022
        )
      ),
      pistonChrome
    );
    head.add(sideTendon);
  });

  // Smooth Contoured Humanoid Helmet Cranium (LatheGeometry egg/skull profile — ZERO boxes!)
  const skullGeo = trackGeo(
    makeLathe(
      [
        [0.01, 0.09],
        [0.105, 0.12],
        [0.145, 0.2],
        [0.175, 0.3],
        [0.178, 0.4],
        [0.15, 0.48],
        [0.09, 0.53],
        [0.01, 0.545],
      ],
      28
    )
  );
  const cranium = makeMesh(skullGeo, secondaryArmor);
  cranium.scale.set(0.92, 1.0, 1.06);
  cranium.position.set(0, 0.01, -0.01);
  head.add(cranium);

  // Smooth Curved Gold Helmet Mohican Crest & Forehead Crown Armor
  const crestArch = makeMesh(trackGeo(new THREE.TorusGeometry(0.165, 0.036, 12, 24, Math.PI * 0.92)), primaryArmor);
  crestArch.rotation.y = Math.PI / 2;
  crestArch.rotation.z = 0.12;
  crestArch.scale.set(1.06, 1.12, 0.85);
  crestArch.position.set(0, 0.35, -0.01);
  head.add(crestArch);

  // Sculpted Gold Brow Ridge & Temple Hood (gives fierce heroic movie expression!)
  const browCap = makeMesh(trackGeo(new THREE.SphereGeometry(0.17, 22, 14, 0, Math.PI, 0, Math.PI * 0.45)), primaryArmor);
  browCap.scale.set(0.98, 0.82, 1.04);
  browCap.rotation.y = -Math.PI / 2;
  browCap.rotation.x = 0.22;
  browCap.position.set(0, 0.33, 0.02);
  head.add(browCap);

  // Smooth Sculpted Titanium-Gunmetal Humanoid Face Mask (Blends human bone structure + robot metal!)
  const faceMask = makeMesh(trackGeo(new THREE.SphereGeometry(0.145, 22, 18)), gunmetalFace);
  faceMask.scale.set(0.86, 1.16, 0.92);
  faceMask.position.set(0, 0.25, 0.068);
  head.add(faceMask);

  // Sculpted Nose Bridge & Contoured Chin Guard
  const noseBridge = makeMesh(trackGeo(new THREE.CapsuleGeometry(0.018, 0.065, 8, 10)), primaryArmor);
  noseBridge.position.set(0, 0.27, 0.195);
  noseBridge.rotation.x = -0.14;
  head.add(noseBridge);

  const chinGuard = makeMesh(trackGeo(new THREE.SphereGeometry(0.065, 16, 12)), primaryArmor);
  chinGuard.scale.set(1.05, 0.82, 0.9);
  chinGuard.position.set(0, 0.135, 0.15);
  head.add(chinGuard);

  // Subtle Mechanical Mouth Vent Slit
  const mouthVent = makeMesh(trackGeo(new THREE.CapsuleGeometry(0.012, 0.072, 6, 10)), darkEndo);
  mouthVent.rotation.z = Math.PI / 2;
  mouthVent.position.set(0, 0.185, 0.192);
  head.add(mouthVent);

  // Curved Sculpted Gold Cheekbones, Jawline Plates & Circular Ear-Actuator Hubs
  [-1, 1].forEach((side) => {
    const cheekGuard = makeMesh(trackGeo(new THREE.SphereGeometry(0.115, 18, 14)), primaryArmor);
    cheekGuard.scale.set(0.56, 1.15, 1.02);
    cheekGuard.position.set(side * 0.125, 0.23, 0.065);
    cheekGuard.rotation.y = side * 0.32;
    cheekGuard.rotation.z = side * 0.14;
    head.add(cheekGuard);

    // Circular Rotary Gold Ear Hub + Blue Core Stud
    const earHub = makeMesh(trackGeo(new THREE.CylinderGeometry(0.062, 0.062, 0.052, 20)), primaryArmor);
    earHub.rotation.z = Math.PI / 2;
    earHub.position.set(side * 0.168, 0.29, 0.005);
    head.add(earHub);

    const earStud = makeMesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.062, 16)), secondaryArmor);
    earStud.rotation.z = Math.PI / 2;
    earStud.position.set(side * 0.172, 0.29, 0.005);
    head.add(earStud);

    // Glowing Electric-Blue Almond Optic Eye + Soft Bloom Halo Sprite!
    const eyeSocket = makeMesh(trackGeo(new THREE.CapsuleGeometry(0.022, 0.048, 8, 12)), darkEndo);
    eyeSocket.rotation.z = Math.PI * 0.5 + side * 0.18;
    eyeSocket.position.set(side * 0.062, 0.305, 0.175);
    head.add(eyeSocket);

    const eyeLens = makeMesh(trackGeo(new THREE.CapsuleGeometry(0.017, 0.042, 8, 12)), glowMat);
    eyeLens.rotation.z = Math.PI * 0.5 + side * 0.18;
    eyeLens.position.set(side * 0.062, 0.305, 0.185);
    head.add(eyeLens);

    const eyeHalo = new THREE.Sprite(eyeHaloMat);
    eyeHalo.scale.set(0.14, 0.09, 1);
    eyeHalo.position.set(side * 0.064, 0.305, 0.21);
    head.add(eyeHalo);
  });

  if (fighter.accessory === 'crown' || fighter.accessory === 'reaper') {
    for (let i = -1; i <= 1; i++) {
      const horn = makeMesh(trackGeo(new THREE.ConeGeometry(0.038, 0.22, 10)), beltGoldTrimMat);
      horn.position.set(i * 0.11, 0.58, 0.02);
      horn.rotation.z = -i * 0.24;
      head.add(horn);
    }
  } else if (fighter.accessory === 'horns') {
    [-0.15, 0.15].forEach((x) => {
      const h = makeMesh(trackGeo(new THREE.ConeGeometry(0.036, 0.26, 10)), glowMat);
      h.position.set(x, 0.52, 0.04);
      h.rotation.z = x < 0 ? 0.55 : -0.55;
      head.add(h);
    });
  }

  // =========================================================================
  // 4. SCULPTED ATHLETIC ARMS (Rounded Domed Pauldrons + Muscular Biceps + Gauntlets + Articulated Fists)
  // =========================================================================
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.55, 0.67, 0.01);
    torso.add(shoulder);

    // Spherical dark titanium shoulder ball-socket
    const shoulderBall = makeMesh(trackGeo(new THREE.SphereGeometry(0.14, 18, 14)), darkEndo);
    shoulder.add(shoulderBall);

    // Smooth Layered Domed Gold Shoulder Pauldron (Real Steel / Iron Man curved armor!)
    const pauldronMain = makeMesh(
      trackGeo(new THREE.SphereGeometry(0.245, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62)),
      primaryArmor
    );
    pauldronMain.scale.set(1.06, 0.92, 1.04);
    pauldronMain.position.set(side * 0.03, 0.03, 0);
    pauldronMain.rotation.z = -side * 0.42;
    shoulder.add(pauldronMain);

    // Secondary Lower Overlapping Curved Shoulder Guard
    const pauldronLower = makeMesh(
      trackGeo(new THREE.SphereGeometry(0.215, 20, 12, 0, Math.PI * 2, Math.PI * 0.24, Math.PI * 0.36)),
      primaryArmor
    );
    pauldronLower.scale.set(1.04, 0.95, 1.02);
    pauldronLower.position.set(side * 0.05, -0.05, 0);
    pauldronLower.rotation.z = -side * 0.48;
    shoulder.add(pauldronLower);

    // Circular Metallic Blue Pauldron Medallion Stud
    const pauldronStud = makeMesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.04, 18)), secondaryArmor);
    pauldronStud.rotation.z = Math.PI / 2;
    pauldronStud.position.set(side * 0.215, 0.04, 0.085);
    shoulder.add(pauldronStud);

    const pauldronPin = makeMesh(trackGeo(new THREE.SphereGeometry(0.025, 12, 10)), glowMat);
    pauldronPin.position.set(side * 0.235, 0.04, 0.085);
    shoulder.add(pauldronPin);

    if (fighter.accessory === 'spikes' || fighter.accessory === 'reaper') {
      const sp = makeMesh(trackGeo(new THREE.ConeGeometry(0.045, 0.22, 10)), pistonChrome);
      sp.position.set(side * 0.24, 0.16, 0);
      sp.rotation.z = -side * 0.8;
      shoulder.add(sp);
    }

    // Sculpted Muscular Human-Anatomy Bicep & Tricep (LatheGeometry, 24 segs!)
    const bicepGeo = trackGeo(
      makeLathe(
        [
          [0.095, -0.44],
          [0.118, -0.36],
          [0.148, -0.24], // rounded bicep/tricep muscle peak
          [0.142, -0.14],
          [0.118, -0.04],
        ],
        24
      )
    );
    const bicep = makeMesh(bicepGeo, secondaryArmor);
    bicep.scale.set(0.95, 1.0, 1.08);
    shoulder.add(bicep);

    // Twin Exposed Polished Chrome Bicep Hydraulic Pistons + Curved Cable
    const bicepPistonOuter = makeMesh(
      trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.36, 12)),
      pistonChrome
    );
    bicepPistonOuter.position.set(side * 0.125, -0.25, 0.06);
    shoulder.add(bicepPistonOuter);

    const bicepPistonRear = makeMesh(
      trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 12)),
      pistonChrome
    );
    bicepPistonRear.position.set(side * 0.09, -0.25, -0.09);
    shoulder.add(bicepPistonRear);

    // Rotary Mechanical Elbow Joint
    const elbow = new THREE.Group();
    elbow.position.y = -0.46;
    shoulder.add(elbow);

    const elbowBall = makeMesh(trackGeo(new THREE.SphereGeometry(0.105, 18, 14)), darkEndo);
    elbow.add(elbowBall);

    const elbowHub = makeMesh(trackGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.24, 18)), pistonChrome);
    elbowHub.rotation.z = Math.PI / 2;
    elbow.add(elbowHub);

    // Smooth Gold Rounded Elbow-Point Guard
    const elbowCap = makeMesh(trackGeo(new THREE.SphereGeometry(0.108, 16, 12)), primaryArmor);
    elbowCap.scale.set(0.85, 1.08, 0.72);
    elbowCap.position.set(0, 0.01, -0.085);
    elbow.add(elbowCap);

    // Sculpted Tapered Humanoid Forearm (Blue Inner Arm + Smooth Curved Gold Gauntlet!)
    const forearmInnerGeo = trackGeo(
      makeLathe(
        [
          [0.076, -0.44],
          [0.098, -0.32],
          [0.124, -0.16],
          [0.115, -0.04],
        ],
        24
      )
    );
    const forearmInner = makeMesh(forearmInnerGeo, secondaryArmor);
    elbow.add(forearmInner);

    // Sculpted Rounded Gold Forearm Gauntlet Shell (thick muscular forearm tapering gracefully to wrist!)
    const gauntletGeo = trackGeo(
      makeLathe(
        [
          [0.094, -0.42],
          [0.124, -0.3],
          [0.156, -0.15],
          [0.146, -0.03],
        ],
        24
      )
    );
    const goldGauntlet = makeMesh(gauntletGeo, primaryArmor);
    goldGauntlet.scale.set(1.04, 1.0, 1.06);
    goldGauntlet.position.set(side * 0.014, 0, 0.01);
    elbow.add(goldGauntlet);

    // Glowing Electric-Blue Forearm Plasma Strip + Silver Wrist Actuator
    const forearmGlow = makeMesh(
      trackGeo(new THREE.CapsuleGeometry(0.016, 0.18, 8, 10)),
      glowMat
    );
    forearmGlow.position.set(side * 0.145, -0.22, 0.055);
    elbow.add(forearmGlow);

    const wristPiston = makeMesh(
      trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 10)),
      pistonChrome
    );
    wristPiston.position.set(-side * 0.075, -0.24, 0.085);
    elbow.add(wristPiston);

    if (fighter.accessory === 'blades') {
      const blade = makeMesh(trackGeo(new THREE.ConeGeometry(0.06, 0.38, 6)), glowMat);
      blade.rotation.x = Math.PI;
      blade.position.set(side * 0.18, -0.32, 0.05);
      elbow.add(blade);
    }

    // Articulated Sculpted Robotic Fist (Rounded Palm + Curved Fingers + Thumb — ZERO blocky cubes!)
    const wristBall = makeMesh(trackGeo(new THREE.SphereGeometry(0.078, 14, 12)), darkEndo);
    wristBall.position.y = -0.45;
    elbow.add(wristBall);

    const palm = makeMesh(trackGeo(new THREE.SphereGeometry(0.11, 18, 14)), secondaryArmor);
    palm.scale.set(0.92, 0.96, 1.04);
    palm.position.set(0, -0.52, 0.015);
    elbow.add(palm);

    // Rounded Gold Back-of-Hand & Knuckle Armor Dome
    const knuckleGuard = makeMesh(trackGeo(new THREE.CapsuleGeometry(0.052, 0.12, 8, 12)), primaryArmor);
    knuckleGuard.rotation.z = Math.PI / 2;
    knuckleGuard.position.set(side * 0.02, -0.535, 0.065);
    elbow.add(knuckleGuard);

    // 4 Individually Curled Segmented Armored Fingers forming a Real Heavyweight Fist
    for (let f = 0; f < 4; f++) {
      const fz = -0.048 + f * 0.036;
      const finger = makeMesh(
        trackGeo(new THREE.CapsuleGeometry(0.021, 0.072, 6, 10)),
        f % 2 === 0 ? primaryArmor : secondaryArmor
      );
      finger.position.set(-side * 0.028, -0.59, fz + 0.02);
      finger.rotation.z = side * 0.42;
      elbow.add(finger);
    }

    // Articulated Curved Armored Thumb tucked across front of fist
    const thumb = makeMesh(trackGeo(new THREE.CapsuleGeometry(0.025, 0.075, 6, 10)), primaryArmor);
    thumb.position.set(-side * 0.055, -0.535, 0.088);
    thumb.rotation.x = 0.65;
    thumb.rotation.z = -side * 0.55;
    elbow.add(thumb);

    return { shoulder, elbow };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // =========================================================================
  // 5. LONG SCULPTED ATHLETIC LEGS (Muscular Quads + Rounded Knees + Sculpted Calves + Curved Boots)
  // =========================================================================
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.215, -0.04, 0);
    hips.add(hip);

    // Smooth dark titanium hip ball-socket
    const hipBall = makeMesh(trackGeo(new THREE.SphereGeometry(0.13, 18, 14)), darkEndo);
    hip.add(hipBall);

    // Sculpted Athletic Human Quadriceps & Hamstring Thigh (LatheGeometry, 24 segs!)
    const thighGeo = trackGeo(
      makeLathe(
        [
          [0.112, -0.61], // tapered knee entrance
          [0.136, -0.48],
          [0.166, -0.3], // muscular quad sweep
          [0.172, -0.14], // full upper athletic thigh
          [0.14, -0.02],
        ],
        24
      )
    );
    const thighBlue = makeMesh(thighGeo, secondaryArmor);
    thighBlue.scale.set(0.96, 1.0, 1.12);
    hip.add(thighBlue);

    // Smooth Curved Sculpted Gold Outer-Thigh Armor Plate (wraps organically around lateral quad!)
    const thighGoldGeo = trackGeo(
      makeLathe(
        [
          [0.125, -0.54],
          [0.158, -0.36],
          [0.184, -0.18],
          [0.165, -0.06],
        ],
        18,
        side === 1 ? -0.35 : Math.PI - 0.85,
        1.2
      )
    );
    const thighGold = makeMesh(thighGoldGeo, primaryArmor);
    thighGold.scale.set(1.02, 1.0, 1.12);
    hip.add(thighGold);

    // Exposed Twin Chrome Hydraulic Thigh Pistons + Glowing Blue Side Channel
    const thighPiston = makeMesh(
      trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.5, 12)),
      pistonChrome
    );
    thighPiston.position.set(-side * 0.045, -0.31, 0.148);
    hip.add(thighPiston);

    const thighPistonBack = makeMesh(
      trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.46, 10)),
      pistonChrome
    );
    thighPistonBack.position.set(0, -0.3, -0.15);
    hip.add(thighPistonBack);

    const thighGlow = makeMesh(trackGeo(new THREE.CapsuleGeometry(0.016, 0.24, 8, 10)), glowMat);
    thighGlow.position.set(side * 0.172, -0.3, 0.055);
    hip.add(thighGlow);

    // Smooth Mechanical Rotary Knee Joint + Rounded Domed Gold Patella Armor!
    const knee = new THREE.Group();
    knee.position.y = -0.62;
    hip.add(knee);

    const kneeBall = makeMesh(trackGeo(new THREE.SphereGeometry(0.118, 18, 14)), darkEndo);
    knee.add(kneeBall);

    const kneeHub = makeMesh(trackGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.26, 20)), pistonChrome);
    kneeHub.rotation.z = Math.PI / 2;
    knee.add(kneeHub);

    // Smooth Rounded Domed Gold Knee Armor Shield (ZERO sharp box!)
    const kneeGoldCap = makeMesh(trackGeo(new THREE.SphereGeometry(0.148, 22, 16)), primaryArmor);
    kneeGoldCap.scale.set(0.95, 1.12, 0.78);
    kneeGoldCap.position.set(0, 0.01, 0.105);
    knee.add(kneeGoldCap);

    // Sculpted Athletic Human Calf / Shin (LatheGeometry with true gastrocnemius curve!)
    const calfGeo = trackGeo(
      makeLathe(
        [
          [0.086, -0.57], // athletic slim ankle
          [0.104, -0.45],
          [0.146, -0.26], // full muscular calf belly
          [0.142, -0.14],
          [0.114, -0.02],
        ],
        24
      )
    );
    const calfBlue = makeMesh(calfGeo, secondaryArmor);
    calfBlue.scale.set(0.95, 1.0, 1.08);
    calfBlue.position.set(0, 0, -0.01);
    knee.add(calfBlue);

    // Smooth Curved Sculpted Gold Front Shin Greave hugging the calf front!
    const greaveGeo = trackGeo(
      makeLathe(
        [
          [0.102, -0.54],
          [0.126, -0.38],
          [0.158, -0.2],
          [0.145, -0.08],
        ],
        20,
        -0.75,
        1.5
      )
    );
    const shinGoldGreave = makeMesh(greaveGeo, primaryArmor);
    shinGoldGreave.scale.set(0.98, 1.0, 1.12);
    shinGoldGreave.position.set(0, 0, 0.012);
    knee.add(shinGoldGreave);

    // Glowing Vertical Blue Shin Plasma Channel + Rear Chrome Achilles Piston
    const shinGlow = makeMesh(trackGeo(new THREE.CapsuleGeometry(0.014, 0.24, 8, 10)), glowMat);
    shinGlow.position.set(side * 0.075, -0.3, 0.142);
    knee.add(shinGlow);

    const achillesPiston = makeMesh(
      trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.44, 12)),
      pistonChrome
    );
    achillesPiston.position.set(0, -0.32, -0.14);
    knee.add(achillesPiston);

    // Rotary Ankle Discs
    const ankleHub = makeMesh(trackGeo(new THREE.CylinderGeometry(0.074, 0.074, 0.24, 18)), pistonChrome);
    ankleHub.rotation.z = Math.PI / 2;
    ankleHub.position.set(0, -0.57, 0.01);
    knee.add(ankleHub);

    // Sculpted Curved Heavyweight Wrestling Boot (Bottom flush at knee local y = -0.72 => world y = 0.00!)
    // Rounded Armored Heel Counter
    const bootHeel = makeMesh(trackGeo(new THREE.SphereGeometry(0.125, 18, 14)), secondaryArmor);
    bootHeel.scale.set(1.06, 0.72, 1.18);
    bootHeel.position.set(0, -0.635, -0.03);
    knee.add(bootHeel);

    // Smooth Arched Mid-Foot & Rounded Gold Toe-Cap Dome
    const bootToe = makeMesh(trackGeo(new THREE.SphereGeometry(0.138, 20, 14)), primaryArmor);
    bootToe.scale.set(1.05, 0.62, 1.48);
    bootToe.position.set(0, -0.648, 0.135);
    knee.add(bootToe);

    // Sculpted Dark Rubber Wrestling Boot Sole (bottom sits flush at y = -0.72)
    const soleGeo = trackGeo(new THREE.CapsuleGeometry(0.12, 0.22, 10, 16));
    const bootSole = makeMesh(soleGeo, darkEndo);
    bootSole.rotation.x = Math.PI / 2;
    bootSole.scale.set(1.16, 1.0, 0.36);
    bootSole.position.set(0, -0.676, 0.095);
    knee.add(bootSole);

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // =========================================================================
  // 6. FLOATING 3D OVERHEAD PLAYER NAME + PROFILE PHOTO NAMEPLATE SPRITE
  // =========================================================================
  const nameCanvas = document.createElement('canvas');
  nameCanvas.width = 512;
  nameCanvas.height = 128;
  const nameTex = trackTex(new THREE.CanvasTexture(nameCanvas));
  nameTex.colorSpace = THREE.SRGBColorSpace;

  const spriteMat = trackMat(
    new THREE.SpriteMaterial({
      map: nameTex,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    })
  );
  const nameplateSprite = new THREE.Sprite(spriteMat);
  nameplateSprite.scale.set(2.08, 0.52, 1);
  nameplateSprite.position.set(0, 3.12, 0);
  nameplateSprite.renderOrder = 20;
  root.add(nameplateSprite);

  const setNameplate = (name: string, nextPhotoUrl?: string, isBoss?: boolean) => {
    drawNameplateCanvas(nameCanvas, name, fighter.glowColor, null, isBoss);
    nameTex.needsUpdate = true;

    if (nextPhotoUrl && nextPhotoUrl.startsWith('https://')) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        drawNameplateCanvas(nameCanvas, name, fighter.glowColor, img, isBoss);
        nameTex.needsUpdate = true;
      };
      img.onerror = () => {};
      img.src = nextPhotoUrl;
    }
  };

  setNameplate(playerName, photoUrl, fighter.isBoss);

  const scaleFactor = fighter.isBoss ? 1.06 : 1.0;
  root.scale.setScalar(scaleFactor);

  return {
    root,
    hips,
    torso,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    coreMesh,
    nameplateSprite,
    contactShadow,
    armorMaterials: [primaryArmor, secondaryArmor],
    glowMaterial: glowMat,
    setNameplate,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
