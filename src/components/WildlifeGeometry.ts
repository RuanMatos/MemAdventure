import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SpeciesDNA } from '../entities/SpeciesDNA';
import type { WildlifeForm } from '../entities/WildlifeCatalog';

export function wildlifeForm(dna: SpeciesDNA): WildlifeForm {
  return dna.form ?? (dna.headMesh === 'head_horn' ? 'deer' : dna.extraMesh === 'wing_bat' ? 'bird' : 'wolf');
}
const cache = new Map<string, WildlifeParts>();
interface WildlifeParts {
  body: THREE.BufferGeometry; head: THREE.BufferGeometry; leg: THREE.BufferGeometry;
  tail: THREE.BufferGeometry; wing?: THREE.BufferGeometry; far: THREE.BufferGeometry;
  headAt: [number,number,number]; legs: [number,number,number][]; tailAt: [number,number,number];
}
export const wildlifeMaterial = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.83 });
function build(dna: SpeciesDNA): WildlifeParts {
  const form = wildlifeForm(dna), primary=dna.primaryColor, accent=dna.secondaryColor;
  const key = form+'|'+primary+'|'+accent+'|'+dna.speciesId;
  const cached=cache.get(key);
  if (cached) return cached;
  const dark='#302b29', eye='#201c19', pale='#e5d7b8';
  let pieces: THREE.BufferGeometry[]=[];
  const add=(g:THREE.BufferGeometry,c:string,pos:THREE.Vector3,scale:THREE.Vector3,rot=new THREE.Quaternion())=>{
    g.applyMatrix4(new THREE.Matrix4().compose(pos,rot,scale));
    const flat=g.index?g.toNonIndexed():g;
    if(flat!==g) g.dispose();
    const col=new THREE.Color(c), colors=new Float32Array(flat.getAttribute('position').count*3);
    for(let i=0;i<colors.length;i+=3) { colors[i]=col.r; colors[i+1]=col.g; colors[i+2]=col.b; }
    flat.setAttribute('color',new THREE.BufferAttribute(colors,3)); pieces.push(flat);
  };
  const ball=(c:string,x:number,y:number,z:number,a:number,b:number,d:number,rx=0,ry=0,rz=0)=>
    add(new THREE.SphereGeometry(1,12,8),c,new THREE.Vector3(x,y,z),new THREE.Vector3(a,b,d),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)));
  const rod=(c:string,a:number[],b:number[],r1:number,r2:number)=>{
    const v=new THREE.Vector3(a[0],a[1],a[2]), w=new THREE.Vector3(b[0],b[1],b[2]), dir=w.clone().sub(v);
    add(new THREE.CylinderGeometry(r2,r1,dir.length(),9),c,v.clone().add(w).multiplyScalar(.5),
      new THREE.Vector3(1,1,1),new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize()));
  };
  const finish=()=>{
    if(!pieces.length) return undefined;
    const geo=mergeGeometries(pieces)!; pieces.forEach(g=>g.dispose()); pieces=[]; return geo;
  };
  const bird=form==='bird', turtle=form==='turtle', dragon=form==='dragon', lion=form==='lion';
  const small=form==='fox', deer=form==='deer', boar=form==='boar';
  const bodyY=turtle?.42:bird?.95:boar?.72:.87;
  const width=turtle?.57:bird?.25:boar?.42:small?.27:.34;
  const length=turtle?.65:bird?.42:dragon?.85:boar?.58:.59;
  ball(primary,0,bodyY,0,width,turtle?.30:bird?.32:.38,length);
  if(turtle) {
    ball(primary,0,.62,-.04,.54,.25,.61);
    for(let i=0;i<7;i++) {
      const a=i*Math.PI*2/7;
      ball(accent,Math.cos(a)*.29,.79,Math.sin(a)*.36-.04,.15,.035,.16);
    }
    ball(accent,0,.85,-.04,.16,.03,.17);
  } else if(bird) {
    ball(pale,0,.92,.23,.17,.25,.23);
  } else {
    ball(accent,0,bodyY-.17,.15,width*.70,.22,length*.55);
    if(form==='tiger' || dragon || (deer && dna.speciesId==='qilin')) {
      for(let i=0;i<5;i++) for(const side of [-1,1]) {
        const z=-length*.72+i*length*.34;
        ball(accent,side*width*.86,bodyY+.07,z,.045,.22,.045,0,0,side*.28);
      }
    }
    if(lion) ball(accent,0,bodyY+.13,.40,width*1.17,.46,.32);
  }
  const body=finish()!;
  const headAt:[number,number,number]=[0,bodyY+.12,length*.78];
  if(bird) {
    rod(primary,[0,0,0],[0,.42,.16],.12,.075);
    ball(primary,0,.43,.19,.13,.13,.15);
    ball(accent,0,.53,.18,.09,.035,.1);
    rod(accent,[0,.42,.28],[0,.39,.49],.065,.008);
    for(const s of [-1,1]) ball(eye,s*.108,.45,.25,.022,.025,.022);
  } else if(turtle) {
    ball(primary,0,.01,.13,.18,.15,.23);
    ball(accent,0,-.055,.24,.13,.06,.13);
    for(const s of [-1,1]) ball(eye,s*.14,.05,.23,.025,.027,.026);
  } else {
    if(deer || dragon) rod(primary,[0,-.07,-.08],[0,.24,.12],.19,.14);
    const hy=deer||dragon?.23:.05, hz=deer||dragon?.13:.12;
    ball(primary,0,hy,hz,boar?.25:.21,.22,.26);
    ball(accent,0,hy-.09,hz+.12,.155,.12,.22);
    ball(dark,0,hy-.045,hz+.31,.09,.063,.07);
    for(const s of [-1,1]) {
      ball(eye,s*.17,hy+.035,hz+.14,.045,.045,.04);
      ball(pale,s*.18,hy+.052,hz+.16,.012,.012,.012);
      ball(primary,s*.15,hy+.18,hz-.03,.085,.16,.07,0,0,-s*.3);
      ball(accent,s*.15,hy+.20,hz+.015,.042,.095,.035,0,0,-s*.3);
    }
    if((deer && dna.speciesId==='qilin') || dragon || (deer && dna.speciesId!=='deer')) {
      for(const s of [-1,1]) {
        rod(accent,[s*.11,hy+.14,hz-.06],[s*.23,hy+.46,hz-.16],.046,.025);
        rod(accent,[s*.20,hy+.36,hz-.13],[s*.33,hy+.48,hz-.05],.025,.008);
      }
    }
    if(boar) for(const s of [-1,1]) rod(pale,[s*.12,hy-.09,hz+.20],[s*.20,hy+.03,hz+.24],.033,.008);
  }
  const head=finish()!;
  const legH=turtle?.22:bird?.72:boar?.50:.65;
  const legs:[number,number,number][]=bird?[[-.11,.78,0],[.11,.78,0]]:
    [[-width*.65,bodyY-.10,length*.55],[width*.65,bodyY-.10,length*.55],
     [-width*.65,bodyY-.10,-length*.55],[width*.65,bodyY-.10,-length*.55]];
  const legRadius=bird?.026:turtle?.10:boar?.12:.08;
  rod(bird?accent:primary,[0,0,0],[0,-legH,0],legRadius*1.35,legRadius*.72);
  ball(bird?accent:dark,0,-legH,.045,legRadius*1.05,.055,legRadius*1.5);
  const leg=finish()!;
  if(dna.speciesId==='jiuwei') {
    for(let i=0;i<9;i++) {
      const a=(i-4)*.24, x=Math.sin(a)*.85, y=.18+Math.cos(a)*.20;
      rod(primary,[0,0,0],[x,y,-.65],.12,.13);
      ball(accent,x,y,-.68,.14,.15,.32,0,-a,0);
    }
  } else if(dragon) {
    for(let i=0;i<5;i++) ball(primary,Math.sin(i*.9)*.15,-i*.025,-i*.22,.23-i*.035,.22-i*.03,.29-i*.025);
  } else if(!turtle && !bird) {
    ball(primary,0,.03,-.29,small?.17:.13,small?.20:.14,.40,-.25);
    ball(accent,0,.10,-.58,small?.15:.10,small?.16:.10,.22);
  } else ball(accent,0,0,-.12,.10,.09,.22);
  const tail=finish()!;
  let wing:THREE.BufferGeometry|undefined;
  if(bird) {
    ball(primary,.30,0,-.05,.38,.10,.30,0,.15);
    for(let i=0;i<5;i++) ball(i%2?primary:accent,.42+i*.045,-i*.008,-.12-i*.045,.24,.045,.07,0,-.5);
    wing=finish();
  }
  const tailAt:[number,number,number]=[0,bodyY-.02,-length*.78];
  const staticParts: THREE.BufferGeometry[]=[body.clone(),head.clone().translate(...headAt),
    tail.clone().translate(...tailAt),...legs.map(p=>leg.clone().translate(...p))];
  if (wing) {
    staticParts.push(wing.clone().translate(.12,bodyY,0));
    const mirrored=wing.clone().scale(-1,1,1).translate(-.12,bodyY,0);
    // Reverse winding after mirroring.
    const indices=mirrored.getAttribute('position').count;
    for (let i=0;i<indices;i+=3) {
      for (const name of Object.keys(mirrored.attributes)) {
        const attr=mirrored.getAttribute(name);
        for (let k=0;k<attr.itemSize;k++) {
          const a=attr.array as Float32Array, j=(i+1)*attr.itemSize+k, l=(i+2)*attr.itemSize+k;
          const tmp=a[j]; a[j]=a[l]; a[l]=tmp;
        }
      }
    }
    staticParts.push(mirrored);
  }
  const far=mergeGeometries(staticParts)!; staticParts.forEach(g=>g.dispose());
  const result={body,head,leg,tail,wing,far,headAt,legs,tailAt};
  cache.set(key,result); return result;
}
export function getWildlifeParts(dna: SpeciesDNA) { return build(dna); }
