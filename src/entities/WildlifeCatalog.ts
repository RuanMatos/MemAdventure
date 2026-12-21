import { createRng, type SpeciesDNA, type MobBehavior } from './SpeciesDNA';

export type WildlifeForm = 'deer' | 'fox' | 'tiger' | 'wolf' | 'boar' | 'bird' | 'turtle' | 'dragon' | 'lion';
export interface WildlifeEntry {
  id: string; name: string; form: WildlifeForm; primary: string; secondary: string;
  behavior: MobBehavior; habitat: 'forest' | 'grassland' | 'water' | 'mountain';
  size: number; mythic: boolean;
}
// Original interpretations of animals and Chinese mythological motifs.
export const WILDLIFE: readonly WildlifeEntry[] = [
  { id:'deer', name:'Cervo-da-bruma', form:'deer', primary:'#a57c53', secondary:'#e5d4a6', behavior:'passive', habitat:'forest', size:1, mythic:false },
  { id:'fox', name:'Raposa-vermelha', form:'fox', primary:'#bd6636', secondary:'#f3d9ac', behavior:'curious', habitat:'forest', size:.58, mythic:false },
  { id:'tiger', name:'Tigre-da-montanha', form:'tiger', primary:'#c28a40', secondary:'#302a28', behavior:'aggressive', habitat:'mountain', size:1.15, mythic:false },
  { id:'wolf', name:'Lobo-cinzento', form:'wolf', primary:'#72777a', secondary:'#c4c0b1', behavior:'curious', habitat:'mountain', size:.88, mythic:false },
  { id:'boar', name:'Javali-do-bambu', form:'boar', primary:'#665448', secondary:'#c7ad88', behavior:'aggressive', habitat:'forest', size:.86, mythic:false },
  { id:'crane', name:'Grou-branco', form:'bird', primary:'#e4e0d1', secondary:'#b54336', behavior:'passive', habitat:'water', size:.85, mythic:false },
  { id:'turtle', name:'Tartaruga-de-lótus', form:'turtle', primary:'#63775a', secondary:'#ae9b6c', behavior:'passive', habitat:'water', size:.72, mythic:false },
  { id:'qilin', name:'Qilin de Jade', form:'deer', primary:'#568f7b', secondary:'#e2bd72', behavior:'curious', habitat:'grassland', size:1.15, mythic:true },
  { id:'jiuwei', name:'Jiuwei da Lua', form:'fox', primary:'#ddd6c6', secondary:'#b65c59', behavior:'curious', habitat:'forest', size:.82, mythic:true },
  { id:'qinglong', name:'Qinglong Celeste', form:'dragon', primary:'#397d85', secondary:'#c9ad67', behavior:'curious', habitat:'mountain', size:1.32, mythic:true },
  { id:'xuanwu', name:'Xuanwu das Águas', form:'turtle', primary:'#344e54', secondary:'#76a7a2', behavior:'passive', habitat:'water', size:1.3, mythic:true },
  { id:'zhuque', name:'Zhuque Carmesim', form:'bird', primary:'#a44736', secondary:'#e4ab53', behavior:'curious', habitat:'mountain', size:1.1, mythic:true },
  { id:'baize', name:'Baize das Nuvens', form:'lion', primary:'#d0c6b1', secondary:'#9a8359', behavior:'curious', habitat:'grassland', size:1.08, mythic:true }
];

export function createWildlifeDNA(entry: WildlifeEntry, seed: number): SpeciesDNA {
  const rng = createRng(seed), s = entry.size * (.92 + rng()*.16);
  return {
    seed, speciesName: entry.name, speciesId: entry.id, form: entry.form, habitat: entry.habitat,
    headMesh: entry.mythic ? 'head_horn' : 'head_beast', torsoMesh: 'torso_slim',
    extraMesh: entry.form === 'bird' ? 'wing_bat' : 'tail_spike',
    primaryColor: entry.primary, secondaryColor: entry.secondary,
    scale: [s*(.97+rng()*.06),s,s*(.97+rng()*.06)], behavior: entry.behavior,
    speed: entry.form === 'turtle' ? .7 : entry.form === 'bird' ? 1.5 :
      entry.behavior === 'aggressive' ? 2.6 : 1.7
  };
}
