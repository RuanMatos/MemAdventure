export interface MotionState {
  phase: number;
  travel: number;
  work: number;
}

// Continuous phase keeps footsteps stable when movement starts or stops.
export function advanceMotion(state: MotionState, dt: number, travel: number, work: number): MotionState {
  const step = Math.max(0, Math.min(dt, .05));
  const damp = 1 - Math.exp(-step * 10);
  const speed = state.travel + (Math.max(0, Math.min(1, travel)) - state.travel) * damp;
  const effort = state.work + (Math.max(0, Math.min(1, work)) - state.work) * damp;
  return { phase: (state.phase + step * (1.6 + speed * 5.8)) % (Math.PI * 2), travel: speed, work: effort };
}
