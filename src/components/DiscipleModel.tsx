import { useMemo, useRef } from 'react';
import { advanceMotion } from '../animation/MotionBlend';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { discipleAppearance } from '../sect/DiscipleAppearance';
import type { DiscipleJob } from '../sect/SectSimulation';

type Part = Record<string, THREE.BufferGeometry>;
const models = new Map<string, Record<string, Part>>();
const materials = new Map<string, THREE.MeshStandardMaterial>();
function material(color: string) {
  let m = materials.get(color);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: 0.82 }); materials.set(color,m); }
  return m;
}
function makeParts(style: ReturnType<typeof discipleAppearance>): Record<string, Part> {
  const key = style.name;
  const cached = models.get(key);
  if (cached) return cached;
  const buckets: Record<string, THREE.BufferGeometry[]> = {};
  const add = (color: string, geo: THREE.BufferGeometry, x: number, y: number, z: number,
    sx=1, sy=1, sz=1, rx=0, ry=0, rz=0) => {
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)), new THREE.Vector3(sx,sy,sz));
    geo.applyMatrix4(matrix);
    const flat = geo.index ? geo.toNonIndexed() : geo;
    if (flat !== geo) geo.dispose();
    (buckets[color] ??= []).push(flat);
  };
  const ball = (c:string,x:number,y:number,z:number,sx:number,sy:number,sz:number,rx=0,rz=0) =>
    add(c,new THREE.SphereGeometry(1,12,9),x,y,z,sx,sy,sz,rx,0,rz);
  const cone = (c:string,top:number,bottom:number,h:number,x:number,y:number,z:number,depth=1,rx=0,rz=0) =>
    add(c,new THREE.CylinderGeometry(top,bottom,h,14),x,y,z,1,1,depth,rx,0,rz);
  const finish = (): Part => {
    const out: Part = {};
    for (const [c, geos] of Object.entries(buckets)) {
      out[c] = mergeGeometries(geos)!; geos.forEach(g=>g.dispose());
    }
    for (const c of Object.keys(buckets)) delete buckets[c];
    return out;
  };
  cone(style.robe,.16,.23,.48,0,1.22,0,.67);
  cone(style.robe,.17,.32,.53,0,.74,0,.74);
  cone(style.trim,.313,.32,.035,0,.48,0,.74);
  cone(style.inner,.19,.20,.10,0,.98,0,.73);
  cone(style.trim,.197,.20,.025,0,1.025,0,.74);
  cone(style.skin,.052,.055,.13,0,1.48,0);
  // Crossing collar, embroidery and waist pendant.
  ball(style.trim,-.04,1.32,.115,.025,.20,.018,0,-.48);
  ball(style.trim,.045,1.32,.115,.025,.20,.018,0,.48);
  ball(style.trim,0,.99,.15,.052,.052,.025);
  ball(style.skin,0,1.62,.012,style.elder?.105:.101,.145,.098);
  ball(style.skin,0,1.615,.108,.023,.035,.024);
  for (const side of [-1,1]) {
    ball(style.skin,side*.102,1.615,0,.025,.043,.023);
    ball('#35282a',side*.042,1.645,.099,.023,.009,.008);
    ball(style.hair,side*.044,1.668,.098,.033,.008,.009,0,side*.12);
  }
  ball(style.hair,0,1.714,-.014,.115,.091,.111);
  ball(style.hair,0,1.64,-.065,.112,.12,.065);
  if (style.hairStyle === 'knot') {
    ball(style.trim,0,1.776,-.025,.062,.027,.059);
    ball(style.hair,0,1.825,-.026,.065,.073,.064);
    ball(style.trim,0,1.847,.028,.025,.025,.016);
  } else if (style.hairStyle === 'long') {
    ball(style.hair,0,1.48,-.085,.10,.22,.057);
    ball(style.trim,.088,1.705,-.015,.035,.035,.025);
  }
  if (style.elder) ball(style.hair,0,1.515,.076,.045,.065,.027);
  const body = finish();
  cone(style.robe,.085,.105,.27,0,-.12,0,.94);
  cone(style.trim,.104,.105,.025,0,-.25,0,.94);
  cone(style.inner,.060,.055,.23,0,-.35,0);
  ball(style.skin,0,-.48,0,.048,.062,.045);
  const arm = finish();
  cone(style.inner,.073,.062,.37,0,-.18,0);
  cone(style.inner,.060,.045,.36,0,-.49,0);
  ball(style.inner,0,-.69,.045,.069,.063,.13);
  const leg = finish();
  const parts = { body, arm, leg };
  models.set(key,parts);
  return parts;
}
function PartMeshes({ part }: { part: Part }) {
  return <>{Object.entries(part).map(([color,geometry]) =>
    <mesh key={color} geometry={geometry} material={material(color)} castShadow receiveShadow />)}</>;
}
export function DiscipleModel({ moving, id, job, working = false }: { moving: boolean; id: string; job: DiscipleJob; working?: boolean }) {
  const style = discipleAppearance(id);
  const parts = useMemo(()=>makeParts(style),[style]);
  const body=useRef<THREE.Group>(null), left=useRef<THREE.Group>(null), right=useRef<THREE.Group>(null);
  const legL=useRef<THREE.Group>(null), legR=useRef<THREE.Group>(null);
  const offset = useMemo(()=>id.split('').reduce((n,c)=>n+c.charCodeAt(0),0)*0.17,[id]);
  const motion = useRef({ phase: offset, travel: 0, work: 0 });
  useFrame(({clock},delta)=>{
    const posing = working || (job === 'cultivate' && !moving);
    const m = motion.current = advanceMotion(motion.current,delta,moving ? 1 : 0,posing ? 1 : 0);
    const swing = Math.sin(m.phase)*.43*m.travel;
    const work = (job === 'cultivate' ? 0 : Math.sin(clock.elapsedTime*7+offset)*.55)*m.work;
    const armPose = job === 'cultivate' ? -.38 : -.8;
    const breath = Math.sin(clock.elapsedTime*2+offset);
    if (left.current) {
      left.current.rotation.x = swing*(1-m.work) + armPose*m.work + work*.35;
      left.current.rotation.z = (job === 'cultivate' ? .34 : .04)*m.work;
    }
    if (right.current) {
      right.current.rotation.x = -swing*(1-m.work) + armPose*m.work + work;
      right.current.rotation.z = -(job === 'cultivate' ? .34 : .04)*m.work;
    }
    if (legL.current) legL.current.rotation.x=-swing;
    if (legR.current) legR.current.rotation.x=swing;
    if (body.current) {
      body.current.position.y = Math.abs(Math.sin(m.phase))* .018*m.travel + breath*.008*(1-m.travel);
      body.current.rotation.z = Math.cos(m.phase)*.035*m.travel;
      body.current.rotation.x = .07*m.travel + .06*m.work;
    }
  });
  return <group dispose={null}>
    <group ref={body}><PartMeshes part={parts.body} />
      {(job === 'build' || job === 'gather' || job === 'farm') && <group position={[0,1.18,-.19]}>
        <mesh castShadow>
          <boxGeometry args={[.28,.34,.15]} />
          <meshStandardMaterial color="#73543a" roughness={.94} />
        </mesh>
        <mesh position={[0,.06,-.08]}>
          <boxGeometry args={[.29,.11,.025]} />
          <meshStandardMaterial color="#a2865d" roughness={.9} />
        </mesh>
      </group>}
      {job === 'research' && <group position={[.22,1.03,.10]} rotation={[0,0,-.3]}>
        <mesh castShadow>
          <cylinderGeometry args={[.042,.042,.27,12]} />
          <meshStandardMaterial color="#d6bd89" roughness={.9} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[.045,.045,.045,12]} />
          <meshStandardMaterial color="#79543b" />
        </mesh>
      </group>}
      <group ref={left} position={[-.225,1.4,0]}><PartMeshes part={parts.arm} /></group>
      <group ref={right} position={[.225,1.4,0]}><PartMeshes part={parts.arm} /></group>
      <group ref={legL} position={[-.10,.91,0]}><PartMeshes part={parts.leg} /></group>
      <group ref={legR} position={[.10,.91,0]}><PartMeshes part={parts.leg} /></group>
    </group>
  </group>;
}
