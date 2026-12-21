import { useState } from 'react';
import { getColonyConditions } from '../sect/ColonyClock';
import type { PieceKind } from '../sect/ConstructionPhysics';
import { CROPS, type CropKind, type ProductionState } from '../sect/ColonyProduction';
import type { BuildOrder } from '../sect/ConstructionWork';

const KINDS: { kind: PieceKind; label: string }[] = [
  { kind: 'foundation', label: 'Fundação' }, { kind: 'floor', label: 'Piso' },
  { kind: 'wall', label: 'Parede' }, { kind: 'column', label: 'Coluna' },
  { kind: 'door', label: 'Porta' }, { kind: 'stairs', label: 'Escada' },
  { kind: 'roof', label: 'Telhado' }
];
const WEATHER_LABELS = { Spring: 'Primavera', Summer: 'Verão', Autumn: 'Outono', Winter: 'Inverno',
  Clear: 'Céu limpo', Rain: 'Chuva', Snow: 'Neve', 'Cold snap': 'Frio intenso' };

export function ConstructionHUD({ tactical, selected, level, rotation, count, elapsed, speed,
  onSelect, onLevel, onRotate, onRemove, onSpeed, onSave, onLoad, saveMessage, selectedName,
  production, selectedCrop, onCrop, pending, moveLevel, onMoveLevel, onCenter }: {
  tactical: boolean; selected: PieceKind | null; level: number; rotation: number; count: number;
  elapsed: number; speed: number; onSelect: (kind: PieceKind | null) => void;
  onLevel: (level: number) => void; onRotate: () => void; onRemove: () => void;
  onSpeed: (speed: number) => void; onSave: () => void; onLoad: () => void; saveMessage: string;
  selectedName?: string; production?: ProductionState; selectedCrop: CropKind | null;
  onCrop: (crop: CropKind | null) => void; pending: BuildOrder[];
  moveLevel: number; onMoveLevel: (level: number) => void;
  onCenter: () => void;
}) {
  const c = getColonyConditions(elapsed);
  const [tab, setTab] = useState<'time' | 'build' | 'farm'>('time');
  const active = tactical ? tab : 'time';
  return <section className="construction-panel" aria-label="Ferramentas da seita">
    <div className="tool-heading"><span>SEITA</span><strong>Administração</strong></div>
    <div className="tool-tabs" role="tablist" aria-label="Ferramentas">
      {([['time', 'Tempo'], ...(tactical ? [['build', 'Construção'], ['farm', 'Cultivo']] : [])] as const).map(([id, label]) =>
        <button key={id} type="button" role="tab" aria-selected={active === id}
          onClick={() => {
            setTab(id as 'time' | 'build' | 'farm');
            if (id !== 'build') onSelect(null);
            if (id !== 'farm') onCrop(null);
          }}>{label}</button>)}
    </div>
    {active === 'time' && <div className="tool-content">
      <div className="tool-stat"><strong>Dia {c.day}</strong><span>{String(Math.floor(c.hour)).padStart(2,'0')}:00 · {c.temperature}°C</span></div>
      <p>{WEATHER_LABELS[c.season]} · {WEATHER_LABELS[c.weather]}</p>
      <div className="tool-grid four">
        {[0,1,2,4].map(s => <button key={s} type="button" aria-pressed={speed === s}
          onClick={() => onSpeed(s)}>{s === 0 ? 'Pausa' : s+'×'}</button>)}
      </div>
      <div className="tool-grid">
        <button type="button" onClick={onSave}>Salvar</button>
        <button type="button" onClick={onLoad}>Carregar</button>
      </div>
      {tactical && <button type="button" onClick={onCenter}>Centralizar seita</button>}
      {saveMessage && <p role="status">{saveMessage}</p>}
    </div>}
    {active === 'build' && <div className="tool-content">
      <div className="tool-stat"><strong>Construção modular</strong><span>{count} peças</span></div>
      {selectedName && <label>Destino de {selectedName}
        <select value={moveLevel} onChange={e => onMoveLevel(Number(e.target.value))}>
          <option value={0}>Terreno</option>
          {Array.from({ length: 9 }, (_, i) => <option key={i+1} value={i+1}>Nível {i+1}</option>)}
        </select>
      </label>}
      <div className="tool-grid three">
        {KINDS.map(({kind,label}) => <button key={kind} type="button" aria-pressed={selected === kind}
          onClick={() => onSelect(selected === kind ? null : kind)}>{label}</button>)}
      </div>
      <div className="tool-grid">
        <button type="button" onClick={() => onLevel(Math.max(0,level-1))}>−</button>
        <span>Nível {level}</span>
        <button type="button" onClick={() => onLevel(Math.min(9,level+1))}>+</button>
      </div>
      <button type="button" onClick={onRotate}>Girar · {rotation*90}°</button>
      <p>Ordens pendentes · {pending.length}</p>
      {pending[0] && <p>{pending[0].piece.kind} · {Math.floor(pending[0].progress*100)}%</p>}
      <button type="button" disabled={!count && !pending.length} onClick={onRemove}>
        {pending.length ? 'Cancelar última ordem' : 'Remover última peça'}</button>
      <p className="tool-note">{selected ? 'Clique para colocar · R gira · Esc cancela' : 'Atribua Construir a um discípulo.'}</p>
    </div>}
    {active === 'farm' && <div className="tool-content">
      <strong>Cultivo</strong>
      {production && <>
        <p>Pesquisa · {Math.floor(production.research)}%</p>
        <p>Sementes {production.seeds} · Fibra {Math.floor(production.fiber)}</p>
        <select aria-label="Plantio" value={selectedCrop ?? ''} onChange={e => onCrop((e.target.value || null) as CropKind | null)}>
          <option value="">Selecionar cultivo</option>
          {(['wheat','cotton','herbs'] as const).map(crop => <option key={crop} value={crop}
            disabled={!production.unlocked.includes(crop) || production.seeds < CROPS[crop].seedCost}>
            {{wheat:'Trigo',cotton:'Algodão',herbs:'Ervas'}[crop]}
          </option>)}
        </select>
      </>}
      <p className="tool-note">Atribua pesquisa e cultivo aos discípulos.</p>
    </div>}
  </section>;
}
