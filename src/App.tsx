import { useCallback, useEffect, useRef, useState } from 'react';
import { GameCanvas } from './components/GameCanvas';
import type { EntityAgent } from './components/ProceduralCrowd';
import {
  LitRPGSystemOverlay,
  type PlayerProgressState
} from './components/LitRPGSystemOverlay';

function getRealmForLevel(level: number): string {
  if (level >= 10) return 'Nascent Soul';
  if (level >= 7) return 'Golden Core';
  if (level >= 4) return 'Foundation Establishment';
  return 'Qi Condensation';
}

export function App() {
  const [state, setState] = useState<PlayerProgressState>({
    level: 1,
    xp: 0,
    xpToNext: 100,
    realm: 'Qi Condensation',
    hp: 120,
    maxHp: 120,
    qi: 100,
    maxQi: 100,
    stats: { str: 12, agi: 14, qi: 16, per: 11 },
    cameraMode: '3rd',
    isSystemOpen: false,
    logs: ['Entered Jade Spirit Island. Press [Tab] or [K] for System.']
  });

  const [isPointerLocked, setIsPointerLocked] = useState(false);
  const [isTactical, setIsTactical] = useState(true);
  const [selectedAgent, setSelectedAgent] = useState<EntityAgent | null>(null);

  // Sync ref for instant Qi checks in R3F attack callback
  const qiRef = useRef(100);
  const maxQiRef = useRef(100);

  const handleToggleSystem = useCallback(() => {
    setState((prev) => ({ ...prev, isSystemOpen: !prev.isSystemOpen }));
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Tab' || e.code === 'KeyK') {
        e.preventDefault();
        handleToggleSystem();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleToggleSystem]);

  const handleLogEvent = useCallback((msg: string) => {
    setState((prev) => ({
      ...prev,
      logs: [...prev.logs.slice(-11), msg]
    }));
  }, []);

  const handleCameraModeChange = useCallback((mode: '1st' | '3rd') => {
    setState((prev) => ({
      ...prev,
      cameraMode: mode,
      logs: [...prev.logs.slice(-11), `Camera switched to ${mode}-Person view.`]
    }));
  }, []);

  const handleUseQi = useCallback((amount: number): boolean => {
    if (qiRef.current < amount) {
      return false;
    }
    qiRef.current = Math.max(0, qiRef.current - amount);
    const nextQi = qiRef.current;
    setState((prev) => ({ ...prev, qi: nextQi }));
    return true;
  }, []);

  const handleRegenQi = useCallback((amount: number) => {
    if (qiRef.current >= maxQiRef.current) return;
    const prevRounded = Math.floor(qiRef.current);
    qiRef.current = Math.min(maxQiRef.current, qiRef.current + amount);
    const nextRounded = Math.floor(qiRef.current);
    if (nextRounded !== prevRounded || qiRef.current === maxQiRef.current) {
      const nextQi = qiRef.current;
      setState((prev) => ({ ...prev, qi: nextQi }));
    }
  }, []);

  const handleAddXp = useCallback((amount: number) => {
    setState((prev) => {
      let { level, xp, xpToNext, maxHp, hp, maxQi, stats, logs } = prev;
      xp += amount;
      let leveledUp = false;

      while (xp >= xpToNext) {
        xp -= xpToNext;
        level += 1;
        xpToNext = Math.floor(xpToNext * 1.45);
        maxHp += 20;
        hp = maxHp;
        maxQi += 15;
        maxQiRef.current = maxQi;
        qiRef.current = maxQi;
        stats = {
          str: stats.str + 2,
          agi: stats.agi + 2,
          qi: stats.qi + 3,
          per: stats.per + 1
        };
        leveledUp = true;
      }

      const realm = getRealmForLevel(level);
      const nextLogs = leveledUp
        ? [...logs.slice(-10), `[LEVEL UP] Reached Lv.${level} (${realm})!`]
        : logs;

      return {
        ...prev,
        level,
        xp,
        xpToNext,
        realm,
        hp,
        maxHp,
        qi: leveledUp ? maxQi : prev.qi,
        maxQi,
        stats,
        logs: nextLogs
      };
    });
  }, []);

  return (
    <>
      <GameCanvas
        isSystemOpen={state.isSystemOpen}
        selectedAgent={selectedAgent}
        onCameraModeChange={handleCameraModeChange}
        onPointerLockChange={setIsPointerLocked}
        onUseQi={handleUseQi}
        onAddXp={handleAddXp}
        onRegenQi={handleRegenQi}
        onLogEvent={handleLogEvent}
        onSelectAgent={setSelectedAgent}
        onControlModeChange={setIsTactical}
      />

      {!isTactical && <div id="pointer-hint" className={isPointerLocked ? 'hidden' : ''}>
        Click to Lock Mouse • [V] 1st/3rd Person • [Tab/K] System
      </div>}

      {(!isTactical || state.isSystemOpen || selectedAgent) && <LitRPGSystemOverlay
        state={state}
        onToggleSystem={handleToggleSystem}
        selectedAgent={selectedAgent}
        onClearSelectedAgent={() => setSelectedAgent(null)}
      />}
    </>
  );
}
