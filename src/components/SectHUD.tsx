import React, { useEffect, useState } from 'react';
import { DisciplePortrait } from './DisciplePortrait';
import { ResourceIcon } from './ResourceIcon';
import {
  BUILDING_COSTS,
  type BuildingType,
  type DiscipleJob,
  type SectState,
} from '../sect/SectSimulation';

export interface SectHUDProps {
  sect: SectState;
  cameraControlMode: 'master' | 'tactical';
  selectedBuildType: BuildingType | null;
  onToggleControlMode: () => void;
  onSelectBuildType: (type: BuildingType | null) => void;
  onRecruitDisciple: () => void;
  onOpenDantian: (id: string) => void;
  onAssignJob: (id: string, job: DiscipleJob) => void;
  onSchedule?: (id: string, schedule: 'auto' | 'work' | 'rest' | 'cultivate') => void;
  showLegacyBuildBar?: boolean;
  onSelectDisciple?: (id: string) => void;
  selectedDiscipleId?: string | null;
}

const SECT_HUD_STYLE_ID = 'sect-hud-styles';

const SECT_HUD_CSS = `
  .sect-hud-root {
    position: fixed;
    inset: 0;
    pointer-events: none;
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    color: #e2f8ff;
    z-index: 25;
    user-select: none;
  }
  .sect-topbar {
    position: absolute;
    top: 14px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 14px;
    background: linear-gradient(135deg, rgba(8, 19, 34, 0.84), rgba(13, 35, 58, 0.76));
    border: 1px solid rgba(56, 189, 248, 0.45);
    border-radius: 10px;
    backdrop-filter: blur(10px);
    box-shadow: 0 0 20px rgba(14, 165, 233, 0.2);
    pointer-events: auto;
    white-space: nowrap;
  }
  .sect-name-badge {
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: #fde68a;
    padding-right: 10px;
    border-right: 1px solid rgba(56, 189, 248, 0.3);
  }
  .sect-res-list {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 12px;
  }
  .sect-res-item {
    display: flex;
    align-items: center;
    gap: 4px;
    color: #bae6fd;
    font-variant-numeric: tabular-nums;
  }
  .sect-res-item strong {
    color: #f8fafc;
    font-weight: 700;
  }
  .sect-mode-btn {
    padding: 5px 11px;
    border-radius: 6px;
    border: 1px solid rgba(251, 191, 36, 0.65);
    background: linear-gradient(90deg, rgba(217, 119, 6, 0.28), rgba(14, 165, 233, 0.28));
    color: #fde68a;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.06em;
    cursor: pointer;
    transition: transform 0.12s ease, box-shadow 0.12s ease;
  }
  .sect-mode-btn.tactical {
    border-color: #34d399;
    background: linear-gradient(90deg, rgba(5, 150, 105, 0.45), rgba(14, 165, 233, 0.35));
    color: #d1fae5;
    box-shadow: 0 0 12px rgba(52, 211, 153, 0.4);
  }
  .sect-onboarding {
    position: absolute;
    top: 150px;
    left: 18px;
    width: 280px;
    padding: 10px 12px;
    background: linear-gradient(135deg, rgba(8, 19, 34, 0.8), rgba(13, 35, 58, 0.7));
    border: 1px solid rgba(251, 191, 36, 0.42);
    border-radius: 8px;
    backdrop-filter: blur(8px);
    pointer-events: auto;
  }
  .sect-card-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: #fde68a;
  }
  .sect-mini-btn {
    background: rgba(56, 189, 248, 0.15);
    border: 1px solid rgba(56, 189, 248, 0.4);
    color: #bae6fd;
    border-radius: 4px;
    padding: 2px 7px;
    font-size: 10px;
    font-weight: 700;
    cursor: pointer;
  }
  .sect-checklist {
    margin-top: 8px;
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 11px;
  }
  .sect-check-item {
    display: flex;
    align-items: center;
    gap: 6px;
    color: #cbd5e1;
  }
  .sect-check-item.done {
    color: #6ee7b7;
    text-decoration: line-through;
    opacity: 0.8;
  }
  .sect-build-bar {
    position: absolute;
    bottom: 52px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    gap: 8px;
    padding: 8px 10px;
    background: linear-gradient(135deg, rgba(8, 19, 34, 0.88), rgba(13, 35, 58, 0.82));
    border: 1px solid rgba(56, 189, 248, 0.5);
    border-radius: 10px;
    backdrop-filter: blur(10px);
    pointer-events: auto;
  }
  .sect-build-btn {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    padding: 6px 10px;
    min-width: 132px;
    border-radius: 6px;
    border: 1px solid rgba(56, 189, 248, 0.35);
    background: rgba(15, 23, 42, 0.72);
    color: #e0f2fe;
    cursor: pointer;
    text-align: left;
  }
  .sect-build-btn.active {
    border-color: #34d399;
    background: rgba(6, 78, 59, 0.55);
    box-shadow: 0 0 12px rgba(52, 211, 153, 0.35);
  }
  .sect-build-btn.disabled {
    opacity: 0.45;
  }
  .sect-build-title {
    font-size: 11px;
    font-weight: 700;
    color: #fde68a;
  }
  .sect-build-cost {
    font-size: 10px;
    color: #94a3b8;
  }
  .sect-right-panel {
    position: absolute;
    top: 72px;
    right: 18px;
    width: 300px;
    padding: 10px 12px;
    background: linear-gradient(135deg, rgba(8, 19, 34, 0.84), rgba(13, 35, 58, 0.76));
    border: 1px solid rgba(56, 189, 248, 0.42);
    border-radius: 8px;
    backdrop-filter: blur(10px);
    pointer-events: auto;
  }
  .sect-disciple-list {
    margin-top: 8px;
    max-height: 270px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .sect-disciple-card {
    padding: 8px;
    background: rgba(15, 23, 42, 0.65);
    border: 1px solid rgba(56, 189, 248, 0.25);
    border-radius: 6px;
    font-size: 11px;
  }
  .sect-disciple-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 4px;
  }
  .sect-disciple-name {
    font-weight: 700;
    color: #f8fafc;
  }
  .sect-disciple-realm {
    font-size: 10px;
    color: #7dd3fc;
  }
  .sect-dantian-btn {
    padding: 2px 7px;
    border-radius: 4px;
    border: 1px solid #fbbf24;
    background: rgba(245, 158, 11, 0.25);
    color: #fde68a;
    font-size: 10px;
    font-weight: 700;
    cursor: pointer;
  }
  .sect-disciple-meta {
    display: flex;
    justify-content: space-between;
    font-size: 10px;
    color: #94a3b8;
    margin-bottom: 5px;
  }
  .sect-job-row {
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
  }
  .sect-job-btn {
    padding: 2px 6px;
    border-radius: 4px;
    border: 1px solid rgba(148, 163, 184, 0.3);
    background: rgba(15, 23, 42, 0.8);
    color: #cbd5e1;
    font-size: 10px;
    cursor: pointer;
    text-transform: capitalize;
  }
  .sect-job-btn.active {
    border-color: #22d3ee;
    background: rgba(14, 165, 233, 0.25);
    color: #e0f2fe;
    font-weight: 700;
  }
  .sect-jianghu-box {
    margin-top: 8px;
    padding-top: 6px;
    border-top: 1px solid rgba(56, 189, 248, 0.25);
    font-size: 10px;
    color: #a5f3fc;
    max-height: 68px;
    overflow-y: auto;
  }
  .sect-jianghu-line {
    margin-bottom: 2px;
  }
`;

const JOBS: DiscipleJob[] = ['gather', 'build', 'cultivate', 'patrol', 'research', 'farm'];
const JOB_LABELS: Partial<Record<DiscipleJob, string>> = {
  gather: 'Coletar', build: 'Construir', cultivate: 'Cultivar', patrol: 'Patrulhar',
  research: 'Pesquisar', farm: 'Plantar'
};
const BUILD_TYPES: BuildingType[] = ['altar', 'dormitory', 'alchemy', 'watchtower'];

export const SectHUD: React.FC<SectHUDProps> = ({
  sect,
  cameraControlMode,
  selectedBuildType,
  onToggleControlMode,
  onSelectBuildType,
  onRecruitDisciple,
  onOpenDantian,
  onAssignJob,
  onSchedule,
  showLegacyBuildBar = true,
  onSelectDisciple,
  selectedDiscipleId,
}) => {
  const [onboardingCollapsed, setOnboardingCollapsed] = useState(false);
  const [disciplesCollapsed, setDisciplesCollapsed] = useState(false);

  useEffect(() => {
    if (document.getElementById(SECT_HUD_STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = SECT_HUD_STYLE_ID;
    style.textContent = SECT_HUD_CSS;
    document.head.appendChild(style);
  }, []);

  const step1Done = Boolean(sect.hasBuiltModule) || sect.buildings.length > 1;
  const step2Done = sect.onboardingStep >= 2;
  const step3Done = sect.disciples.length > 3;
  const allStepsDone = step1Done && step2Done && step3Done;

  return (
    <div className="sect-hud-root">
      {/* 1. Top Resource Bar */}
      <div className="sect-topbar">
        <span className="sect-name-badge">{sect.sectName.toUpperCase()}</span>
        <div className="sect-res-list">
          <span className="sect-res-item">
            <ResourceIcon name="qi"/> <strong>{Math.floor(sect.resources.spiritStones)}</strong>
          </span>
          <span className="sect-res-item">
            <ResourceIcon name="wood"/> <strong>{Math.floor(sect.resources.wood)}</strong>
          </span>
          <span className="sect-res-item">
            <ResourceIcon name="stone"/> <strong>{Math.floor(sect.resources.stone)}</strong>
          </span>
          <span className="sect-res-item">
            <ResourceIcon name="herb"/> <strong>{Math.floor(sect.resources.herbs)}</strong>
          </span>
          <span className="sect-res-item">
            <ResourceIcon name="food"/> <strong>{Math.floor(sect.resources.food)}</strong>
          </span>
          <span className="sect-res-item">
            <ResourceIcon name="people"/> <strong>{sect.disciples.length}</strong>
          </span>
        </div>
        <button
          type="button"
          className={`sect-mode-btn ${cameraControlMode === 'tactical' ? 'tactical' : ''}`}
          onClick={onToggleControlMode}
        >
          [B] {cameraControlMode === 'tactical' ? 'Modo tático' : 'Modo mestre'}
        </button>
      </div>

      {/* 2. Guided Onboarding Card */}
      <div className="sect-onboarding">
        <div className="sect-card-head">
          <span>{allStepsDone ? '✓ SEITA FUNDADA' : 'GUIA DA SEITA'}</span>
          <button
            type="button"
            className="sect-mini-btn"
            onClick={() => setOnboardingCollapsed((v) => !v)}
          >
            {onboardingCollapsed ? 'Abrir' : 'Ocultar'}
          </button>
        </div>
        {!onboardingCollapsed && (
          <div className="sect-checklist">
            <div className={`sect-check-item ${step1Done ? 'done' : ''}`}>
              <span>{step1Done ? '☑' : '☐'}</span>
              <span>1. Construir uma peça</span>
            </div>
            <div className={`sect-check-item ${step2Done ? 'done' : ''}`}>
              <span>{step2Done ? '☑' : '☐'}</span>
              <span>2. Despertar o Dantian</span>
            </div>
            <div className={`sect-check-item ${step3Done ? 'done' : ''}`}>
              <span>{step3Done ? '☑' : '☐'}</span>
              <span>3. Recrutar um discípulo</span>
            </div>
          </div>
        )}
      </div>

      {/* 3. Bottom-Center Build Bar (Tactical Mode) */}
      {cameraControlMode === 'tactical' && showLegacyBuildBar && (
        <div className="sect-build-bar">
          {BUILD_TYPES.map((type) => {
            const cost = BUILDING_COSTS[type];
            const canAfford =
              sect.resources.wood >= cost.wood &&
              sect.resources.stone >= cost.stone &&
              sect.resources.spiritStones >= cost.spiritStones;
            const active = selectedBuildType === type;

            return (
              <button
                key={type}
                type="button"
                title={cost.desc}
                className={`sect-build-btn ${active ? 'active' : ''} ${!canAfford ? 'disabled' : ''}`}
                onClick={() => onSelectBuildType(active ? null : type)}
              >
                <span className="sect-build-title">{cost.label}</span>
                <span className="sect-build-cost">
                  🪵{cost.wood} 🪨{cost.stone} 💎{cost.spiritStones}
                </span>
              </button>
            );
          })}
          {selectedBuildType && (
            <button
              type="button"
              className="sect-mini-btn"
              onClick={() => onSelectBuildType(null)}
            >
              Cancel
            </button>
          )}
        </div>
      )}

      {/* 4. Right Collapsible Disciple & Jianghu Panel */}
      <div className="sect-right-panel">
        <div className="sect-card-head">
          <span>DISCÍPULOS · {sect.disciples.length}</span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="sect-mini-btn"
              onClick={onRecruitDisciple}
              title="Recruit new disciple (costs 25 Spirit Stones)"
            >
              + Recrutar
            </button>
            <button
              type="button"
              className="sect-mini-btn"
              onClick={() => setDisciplesCollapsed((v) => !v)}
            >
              {disciplesCollapsed ? 'Abrir' : 'Minimizar'}
            </button>
          </div>
        </div>

        {!disciplesCollapsed && (
          <>
            <div className="sect-disciple-list">
              {sect.disciples.map((d) => (
                <div key={d.id} className="sect-disciple-card">
                  <div className="sect-disciple-top">
                    <DisciplePortrait id={d.id} />
                    <div>
                      <button type="button" className="sect-mini-btn" onClick={() => onSelectDisciple?.(d.id)}
                        style={{ background: selectedDiscipleId === d.id ? '#45685e' : undefined }}>{d.name}</button>
                      <div className="sect-disciple-realm">{d.realm}</div>
                    </div>
                    {!d.dantianOpened ? (
                      <button
                        type="button"
                        className="sect-dantian-btn"
                        onClick={() => onOpenDantian(d.id)}
                      >
                        Open Dantian
                      </button>
                    ) : (
                      <span style={{ color: '#34d399', fontSize: 10, fontWeight: 700 }}>
                        Qi {Math.round(d.qi)}/{d.maxQi}
                      </span>
                    )}
                  </div>
                  <div className="sect-disciple-meta">
                    <span>Hunger: {Math.round(d.hunger)}%</span>
                    <span>Morale: {Math.round(d.morale)}%</span>
                  </div>
                  <div className="sect-job-row">
                    {JOBS.map((job) => (
                      <button
                        key={job}
                        type="button"
                        className={`sect-job-btn ${d.job === job ? 'active' : ''}`}
                        onClick={() => onAssignJob(d.id, job)}
                      >
                        {JOB_LABELS[job] ?? job}
                      </button>
                    ))}
                  </div>
                  {onSchedule && <label style={{ display: 'block', marginTop: 5, fontSize: 10 }}>
                    Horário{' '}
                    <select value={d.schedule ?? 'work'} onChange={e => onSchedule(d.id, e.target.value as 'auto' | 'work' | 'rest' | 'cultivate')}>
                      <option value="work">Trabalho</option><option value="auto">Dia / descanso</option>
                      <option value="rest">Descanso</option><option value="cultivate">Cultivo</option>
                    </select>
                  </label>}
                </div>
              ))}
            </div>

            {sect.jianghuLog.length > 0 && (
              <div className="sect-jianghu-box">
                {sect.jianghuLog.slice(0, 4).map((line, i) => (
                  <div key={i} className="sect-jianghu-line">
                    • {line}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
