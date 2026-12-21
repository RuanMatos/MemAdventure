import { useState } from 'react';
import { WILDLIFE } from '../entities/WildlifeCatalog';

const habitats = { forest:'Floresta', grassland:'Campos', water:'Águas', mountain:'Montanhas' };
export function WildlifeGuide({ onLocate }: { onLocate:(id:string)=>void }) {
  const [open,setOpen]=useState(false);
  return <div style={{position:'fixed',bottom:16,left:'50%',transform:'translateX(-50%)',zIndex:30,
    color:'#e6e8df',font:'13px system-ui'}}>
    {open && <section aria-label="Bestiário" style={{width:'min(440px, 85vw)',maxHeight:'52vh',overflowY:'auto',
      background:'#17262c',border:'1px solid #73877e',borderRadius:8,padding:12,marginBottom:6,boxShadow:'0 4px 24px #0008'}}>
      <strong style={{color:'#e3c997'}}>Bestiário da ilha</strong>
      <p style={{margin:'5px 0 10px'}}>Selecione uma criatura para localizar e inspecionar.</p>
      <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:5}}>
        {WILDLIFE.map(e=><button key={e.id} type="button" onClick={()=>{onLocate(e.id);setOpen(false);}}
          style={{textAlign:'left',background:'#263b3d',color:'#f1eee1',border:'1px solid #526961',borderRadius:5,padding:7,cursor:'pointer'}}>
          <span style={{display:'inline-block',width:10,height:10,borderRadius:'50%',background:e.primary,border:'1px solid #c8b890',marginRight:5}}/>
          {e.name}<small style={{display:'block',color:'#b6c5bb'}}>{e.mythic?'Espiritual':'Animal'} · {habitats[e.habitat]}</small>
        </button>)}
      </div>
    </section>}
    <button type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)}
      style={{display:'block',margin:'auto',background:'#233838',color:'#e4d2a4',border:'1px solid #73877e',
        borderRadius:6,padding:'7px 18px',cursor:'pointer'}}>Bestiário</button>
  </div>;
}
