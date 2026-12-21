import * as THREE from 'three';
import { createRng, generateSpeciesDNA, type SpeciesDNA } from './SpeciesDNA';

export type MobRank = 'Common' | 'Spirit' | 'Nascent' | 'Boss';

export interface AttackResult {
  killed: boolean;
  xp: number;
  qi: number;
  name: string;
}

interface MobParts {
  body: THREE.Mesh;
  head: THREE.Mesh;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  qiHalo: THREE.Mesh;
  qiCore: THREE.Mesh;
  tailPivot?: THREE.Object3D;
  leftWingPivot?: THREE.Object3D;
  rightWingPivot?: THREE.Object3D;
}

interface MobInstance {
  id: number;
  name: string;
  dna: SpeciesDNA;
  rank: MobRank;
  group: THREE.Group;
  parts: MobParts;
  hp: number;
  maxHp: number;
  xpReward: number;
  qiReward: number;
  rankScale: number;
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
  yaw: number;
  gaitPhase: number;
  idleTimer: number;
  hitFlashTimer: number;
  knockbackVel: THREE.Vector3;
  materials: THREE.MeshStandardMaterial[];
  baseEmissives: THREE.Color[];
}

interface PendingRespawn {
  timer: number;
  seed: number;
}

const RANK_CONFIG: Record<
  MobRank,
  { title: string; scale: number; hp: number; xp: number; qi: number; auraColor: number }
> = {
  Common: { title: 'Outer Sect', scale: 0.95, hp: 45, xp: 30, qi: 15, auraColor: 0x94a3b8 },
  Spirit: { title: 'Core Disciple', scale: 1.12, hp: 85, xp: 65, qi: 30, auraColor: 0x2dd4bf },
  Nascent: { title: 'Nascent Beast', scale: 1.3, hp: 135, xp: 120, qi: 55, auraColor: 0xfbbf24 },
  Boss: { title: 'Calamity Sovereign', scale: 1.6, hp: 240, xp: 280, qi: 120, auraColor: 0xe11d48 },
};

export class ProceduralMobManager {
  private readonly scene: THREE.Scene;
  private readonly getHeightAt: (x: number, z: number) => number;
  private mobs: MobInstance[] = [];
  private pendingRespawns: PendingRespawn[] = [];
  private nextId = 1;

  constructor(scene: THREE.Scene, getHeightAt: (x: number, z: number) => number) {
    this.scene = scene;
    this.getHeightAt = getHeightAt;
  }

  public spawnInitialMobs(count: number): void {
    for (let i = 0; i < count; i++) {
      this.spawnMob(1000 + i * 7919);
    }
  }

  public update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    const clampedDt = Math.min(dt, 0.05);

    for (let i = this.pendingRespawns.length - 1; i >= 0; i--) {
      this.pendingRespawns[i].timer -= clampedDt;
      if (this.pendingRespawns[i].timer <= 0) {
        const seed = this.pendingRespawns[i].seed;
        this.pendingRespawns.splice(i, 1);
        this.spawnMob(seed);
      }
    }

    for (const mob of this.mobs) {
      if (mob.hitFlashTimer > 0) {
        mob.hitFlashTimer = Math.max(0, mob.hitFlashTimer - clampedDt);
        const flashFactor = mob.hitFlashTimer / 0.18;
        for (let m = 0; m < mob.materials.length; m++) {
          mob.materials[m].emissive
            .copy(mob.baseEmissives[m])
            .lerp(new THREE.Color(0xffffff), flashFactor * 0.85);
        }
      }

      if (mob.knockbackVel.lengthSq() > 0.001) {
        mob.pos.addScaledVector(mob.knockbackVel, clampedDt);
        mob.knockbackVel.multiplyScalar(Math.max(0, 1 - clampedDt * 8));
      }

      const distToPlayer = mob.pos.distanceTo(playerPos);
      let isMoving = false;
      let moveSpeed = mob.dna.speed;

      if (mob.dna.behavior === 'aggressive' && distToPlayer < 18) {
        if (distToPlayer > 2.6) {
          isMoving = true;
          moveSpeed = mob.dna.speed * 1.15;
          const dx = playerPos.x - mob.pos.x;
          const dz = playerPos.z - mob.pos.z;
          const desiredYaw = Math.atan2(dx, dz);
          mob.yaw = this.lerpAngle(mob.yaw, desiredYaw, clampedDt * 6.0);
          this.tryAdvance(mob, dx, dz, distToPlayer, moveSpeed * clampedDt);
        } else {
          isMoving = true;
          const lookAngle = Math.atan2(playerPos.x - mob.pos.x, playerPos.z - mob.pos.z);
          mob.yaw = this.lerpAngle(mob.yaw, lookAngle, clampedDt * 6.0);
          const strafeDir = mob.id % 2 === 0 ? 1 : -1;
          const perpX = -(playerPos.z - mob.pos.z) * strafeDir;
          const perpZ = (playerPos.x - mob.pos.x) * strafeDir;
          this.tryAdvance(mob, perpX, perpZ, distToPlayer, moveSpeed * 0.65 * clampedDt);
        }
      } else if (mob.dna.behavior === 'curious' && distToPlayer < 18) {
        const dx = playerPos.x - mob.pos.x;
        const dz = playerPos.z - mob.pos.z;
        const lookAngle = Math.atan2(dx, dz);
        mob.yaw = this.lerpAngle(mob.yaw, lookAngle, clampedDt * 4.0);

        if (distToPlayer > 6.2) {
          isMoving = true;
          this.tryAdvance(mob, dx, dz, distToPlayer, moveSpeed * 0.85 * clampedDt);
        }
      } else if (mob.idleTimer > 0) {
        mob.idleTimer -= clampedDt;
        if (distToPlayer < 9) {
          const lookAngle = Math.atan2(playerPos.x - mob.pos.x, playerPos.z - mob.pos.z);
          mob.yaw = this.lerpAngle(mob.yaw, lookAngle, clampedDt * 3.0);
        }
      } else {
        const dx = mob.targetPos.x - mob.pos.x;
        const dz = mob.targetPos.z - mob.pos.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 1.2) {
          mob.idleTimer = 1.2 + (mob.id % 3) * 0.8;
          mob.targetPos.copy(this.pickValidSpot(mob.id * 97 + Math.floor(elapsed * 10)));
        } else {
          isMoving = true;
          const desiredYaw = Math.atan2(dx, dz);
          mob.yaw = this.lerpAngle(mob.yaw, desiredYaw, clampedDt * 5.0);

          const moved = this.tryAdvance(mob, dx, dz, dist, moveSpeed * clampedDt);
          if (!moved) {
            mob.targetPos.copy(this.pickValidSpot(mob.id * 131 + Math.floor(elapsed * 17)));
          }
        }
      }

      const groundY = this.getHeightAt(mob.pos.x, mob.pos.z);
      mob.pos.y = groundY;

      const gaitSpeed = isMoving ? 7.5 : 2.2;
      mob.gaitPhase += clampedDt * gaitSpeed;

      const bob = isMoving
        ? Math.abs(Math.sin(mob.gaitPhase)) * 0.11 * mob.rankScale
        : Math.sin(mob.gaitPhase) * 0.04 * mob.rankScale;

      mob.group.position.set(mob.pos.x, mob.pos.y + bob, mob.pos.z);
      mob.group.rotation.y = mob.yaw;

      const swing = isMoving ? Math.sin(mob.gaitPhase) * 0.55 : Math.sin(mob.gaitPhase) * 0.08;
      mob.parts.leftArm.rotation.x = swing;
      mob.parts.rightArm.rotation.x = -swing;
      mob.parts.leftLeg.rotation.x = -swing * 0.9;
      mob.parts.rightLeg.rotation.x = swing * 0.9;

      if (mob.parts.tailPivot) {
        mob.parts.tailPivot.rotation.y = Math.sin(elapsed * 4.5 + mob.id) * 0.38;
        mob.parts.tailPivot.rotation.x = -0.35 + Math.cos(elapsed * 3.0 + mob.id) * 0.12;
      }
      if (mob.parts.leftWingPivot && mob.parts.rightWingPivot) {
        const flap = Math.sin(elapsed * 6.5 + mob.id) * 0.42;
        mob.parts.leftWingPivot.rotation.y = 0.35 + flap;
        mob.parts.rightWingPivot.rotation.y = -0.35 - flap;
      }

      mob.parts.qiHalo.rotation.z = elapsed * 1.4 + mob.id;
      mob.parts.qiHalo.position.y = 2.08 + Math.sin(elapsed * 2.5 + mob.id) * 0.08;
      const pulse = 1 + Math.sin(elapsed * 4 + mob.id) * 0.12;
      mob.parts.qiCore.scale.setScalar(pulse);
    }
  }

  public triggerAttackOnNearest(playerPos: THREE.Vector3, range: number): AttackResult | null {
    let nearest: MobInstance | null = null;
    let nearestDist = range;

    for (const mob of this.mobs) {
      const d = mob.pos.distanceTo(playerPos);
      if (d <= nearestDist) {
        nearestDist = d;
        nearest = mob;
      }
    }

    if (!nearest) return null;

    const damage = 48;
    nearest.hp -= damage;
    nearest.hitFlashTimer = 0.18;

    const away = new THREE.Vector3().subVectors(nearest.pos, playerPos);
    away.y = 0;
    if (away.lengthSq() > 0.001) {
      away.normalize().multiplyScalar(6.5);
      nearest.knockbackVel.copy(away);
    }

    if (nearest.hp <= 0) {
      const result: AttackResult = {
        killed: true,
        xp: nearest.xpReward,
        qi: nearest.qiReward,
        name: nearest.name,
      };
      this.despawnMob(nearest);
      this.pendingRespawns.push({
        timer: 4.5,
        seed: Math.floor(Math.random() * 1000000) + this.nextId * 313,
      });
      return result;
    }

    return {
      killed: false,
      xp: 0,
      qi: 0,
      name: nearest.name,
    };
  }

  private tryAdvance(
    mob: MobInstance,
    dx: number,
    dz: number,
    dist: number,
    step: number
  ): boolean {
    if (dist < 0.001) return false;
    const nextX = mob.pos.x + (dx / dist) * step;
    const nextZ = mob.pos.z + (dz / dist) * step;
    const nextH = this.getHeightAt(nextX, nextZ);
    if (nextH > 0.3) {
      mob.pos.x = nextX;
      mob.pos.z = nextZ;
      return true;
    }
    return false;
  }

  private despawnMob(mob: MobInstance): void {
    this.scene.remove(mob.group);
    mob.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.mobs = this.mobs.filter((m) => m.id !== mob.id);
  }

  private spawnMob(seed: number): void {
    const rand = createRng(seed);
    const dna = generateSpeciesDNA(seed);
    const id = this.nextId++;

    const rankRoll = rand();
    const rank: MobRank =
      rankRoll > 0.9 ? 'Boss' : rankRoll > 0.68 ? 'Nascent' : rankRoll > 0.35 ? 'Spirit' : 'Common';

    const cfg = RANK_CONFIG[rank];
    const materials: THREE.MeshStandardMaterial[] = [];
    const baseEmissives: THREE.Color[] = [];

    const makeMat = (
      color: THREE.ColorRepresentation,
      emissive: THREE.ColorRepresentation = 0x000000,
      emissiveIntensity = 0.25,
      roughness = 0.55
    ) => {
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity,
        roughness,
        metalness: 0.22,
      });
      materials.push(mat);
      baseEmissives.push(new THREE.Color(emissive));
      return mat;
    };

    const group = new THREE.Group();
    const primaryMat = makeMat(dna.primaryColor, 0x000000, 0.1, 0.58);
    const secondaryMat = makeMat(dna.secondaryColor, dna.secondaryColor, 0.38, 0.38);
    const qiMat = makeMat(cfg.auraColor, cfg.auraColor, 1.45, 0.2);

    // 1. Wuxia Torso & Cultivator Robe / Armored Silhouette
    const isHeavy = dna.torsoMesh === 'torso_heavy';
    const isCultivator = !isHeavy && dna.headMesh === 'head_visor';
    const torsoW = isHeavy ? 0.92 : 0.62;
    const torsoH = isHeavy ? 0.98 : 0.88;
    const torsoD = isHeavy ? 0.56 : 0.36;

    const body = new THREE.Mesh(new THREE.BoxGeometry(torsoW, torsoH, torsoD), primaryMat);
    body.position.set(0, 1.08, 0);
    body.castShadow = true;

    // Waist sash & Hanfu robe skirt for slim cultivators
    if (!isHeavy) {
      const sash = new THREE.Mesh(
        new THREE.BoxGeometry(torsoW + 0.06, 0.14, torsoD + 0.06),
        secondaryMat
      );
      sash.position.set(0, -torsoH * 0.36, 0);
      body.add(sash);
    }
    if (isCultivator) {
      const robeSkirt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.48, 0.52, 8),
        primaryMat
      );
      robeSkirt.position.set(0, -torsoH * 0.65, 0);
      robeSkirt.castShadow = true;
      body.add(robeSkirt);
    }

    const leftArm = new THREE.Group();
    const rightArm = new THREE.Group();
    const leftLeg = new THREE.Group();
    const rightLeg = new THREE.Group();

    if (isHeavy) {
      const pauldronGeo = new THREE.DodecahedronGeometry(0.24, 0);
      const pL = new THREE.Mesh(pauldronGeo, secondaryMat);
      pL.position.set(-0.1, 0.05, 0);
      leftArm.add(pL);
      const pR = new THREE.Mesh(pauldronGeo, secondaryMat);
      pR.position.set(0.1, 0.05, 0);
      rightArm.add(pR);
    }

    // 2. Head based on dna.headMesh
    const headSize = isHeavy ? 0.44 : 0.38;
    const head = new THREE.Mesh(
      dna.headMesh === 'head_beast'
        ? new THREE.BoxGeometry(headSize, headSize * 0.9, headSize * 1.32)
        : new THREE.BoxGeometry(headSize, headSize, headSize),
      primaryMat
    );
    head.position.set(
      0,
      1.08 + torsoH * 0.5 + headSize * 0.55,
      dna.headMesh === 'head_beast' ? 0.08 : 0
    );
    head.castShadow = true;

    if (dna.headMesh === 'head_horn') {
      const hornGeo = new THREE.ConeGeometry(0.075, 0.38, 5);
      const hL = new THREE.Mesh(hornGeo, secondaryMat);
      hL.position.set(-0.15, 0.28, 0);
      hL.rotation.z = 0.28;
      const hR = new THREE.Mesh(hornGeo, secondaryMat);
      hR.position.set(0.15, 0.28, 0);
      hR.rotation.z = -0.28;
      head.add(hL, hR);
    } else if (dna.headMesh === 'head_visor') {
      const visor = new THREE.Mesh(new THREE.BoxGeometry(headSize * 0.86, 0.1, 0.08), qiMat);
      visor.position.set(0, 0.04, headSize * 0.48);
      head.add(visor);

      // Conical bamboo / Wuxia cultivator hat
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.24, 10), secondaryMat);
      hat.position.y = 0.24;
      hat.castShadow = true;
      head.add(hat);

      // Jian Qi Sword in right hand
      const jianBlade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.92, 0.11), qiMat);
      jianBlade.position.set(0, -0.56, 0.32);
      jianBlade.rotation.x = Math.PI * 0.35;
      rightArm.add(jianBlade);
    } else {
      // Beast ears
      const earGeo = new THREE.ConeGeometry(0.08, 0.26, 4);
      const eL = new THREE.Mesh(earGeo, secondaryMat);
      eL.position.set(-0.14, 0.24, -0.1);
      const eR = new THREE.Mesh(earGeo, secondaryMat);
      eR.position.set(0.14, 0.24, -0.1);
      head.add(eL, eR);
    }

    // 3. Limbs
    const armGeo = new THREE.BoxGeometry(isHeavy ? 0.25 : 0.18, 0.68, isHeavy ? 0.25 : 0.18);
    const armL = new THREE.Mesh(armGeo, primaryMat);
    armL.position.y = -0.3;
    armL.castShadow = true;
    leftArm.position.set(-(torsoW * 0.5 + 0.14), 1.42, 0);
    leftArm.add(armL);

    const armR = new THREE.Mesh(armGeo, primaryMat);
    armR.position.y = -0.3;
    armR.castShadow = true;
    rightArm.position.set(torsoW * 0.5 + 0.14, 1.42, 0);
    rightArm.add(armR);

    const legGeo = new THREE.BoxGeometry(isHeavy ? 0.28 : 0.2, 0.62, isHeavy ? 0.28 : 0.2);
    const legL = new THREE.Mesh(legGeo, secondaryMat);
    legL.position.y = -0.3;
    legL.castShadow = true;
    leftLeg.position.set(-torsoW * 0.26, 0.64, 0);
    leftLeg.add(legL);

    const legR = new THREE.Mesh(legGeo, secondaryMat);
    legR.position.y = -0.3;
    legR.castShadow = true;
    rightLeg.position.set(torsoW * 0.26, 0.64, 0);
    rightLeg.add(legR);

    // 4. Extra DNA appendage (tail_spike / wing_bat)
    let tailPivot: THREE.Object3D | undefined;
    let leftWingPivot: THREE.Object3D | undefined;
    let rightWingPivot: THREE.Object3D | undefined;

    if (dna.extraMesh === 'tail_spike') {
      tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.72, -torsoD * 0.5);
      const tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.9, 6), secondaryMat);
      tailMesh.rotation.x = -Math.PI * 0.5;
      tailMesh.position.z = -0.42;
      tailMesh.castShadow = true;
      tailPivot.add(tailMesh);
      group.add(tailPivot);
    } else if (dna.extraMesh === 'wing_bat') {
      const wingGeo = new THREE.BoxGeometry(0.78, 0.45, 0.05);
      leftWingPivot = new THREE.Group();
      leftWingPivot.position.set(-0.18, 1.28, -torsoD * 0.52);
      const wL = new THREE.Mesh(wingGeo, secondaryMat);
      wL.position.set(-0.38, 0.1, -0.05);
      wL.rotation.z = 0.25;
      wL.castShadow = true;
      leftWingPivot.add(wL);

      rightWingPivot = new THREE.Group();
      rightWingPivot.position.set(0.18, 1.28, -torsoD * 0.52);
      const wR = new THREE.Mesh(wingGeo, secondaryMat);
      wR.position.set(0.38, 0.1, -0.05);
      wR.rotation.z = -0.25;
      wR.castShadow = true;
      rightWingPivot.add(wR);

      group.add(leftWingPivot, rightWingPivot);
    }

    // 5. Glowing Jade/Gold Qi Core & Halo
    const qiCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), qiMat);
    qiCore.position.set(0, 1.15, torsoD * 0.55);

    const qiHalo = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.036, 8, 24), qiMat);
    qiHalo.position.set(0, 2.08, -0.15);

    if (rank === 'Nascent' || rank === 'Boss') {
      const outerHalo = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.022, 6, 24), secondaryMat);
      qiHalo.add(outerHalo);
    }

    group.add(body, head, leftArm, rightArm, leftLeg, rightLeg, qiCore, qiHalo);
    group.scale.set(
      dna.scale[0] * cfg.scale,
      dna.scale[1] * cfg.scale,
      dna.scale[2] * cfg.scale
    );

    const spawnPos = this.pickValidSpot(seed + 42);
    group.position.copy(spawnPos);
    this.scene.add(group);

    this.mobs.push({
      id,
      name: `[${cfg.title}] ${dna.speciesName}`,
      dna,
      rank,
      group,
      parts: {
        body,
        head,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
        qiHalo,
        qiCore,
        tailPivot,
        leftWingPivot,
        rightWingPivot,
      },
      hp: cfg.hp,
      maxHp: cfg.hp,
      xpReward: cfg.xp,
      qiReward: cfg.qi,
      rankScale: cfg.scale * dna.scale[1],
      pos: spawnPos.clone(),
      targetPos: this.pickValidSpot(seed + 199),
      yaw: rand() * Math.PI * 2,
      gaitPhase: rand() * Math.PI * 2,
      idleTimer: rand() * 2,
      hitFlashTimer: 0,
      knockbackVel: new THREE.Vector3(),
      materials,
      baseEmissives,
    });
  }

  private pickValidSpot(seed: number): THREE.Vector3 {
    const rand = createRng(seed);
    for (let attempt = 0; attempt < 20; attempt++) {
      const angle = rand() * Math.PI * 2;
      const radius = 10 + rand() * 44;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = this.getHeightAt(x, z);
      if (y > 0.4 && y < 22) {
        return new THREE.Vector3(x, y, z);
      }
    }
    const fallbackY = this.getHeightAt(12, 12);
    return new THREE.Vector3(12, fallbackY, 12);
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * Math.min(1, t);
  }
}
