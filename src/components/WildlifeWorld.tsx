import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { advanceMotion } from '../animation/MotionBlend';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { createRng } from '../entities/SpeciesDNA';
import { WILDLIFE, createWildlifeDNA, type WildlifeEntry } from '../entities/WildlifeCatalog';
import type { EntityAgent } from './ProceduralCrowd';
import { getWildlifeParts, wildlifeMaterial } from './WildlifeGeometry';

interface Animal { agent: EntityAgent; entry: WildlifeEntry; rng: ()=>number; turnIn: number; phase: number }
function habitatSpot(entry: WildlifeEntry, rng: ()=>number, height: (x:number,z:number)=>number,
  center?: THREE.Vector3): THREE.Vector3 | null {
  for(let i=0;i<35;i++) {
    const angle=rng()*Math.PI*2, radius=center ? 5+rng()*12 : 10+rng()*41;
    const x=(center?.x??0)+Math.cos(angle)*radius, z=(center?.z??0)+Math.sin(angle)*radius;
    const y=height(x,z);
    if(Math.hypot(x,z)>65 || Math.hypot(x,z)<8 || y<.8 || y>22) continue;
    if(entry.habitat==='water' && y>4.5 && i<25) continue;
    if(entry.habitat==='mountain' && y<3.5 && i<20) continue;
    return new THREE.Vector3(x,y,z);
  }
  return null;
}
function createAnimals(height: (x:number,z:number)=>number): Animal[] {
  const animals: Animal[]=[];
  for(let i=0;i<WILDLIFE.length;i++) {
    const entry=WILDLIFE[i], rng=createRng(3301+i*907);
    const position=habitatSpot(entry,rng,height);
    if(!position) continue;
    const target=habitatSpot(entry,rng,height,position) ?? position.clone();
    animals.push({ entry,rng,turnIn:2+rng()*6,phase:rng()*6,
      agent:{ id:10000+i,dna:createWildlifeDNA(entry,3301+i*907),position,target,
        rotationY:rng()*Math.PI*2,phaseOffset:rng()*6,energy:75+rng()*25,breedCooldown:20,alive:true } });
  }
  return animals;
}
function AnimalActor({ animal, selected, onSelect }: {
  animal: Animal; selected: boolean; onSelect: (a:EntityAgent)=>void;
}) {
  const { agent }=animal;
  const parts=useMemo(()=>getWildlifeParts(agent.dna),[agent.dna]);
  const root=useRef<THREE.Group>(null), detail=useRef<THREE.Group>(null), far=useRef<THREE.Mesh>(null);
  const head=useRef<THREE.Group>(null), tail=useRef<THREE.Group>(null), wingL=useRef<THREE.Group>(null), wingR=useRef<THREE.Group>(null);
  const legs=useRef<(THREE.Group|null)[]>([]);
  const motion=useRef({phase:animal.phase,travel:0,work:0});
  useFrame(({camera},delta)=>{
    if(!root.current) return;
    root.current.position.copy(agent.position);
    root.current.rotation.y=agent.rotationY;
    root.current.scale.set(...agent.dna.scale);
    const near=selected || camera.position.distanceToSquared(agent.position)<24*24;
    if(detail.current) detail.current.visible=near;
    if(far.current) far.current.visible=!near;
    const m=motion.current=advanceMotion(motion.current,delta,
      Math.hypot(agent.target.x-agent.position.x,agent.target.z-agent.position.z)>.4 ? 1 : 0,0);
    const t=m.phase;
    if(head.current) head.current.rotation.y=Math.sin(t*.31)*.12;
    if(tail.current) tail.current.rotation.y=Math.sin(t*.8)*.16;
    legs.current.forEach((g,i)=>{ if(g) g.rotation.x=Math.sin(t+(i===0||i===3?0:Math.PI))*.28*m.travel; });
    if(wingL.current) wingL.current.rotation.z=Math.sin(t*.5)*.16;
    if(wingR.current) wingR.current.rotation.z=-Math.sin(t*.5)*.16;
  });
  const click=(e:ThreeEvent<MouseEvent>)=>{ e.stopPropagation(); onSelect(agent); };
  return <group ref={root} dispose={null}>
    <mesh position={[0,.65,0]} scale={[.8,.7,1.2]} onClick={click}>
      <sphereGeometry args={[1,8,6]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
    </mesh>
    <group ref={detail}>
      <mesh geometry={parts.body} material={wildlifeMaterial} castShadow receiveShadow />
      <group ref={head} position={parts.headAt}><mesh geometry={parts.head} material={wildlifeMaterial} castShadow /></group>
      {parts.legs.map((p,i)=><group key={i} ref={g=>{legs.current[i]=g;}} position={p}>
        <mesh geometry={parts.leg} material={wildlifeMaterial} castShadow />
      </group>)}
      <group ref={tail} position={parts.tailAt}><mesh geometry={parts.tail} material={wildlifeMaterial} castShadow /></group>
      {parts.wing && <>
        <group ref={wingL} position={[.12,parts.tailAt[1],0]}><mesh geometry={parts.wing} material={wildlifeMaterial} castShadow /></group>
        <group ref={wingR} position={[-.12,parts.tailAt[1],0]} scale={[-1,1,1]}><mesh geometry={parts.wing} material={wildlifeMaterial} castShadow /></group>
      </>}
    </group>
    <mesh ref={far} geometry={parts.far} material={wildlifeMaterial} visible={false} />
    {selected && <mesh rotation={[-Math.PI/2,0,0]} position={[0,.045,0]}>
      <ringGeometry args={[.72,.77,32]} /><meshBasicMaterial color="#e0c482" transparent opacity={.8} />
    </mesh>}
  </group>;
}
export function WildlifeWorld({ heightAt, selectedId, onSelect, registry }: {
  heightAt: (x:number,z:number)=>number; selectedId?: number; onSelect?: (a:EntityAgent)=>void;
  registry: MutableRefObject<Map<string,EntityAgent>>;
}) {
  const animals=useMemo(()=>createAnimals(heightAt),[heightAt]);
  useEffect(()=>{
    const map=registry.current;
    for(const animal of animals) map.set(animal.entry.id,animal.agent);
    return ()=>map.clear();
  },[animals,registry]);
  const accumulator=useRef(0);
  useFrame((_,delta)=>{
    accumulator.current+=Math.min(delta,.1);
    if(accumulator.current<.2) return;
    const dt=accumulator.current; accumulator.current=0;
    for(const animal of animals) {
      const a=animal.agent;
      animal.turnIn-=dt;
      if(animal.turnIn<=0) {
        a.target.copy(habitatSpot(animal.entry,animal.rng,heightAt,a.position) ?? a.position);
        animal.turnIn=4+animal.rng()*9;
      }
      // Animals keep distance from nearby territorial wildlife.
      let fleeing=false;
      if(a.dna.behavior!=='aggressive') for(const other of animals) {
        if(other===animal || other.agent.dna.behavior!=='aggressive') continue;
        const dx=a.position.x-other.agent.position.x, dz=a.position.z-other.agent.position.z, d=Math.hypot(dx,dz);
        if(d<5 && d>.01) {
          a.target.set(a.position.x+dx/d*5,a.position.y,a.position.z+dz/d*5);
          fleeing=true; break;
        }
      }
      const dx=a.target.x-a.position.x,dz=a.target.z-a.position.z,d=Math.hypot(dx,dz);
      if(d>.25) {
        const step=Math.min(d,a.dna.speed*dt*(fleeing?1.5:1));
        const x=a.position.x+dx/d*step,z=a.position.z+dz/d*step,y=heightAt(x,z);
        if(y>.8 && Math.hypot(x,z)>8 && Math.hypot(x,z)<67) {
          a.position.set(x,y,z); a.rotationY=Math.atan2(dx,dz);
        } else animal.turnIn=0;
      }
      a.energy=Math.max(60,Math.min(100,a.energy+dt*(d<1?.3:-.04)));
    }
  },-2);
  return <group name="wuxia-wildlife">{animals.map(a=><AnimalActor key={a.agent.id} animal={a}
    selected={selectedId===a.agent.id} onSelect={agent=>onSelect?.(agent)} />)}</group>;
}
