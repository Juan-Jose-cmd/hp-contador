import { HpConfig, createDefaultConfig } from './hp';

export interface HpState {
  config: HpConfig;
  hpCurrent: number;
  hpTemp: number;
  deathSavesSuccess: number;
  deathSavesFail: number;
}

const STORAGE_KEY = 'dnd-hp-v1';

export function createDefaultState(): HpState {
  const config = createDefaultConfig();
  return {
    config,
    hpCurrent: 0,
    hpTemp: 0,
    deathSavesSuccess: 0,
    deathSavesFail: 0,
  };
}

export function loadState(): HpState {
  if (typeof window === 'undefined') return createDefaultState();
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return createDefaultState();
  try {
    const parsed = JSON.parse(raw);
    const def = createDefaultState();
    return {
      ...def,
      ...parsed,
      config: { ...def.config, ...parsed.config },
    };
  } catch {
    return createDefaultState();
  }
}

export function saveState(state: HpState) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}