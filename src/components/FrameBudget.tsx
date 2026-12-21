import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

const FRAME_LIMITS = [12,17,22,28,35,50,100];
export function FrameBudget({ quality, onQualityChange }: {
  quality: 'low' | 'high'; onQualityChange: (quality: 'low' | 'high') => void;
}) {
  const { setDpr, gl } = useThree();
  const sample = useRef({ seconds: 0, frames: 0, slow: 0, fast: 0, cooldown: 0,
    verySlow: 0, scale: 1, bins: new Uint32Array(8) });
  const panel = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const node = document.createElement('div');
    node.className = 'frame-meter';
    node.hidden = true;
    gl.domElement.parentElement?.appendChild(node);
    panel.current = node;
    const toggle = (e: KeyboardEvent) => {
      if (e.code === 'F3' && !e.repeat) { e.preventDefault(); node.hidden = !node.hidden; }
    };
    window.addEventListener('keydown', toggle);
    return () => { window.removeEventListener('keydown', toggle); node.remove(); panel.current = null; };
  }, [gl]);
  useEffect(() => { setDpr(quality === 'high' ? Math.min(window.devicePixelRatio, 1.25) : 1); }, [quality, setDpr]);
  useFrame((_, delta) => {
    // Fast Refresh can retain the ref from an earlier version of this component.
    if (!sample.current.bins) {
      sample.current = { seconds: 0, frames: 0, slow: 0, fast: 0, cooldown: 0,
        verySlow: 0, scale: 1, bins: new Uint32Array(8) };
    }
    const s = sample.current;
    if (!Number.isFinite(delta) || delta <= 0) return;
    s.seconds += delta; s.frames++; s.cooldown = Math.max(0, s.cooldown-delta);
    let bin = 0;
    while (bin < FRAME_LIMITS.length && delta*1000 > FRAME_LIMITS[bin]) bin++;
    s.bins[bin]++;
    if (s.seconds < 2) return;
    const fps = s.frames / s.seconds;
    let cumulative = 0, p95 = 100;
    const limits = [12,17,22,28,35,50,100,150];
    for (let i=0; i<s.bins.length; i++) {
      cumulative += s.bins[i];
      if (cumulative >= s.frames*.95) { p95 = limits[i]; break; }
    }
    if (panel.current && !panel.current.hidden)
      panel.current.textContent = Math.round(fps) + ' FPS · p95 ≤ ' + p95 + ' ms · ' + quality + ' · F3 fechar';
    s.slow = fps < 54 || p95 > 35 ? s.slow+s.seconds : 0;
    s.fast = fps > 58 && p95 <= 22 ? s.fast+s.seconds : 0;
    s.verySlow = fps < 35 ? s.verySlow+s.seconds : 0;
    if (quality === 'low' && s.verySlow >= 6 && s.scale !== .8) {
      setDpr(.8); s.scale = .8;
    } else if (quality === 'low' && fps > 48 && s.scale !== 1) {
      setDpr(1); s.scale = 1;
    }
    if (!s.cooldown && quality === 'high' && s.slow >= 4) {
      onQualityChange('low'); s.cooldown = 15; s.slow = 0;
    } else if (!s.cooldown && quality === 'low' && s.fast >= 12) {
      onQualityChange('high'); s.cooldown = 15; s.fast = 0;
    }
    s.seconds = 0; s.frames = 0; s.bins.fill(0);
  });
  return null;
}
