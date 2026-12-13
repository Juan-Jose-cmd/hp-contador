export interface HpConfig {
  name: string;
  level: number;
  hitDie: 6 | 8 | 10 | 12;
  conMod: number;
  extraPerLevel: number; // Dureza Enana, Dote Duro, etc.
  manualMaxOverride: number | null;
}

export type DamageReduction = 'normal' | 'resistance' | 'vulnerability' | 'immune';

/** HP máximo según reglas de D&D 5e (usando promedio en niveles 2+). */
export function calcMaxHp(config: HpConfig): number {
  if (config.manualMaxOverride !== null && config.manualMaxOverride > 0) {
    return config.manualMaxOverride;
  }
  const firstLevel = Math.max(1, config.hitDie + config.conMod);
  const perLevel = Math.max(1, Math.floor(config.hitDie / 2) + 1 + config.conMod);
  return firstLevel + (config.level - 1) * perLevel + config.extraPerLevel * config.level;
}

/** Aplica reducción de daño según resistencia/vulnerabilidad/inmunidad. */
export function applyDamageReduction(amount: number, reduction: DamageReduction): number {
  switch (reduction) {
    case 'resistance':
      return Math.floor(amount / 2);
    case 'vulnerability':
      return amount * 2;
    case 'immune':
      return 0;
    default:
      return amount;
  }
}

/**
 * Aplica daño al personaje: primero consume HP temporal, después HP actual.
 * Devuelve los nuevos valores.
 */
export function takeDamage(
  hpCurrent: number,
  hpTemp: number,
  damage: number
): { hpCurrent: number; hpTemp: number } {
  const absorbed = Math.min(hpTemp, damage);
  return {
    hpTemp: hpTemp - absorbed,
    hpCurrent: Math.max(0, hpCurrent - (damage - absorbed)),
  };
}

/** Cura sin pasar del máximo. */
export function heal(hpCurrent: number, hpMax: number, amount: number): number {
  return Math.min(hpMax, hpCurrent + amount);
}

export function createDefaultConfig(): HpConfig {
  return {
    name: '',
    level: 1,
    hitDie: 8,
    conMod: 0,
    extraPerLevel: 0,
    manualMaxOverride: null,
  };
}

export function formatMod(v: number): string {
  return v >= 0 ? `+${v}` : `${v}`;
}

export const HIT_DICE: { die: 6 | 8 | 10 | 12; label: string; example: string }[] = [
  { die: 6, label: 'd6', example: 'Mago, Hechicero' },
  { die: 8, label: 'd8', example: 'Bardo, Clérigo, Druida, Monje, Pícaro, Brujo' },
  { die: 10, label: 'd10', example: 'Guerrero, Paladín, Explorador' },
  { die: 12, label: 'd12', example: 'Bárbaro' },
];