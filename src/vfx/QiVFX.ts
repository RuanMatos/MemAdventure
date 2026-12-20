import * as THREE from 'three';

interface ShockwaveEffect {
  kind: 'shockwave';
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  maxScale: number;
}

interface ParticleBurstEffect {
  kind: 'particles';
  points: THREE.Points;
  geometry: THREE.BufferGeometry;
  material: THREE.PointsMaterial;
  velocities: Float32Array;
  age: number;
  duration: number;
  updraft: number;
}

interface SwordSlashEffect {
  kind: 'slash';
  group: THREE.Group;
  materials: THREE.MeshBasicMaterial[];
  velocity: THREE.Vector3;
  age: number;
  duration: number;
  trailTimer: number;
}

type ActiveVFX = ShockwaveEffect | ParticleBurstEffect | SwordSlashEffect;

export class QiVFXManager {
  private readonly scene: THREE.Scene;
  private effects: ActiveVFX[] = [];
  private sparkTexture: THREE.CanvasTexture | null = null;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public spawnQiBurst(pos: THREE.Vector3, color = 0x38bdf8): void {
    // 1. Horizontal expanding shockwave ring
    const ringGeo = new THREE.RingGeometry(0.35, 0.58, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.copy(pos).add(new THREE.Vector3(0, 0.15, 0));
    ringMesh.rotation.x = -Math.PI / 2;
    this.scene.add(ringMesh);

    this.effects.push({
      kind: 'shockwave',
      mesh: ringMesh,
      material: ringMat,
      age: 0,
      duration: 0.55,
      maxScale: 7.5,
    });

    // 2. Additive Qi particle burst
    const count = 42;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      positions[idx] = pos.x;
      positions[idx + 1] = pos.y + 0.4;
      positions[idx + 2] = pos.z;

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.7;
      const speed = 3.5 + Math.random() * 6.5;

      velocities[idx] = Math.sin(phi) * Math.cos(theta) * speed;
      velocities[idx + 1] = Math.cos(phi) * speed * 0.8 + 1.5;
      velocities[idx + 2] = Math.sin(phi) * Math.sin(theta) * speed;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color,
      size: 0.36,
      map: this.getSparkTexture(),
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const points = new THREE.Points(geometry, material);
    this.scene.add(points);

    this.effects.push({
      kind: 'particles',
      points,
      geometry,
      material,
      velocities,
      age: 0,
      duration: 0.65,
      updraft: 1.8,
    });
  }

  public spawnSwordSlash(origin: THREE.Vector3, dir: THREE.Vector3): void {
    const forward = dir.clone().normalize();
    if (forward.lengthSq() < 0.0001) {
      forward.set(0, 0, -1);
    }

    const group = new THREE.Group();
    group.position.copy(origin).addScaledVector(forward, 1.1);

    // Orient group to face along forward vector
    const target = group.position.clone().add(forward);
    group.lookAt(target);

    // Outer cyan Qi crescent
    const outerGeo = new THREE.RingGeometry(0.95, 1.65, 24, 1, -Math.PI * 0.42, Math.PI * 0.84);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerArc = new THREE.Mesh(outerGeo, outerMat);
    outerArc.rotation.y = Math.PI / 2;
    outerArc.rotation.z = -Math.PI / 2;
    outerArc.rotation.x = 0.25;

    // Inner gold core crescent
    const innerGeo = new THREE.RingGeometry(1.15, 1.48, 24, 1, -Math.PI * 0.36, Math.PI * 0.72);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const innerArc = new THREE.Mesh(innerGeo, innerMat);
    innerArc.rotation.copy(outerArc.rotation);

    group.add(outerArc, innerArc);
    this.scene.add(group);

    this.effects.push({
      kind: 'slash',
      group,
      materials: [outerMat, innerMat],
      velocity: forward.multiplyScalar(28),
      age: 0,
      duration: 0.52,
      trailTimer: 0,
    });
  }

  public update(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.age += clampedDt;
      const t = Math.min(1, fx.age / fx.duration);

      if (fx.kind === 'shockwave') {
        const scale = 1 + t * fx.maxScale;
        fx.mesh.scale.setScalar(scale);
        fx.material.opacity = (1 - t) * 0.9;

        if (fx.age >= fx.duration) {
          this.scene.remove(fx.mesh);
          fx.mesh.geometry.dispose();
          fx.material.dispose();
          this.effects.splice(i, 1);
        }
      } else if (fx.kind === 'particles') {
        const posAttr = fx.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const drag = Math.max(0, 1 - clampedDt * 2.5);

        for (let p = 0; p < arr.length; p += 3) {
          arr[p] += fx.velocities[p] * clampedDt;
          arr[p + 1] += fx.velocities[p + 1] * clampedDt;
          arr[p + 2] += fx.velocities[p + 2] * clampedDt;

          fx.velocities[p] *= drag;
          fx.velocities[p + 1] = fx.velocities[p + 1] * drag + fx.updraft * clampedDt;
          fx.velocities[p + 2] *= drag;
        }
        posAttr.needsUpdate = true;
        fx.material.opacity = 1 - t;

        if (fx.age >= fx.duration) {
          this.scene.remove(fx.points);
          fx.geometry.dispose();
          fx.material.dispose();
          this.effects.splice(i, 1);
        }
      } else if (fx.kind === 'slash') {
        fx.group.position.addScaledVector(fx.velocity, clampedDt);
        const fade = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
        for (const mat of fx.materials) {
          mat.opacity = fade * 0.95;
        }

        // Trailing Qi sparks
        fx.trailTimer += clampedDt;
        if (fx.trailTimer >= 0.035) {
          fx.trailTimer = 0;
          this.spawnTrailMotes(fx.group.position, 0x38bdf8);
        }

        if (fx.age >= fx.duration) {
          this.scene.remove(fx.group);
          fx.group.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.geometry.dispose();
            }
          });
          fx.materials.forEach((m) => m.dispose());
          this.effects.splice(i, 1);
        }
      }
    }
  }

  private spawnTrailMotes(pos: THREE.Vector3, color: number): void {
    const count = 6;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      positions[idx] = pos.x + (Math.random() - 0.5) * 0.8;
      positions[idx + 1] = pos.y + (Math.random() - 0.5) * 0.8;
      positions[idx + 2] = pos.z + (Math.random() - 0.5) * 0.8;

      velocities[idx] = (Math.random() - 0.5) * 1.4;
      velocities[idx + 1] = 0.6 + Math.random() * 1.2;
      velocities[idx + 2] = (Math.random() - 0.5) * 1.4;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color,
      size: 0.24,
      map: this.getSparkTexture(),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const points = new THREE.Points(geometry, material);
    this.scene.add(points);

    this.effects.push({
      kind: 'particles',
      points,
      geometry,
      material,
      velocities,
      age: 0,
      duration: 0.3,
      updraft: 0.8,
    });
  }

  private getSparkTexture(): THREE.CanvasTexture {
    if (this.sparkTexture) return this.sparkTexture;

    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.35, 'rgba(125, 211, 252, 0.85)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
    }

    this.sparkTexture = new THREE.CanvasTexture(canvas);
    return this.sparkTexture;
  }
}
