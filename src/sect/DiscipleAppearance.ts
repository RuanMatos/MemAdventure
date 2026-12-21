export interface DiscipleAppearance {
  name: string; robe: string; trim: string; inner: string; skin: string; hair: string;
  hairStyle: 'knot' | 'long' | 'cropped'; elder: boolean;
}
const styles: DiscipleAppearance[] = [
  { name: 'Jade', robe: '#426b61', trim: '#c2a366', inner: '#293c3c', skin: '#d4a487', hair: '#282326', hairStyle: 'knot', elder: false },
  { name: 'Lótus', robe: '#866479', trim: '#d3b78b', inner: '#493d50', skin: '#e0b197', hair: '#31242a', hairStyle: 'long', elder: false },
  { name: 'Névoa', robe: '#607589', trim: '#c5ac77', inner: '#303e4e', skin: '#bb896e', hair: '#555053', hairStyle: 'cropped', elder: true },
  { name: 'Ocre', robe: '#967047', trim: '#d2b884', inner: '#4c4238', skin: '#c99272', hair: '#252225', hairStyle: 'knot', elder: false },
  { name: 'Ameixa', robe: '#705776', trim: '#d0ad78', inner: '#3f3548', skin: '#d7a182', hair: '#393036', hairStyle: 'long', elder: true },
  { name: 'Bambu', robe: '#738061', trim: '#c8ab70', inner: '#384438', skin: '#ad795e', hair: '#242123', hairStyle: 'cropped', elder: false }
];
export function discipleAppearance(id: string): DiscipleAppearance {
  const initial = /^disc_([123])$/.exec(id);
  if (initial) return styles[Number(initial[1])-1];
  let hash = 2166136261;
  for (let i=0;i<id.length;i++) hash = Math.imul(hash ^ id.charCodeAt(i),16777619);
  return styles[(hash >>> 0) % styles.length];
}
