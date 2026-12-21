import React, { useEffect } from 'react';
import type { EntityAgent } from './ProceduralCrowd';

export interface PlayerProgressState {
  level: number;
  xp: number;
  xpToNext: number;
  realm: string;
  hp: number;
  maxHp: number;
  qi: number;
  maxQi: number;
  stats: { str: number; agi: number; qi: number; per: number };
  cameraMode: '1st' | '3rd';
  isSystemOpen: boolean;
  logs: string[];
}

const STYLE_ID = 'litrpg-overlay-styles';

const OVERLAY_CSS = `
  .litrpg-root {
    position: fixed;
    inset: 0;
    pointer-events: none;
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    color: #e2f8ff;
    z-index: 30;
    user-select: none;
  }
  .litrpg-crosshair {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 6px;
    height: 6px;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    background: rgba(56, 189, 248, 0.85);
    box-shadow: 0 0 8px rgba(56, 189, 248, 0.9);
  }
  .litrpg-hud {
    position: absolute;
    top: 18px;
    left: 18px;
    width: 280px;
    padding: 12px 14px;
    background: linear-gradient(135deg, rgba(8, 19, 34, 0.78), rgba(13, 35, 58, 0.65));
    border: 1px solid rgba(56, 189, 248, 0.42);
    border-radius: 8px;
    backdrop-filter: blur(8px);
    box-shadow: 0 0 18px rgba(14, 165, 233, 0.18);
  }
  .litrpg-hud-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    margin-bottom: 8px;
    color: #7dd3fc;
  }
  .litrpg-hud-cam {
    padding: 2px 6px;
    border-radius: 4px;
    background: rgba(56, 189, 248, 0.16);
    border: 1px solid rgba(56, 189, 248, 0.35);
    color: #fde68a;
    font-size: 10px;
  }
  .litrpg-bar-row {
    display: grid;
    grid-template-columns: 24px 1fr 62px;
    align-items: center;
    gap: 8px;
    margin-top: 6px;
    font-size: 11px;
  }
  .litrpg-bar-label {
    font-weight: 700;
    color: #bae6fd;
  }
  .litrpg-bar-val {
    text-align: right;
    font-variant-numeric: tabular-nums;
    font-size: 11px;
    color: #e0f2fe;
  }
  .litrpg-bar-track {
    height: 8px;
    background: rgba(15, 23, 42, 0.85);
    border-radius: 999px;
    overflow: hidden;
    border: 1px solid rgba(148, 163, 184, 0.25);
  }
  .litrpg-bar-fill {
    height: 100%;
    transition: width 0.18s ease-out;
  }
  .litrpg-bar-fill.hp {
    background: linear-gradient(90deg, #e11d48, #fb7185);
    box-shadow: 0 0 8px rgba(244, 63, 94, 0.6);
  }
  .litrpg-bar-fill.qi {
    background: linear-gradient(90deg, #0284c7, #22d3ee);
    box-shadow: 0 0 8px rgba(34, 211, 238, 0.6);
  }
  .litrpg-bar-fill.xp {
    background: linear-gradient(90deg, #d97706, #fbbf24);
    box-shadow: 0 0 8px rgba(251, 191, 36, 0.55);
  }
  .litrpg-controls-hint {
    position: absolute;
    bottom: 16px;
    left: 50%;
    transform: translateX(-50%);
    padding: 7px 16px;
    border-radius: 999px;
    background: rgba(8, 19, 34, 0.72);
    border: 1px solid rgba(56, 189, 248, 0.35);
    backdrop-filter: blur(6px);
    font-size: 12px;
    letter-spacing: 0.04em;
    color: #bae6fd;
    white-space: nowrap;
  }
  .litrpg-system-panel {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: min(760px, 92vw);
    padding: 20px 22px;
    background: linear-gradient(145deg, rgba(6, 17, 32, 0.9), rgba(12, 34, 58, 0.85));
    border: 1px solid rgba(56, 189, 248, 0.65);
    border-radius: 12px;
    box-shadow: 0 0 36px rgba(14, 165, 233, 0.35), inset 0 0 24px rgba(56, 189, 248, 0.12);
    backdrop-filter: blur(14px);
    pointer-events: auto;
  }
  .litrpg-sys-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: 12px;
    margin-bottom: 14px;
    border-bottom: 1px solid rgba(56, 189, 248, 0.35);
  }
  .litrpg-sys-title {
    font-size: 15px;
    font-weight: 800;
    letter-spacing: 0.14em;
    color: #38bdf8;
    text-shadow: 0 0 10px rgba(56, 189, 248, 0.6);
  }
  .litrpg-sys-close {
    background: rgba(56, 189, 248, 0.15);
    border: 1px solid rgba(56, 189, 248, 0.45);
    color: #bae6fd;
    padding: 4px 10px;
    border-radius: 6px;
    cursor: pointer;
    font-size: 11px;
    font-weight: 700;
  }
  .litrpg-sys-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }
  @media (max-width: 680px) {
    .litrpg-sys-grid {
      grid-template-columns: 1fr;
    }
  }
  .litrpg-sys-card {
    background: rgba(15, 23, 42, 0.55);
    border: 1px solid rgba(56, 189, 248, 0.25);
    border-radius: 8px;
    padding: 14px;
  }
  .litrpg-card-title {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.12em;
    color: #7dd3fc;
    margin-bottom: 10px;
  }
  .litrpg-realm-badge {
    display: inline-block;
    padding: 5px 12px;
    margin-bottom: 10px;
    border-radius: 6px;
    background: linear-gradient(90deg, rgba(245, 158, 11, 0.22), rgba(56, 189, 248, 0.22));
    border: 1px solid rgba(251, 191, 36, 0.55);
    color: #fde68a;
    font-weight: 800;
    font-size: 13px;
    letter-spacing: 0.08em;
  }
  .litrpg-kv {
    display: flex;
    justify-content: space-between;
    font-size: 13px;
    padding: 4px 0;
    color: #cbd5e1;
  }
  .litrpg-kv span:last-child {
    color: #f8fafc;
    font-weight: 600;
  }
  .litrpg-xp-wrap {
    margin-top: 6px;
  }
  .litrpg-stats-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 8px;
  }
  .litrpg-stat-box {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 10px;
    background: rgba(8, 19, 34, 0.75);
    border: 1px solid rgba(56, 189, 248, 0.25);
    border-radius: 6px;
  }
  .stat-key {
    font-size: 11px;
    font-weight: 700;
    color: #7dd3fc;
    letter-spacing: 0.08em;
  }
  .stat-val {
    font-size: 15px;
    font-weight: 800;
    color: #fde68a;
  }
  .litrpg-skills-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .litrpg-skill-item {
    display: flex;
    justify-content: space-between;
    font-size: 12px;
    padding: 6px 9px;
    background: rgba(8, 19, 34, 0.65);
    border-left: 2px solid #22d3ee;
    border-radius: 4px;
  }
  .skill-name {
    font-weight: 600;
    color: #e0f2fe;
  }
  .skill-cost {
    color: #94a3b8;
    font-size: 11px;
  }
  .litrpg-log-box {
    height: 140px;
    overflow-y: auto;
    padding: 8px;
    background: rgba(2, 6, 23, 0.65);
    border: 1px solid rgba(56, 189, 248, 0.2);
    border-radius: 6px;
    font-family: Consolas, monospace;
    font-size: 11px;
    line-height: 1.45;
    color: #a5f3fc;
  }
  .litrpg-log-line {
    margin-bottom: 3px;
  }
  .litrpg-inspect-card {
    position: absolute;
    top: 18px;
    right: 18px;
    width: 270px;
    padding: 12px 14px;
    background: linear-gradient(135deg, rgba(8, 19, 34, 0.85), rgba(15, 36, 62, 0.78));
    border: 1px solid rgba(56, 189, 248, 0.55);
    border-radius: 8px;
    backdrop-filter: blur(10px);
    box-shadow: 0 0 20px rgba(14, 165, 233, 0.25);
    pointer-events: auto;
  }
  .litrpg-inspect-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: 6px;
    margin-bottom: 8px;
    border-bottom: 1px solid rgba(56, 189, 248, 0.3);
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: #38bdf8;
  }
  .litrpg-inspect-close {
    background: rgba(56, 189, 248, 0.15);
    border: 1px solid rgba(56, 189, 248, 0.4);
    color: #e0f2fe;
    width: 20px;
    height: 20px;
    line-height: 16px;
    text-align: center;
    border-radius: 4px;
    cursor: pointer;
    font-size: 13px;
    padding: 0;
  }
  .litrpg-inspect-species {
    font-size: 14px;
    font-weight: 800;
    color: #fde68a;
    margin-bottom: 6px;
  }
  .litrpg-bar-fill.energy {
    background: linear-gradient(90deg, #059669, #34d399);
    box-shadow: 0 0 8px rgba(52, 211, 153, 0.6);
  }
`;

const SKILLS = [
  { name: 'Azure Qi Slash', cost: '15 Qi • LMB / E' },
  { name: 'Cloud-Stepping Gait', cost: 'Sprint • Shift' },
  { name: 'Meridian Circulation', cost: 'Passive • +Qi Regen' },
  { name: 'Spirit Sense', cost: 'Passive • +PER' },
];

function clampPct(value: number, max: number): number {
  if (max <= 0) return 0;
  return Math.max(0, Math.min(100, (value / max) * 100));
}

export const LitRPGSystemOverlay: React.FC<{
  state: PlayerProgressState;
  onToggleSystem: () => void;
  selectedAgent?: EntityAgent | null;
  onClearSelectedAgent?: () => void;
}> = ({ state, onToggleSystem, selectedAgent, onClearSelectedAgent }) => {
  useEffect(() => {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = OVERLAY_CSS;
    document.head.appendChild(style);
  }, []);

  const hpPct = clampPct(state.hp, state.maxHp);
  const qiPct = clampPct(state.qi, state.maxQi);
  const xpPct = clampPct(state.xp, state.xpToNext);

  const statEntries: Array<[string, number]> = [
    ['STR', state.stats.str],
    ['AGI', state.stats.agi],
    ['QI', state.stats.qi],
    ['PER', state.stats.per],
  ];

  return (
    <div className="litrpg-root">
      <div className="litrpg-crosshair" />

      <div className="litrpg-hud">
        <div className="litrpg-hud-header">
          <span>
            LV.{state.level} • {state.realm.toUpperCase()}
          </span>
          <span className="litrpg-hud-cam">
            {state.cameraMode === '1st' ? '1ST PERSON' : '3RD PERSON'}
          </span>
        </div>

        <div className="litrpg-bar-row">
          <span className="litrpg-bar-label">HP</span>
          <div className="litrpg-bar-track">
            <div className="litrpg-bar-fill hp" style={{ width: `${hpPct}%` }} />
          </div>
          <span className="litrpg-bar-val">
            {Math.round(state.hp)}/{state.maxHp}
          </span>
        </div>

        <div className="litrpg-bar-row">
          <span className="litrpg-bar-label">QI</span>
          <div className="litrpg-bar-track">
            <div className="litrpg-bar-fill qi" style={{ width: `${qiPct}%` }} />
          </div>
          <span className="litrpg-bar-val">
            {Math.round(state.qi)}/{state.maxQi}
          </span>
        </div>

        <div className="litrpg-bar-row">
          <span className="litrpg-bar-label">XP</span>
          <div className="litrpg-bar-track">
            <div className="litrpg-bar-fill xp" style={{ width: `${xpPct}%` }} />
          </div>
          <span className="litrpg-bar-val">
            {Math.round(state.xp)}/{state.xpToNext}
          </span>
        </div>
      </div>

      <div className="litrpg-controls-hint">
        WASD Move • Mouse Look • V: 1st/3rd Person • Click / E: Qi Slash • Tab / K: [SYSTEM]
      </div>

      {selectedAgent && (
        <div className="litrpg-inspect-card">
          <div className="litrpg-inspect-header">
            <span>[SPIRIT SENSE — INSPECT]</span>
            <button
              className="litrpg-inspect-close"
              type="button"
              onClick={onClearSelectedAgent}
              aria-label="Close inspect"
            >
              ×
            </button>
          </div>
          <div className="litrpg-inspect-species">{selectedAgent.dna.speciesName}</div>
          <div className="litrpg-kv">
            <span>Behavior</span>
            <span style={{ textTransform: 'capitalize' }}>{selectedAgent.dna.behavior}</span>
          </div>
          <div className="litrpg-kv">
            <span>Speed</span>
            <span>{selectedAgent.dna.speed} m/s</span>
          </div>
            {selectedAgent.dna.form ? <>
              <div className="litrpg-kv"><span>Forma</span><span>{selectedAgent.dna.form}</span></div>
              <div className="litrpg-kv"><span>Habitat</span><span>{selectedAgent.dna.habitat ?? '—'}</span></div>
            </> : <>
            <div className="litrpg-kv">
              <span>Head / Torso</span>
            <span>
              {selectedAgent.dna.headMesh} / {selectedAgent.dna.torsoMesh}
            </span>
          </div>
          <div className="litrpg-kv">
            <span>Appendage</span>
            <span>{selectedAgent.dna.extraMesh ?? 'none'}</span>
          </div>
            </>}
          <div className="litrpg-bar-row" style={{ marginTop: 8 }}>
            <span className="litrpg-bar-label">EN</span>
            <div className="litrpg-bar-track">
              <div
                className="litrpg-bar-fill energy"
                style={{ width: `${clampPct(selectedAgent.energy, 100)}%` }}
              />
            </div>
            <span className="litrpg-bar-val">{Math.round(selectedAgent.energy)}/100</span>
          </div>
        </div>
      )}

      {state.isSystemOpen && (
        <div className="litrpg-system-panel">
          <div className="litrpg-sys-header">
            <div className="litrpg-sys-title">[ SYSTEM ] — HEAVENLY DAO INTERFACE</div>
            <button
              className="litrpg-sys-close"
              type="button"
              onClick={onToggleSystem}
            >
              ESC / TAB
            </button>
          </div>

          <div className="litrpg-sys-grid">
            <div className="litrpg-sys-card">
              <div className="litrpg-card-title">CULTIVATION STATUS</div>
              <div className="litrpg-realm-badge">{state.realm.toUpperCase()}</div>
              <div className="litrpg-kv">
                <span>Level</span>
                <span>{state.level}</span>
              </div>
              <div className="litrpg-kv">
                <span>Vitality (HP)</span>
                <span>
                  {Math.round(state.hp)} / {state.maxHp}
                </span>
              </div>
              <div className="litrpg-kv">
                <span>Spirit Qi</span>
                <span>
                  {Math.round(state.qi)} / {state.maxQi}
                </span>
              </div>

              <div className="litrpg-xp-wrap">
                <div className="litrpg-kv">
                  <span>Dao Comprehension (XP)</span>
                  <span>
                    {Math.round(state.xp)} / {state.xpToNext}
                  </span>
                </div>
                <div className="litrpg-bar-track">
                  <div className="litrpg-bar-fill xp" style={{ width: `${xpPct}%` }} />
                </div>
              </div>

              <div className="litrpg-card-title" style={{ marginTop: 14 }}>
                ATTRIBUTES
              </div>
              <div className="litrpg-stats-grid">
                {statEntries.map(([key, val]) => (
                  <div key={key} className="litrpg-stat-box">
                    <span className="stat-key">{key}</span>
                    <span className="stat-val">{val}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="litrpg-sys-card">
              <div className="litrpg-card-title">MARTIAL &amp; QI ARTS</div>
              <div className="litrpg-skills-list">
                {SKILLS.map((skill) => (
                  <div key={skill.name} className="litrpg-skill-item">
                    <span className="skill-name">{skill.name}</span>
                    <span className="skill-cost">{skill.cost}</span>
                  </div>
                ))}
              </div>

              <div className="litrpg-card-title" style={{ marginTop: 14 }}>
                SYSTEM &amp; COMBAT LOG
              </div>
              <div className="litrpg-log-box">
                {state.logs.map((line, i) => (
                  <div key={i} className="litrpg-log-line">
                    {line}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
