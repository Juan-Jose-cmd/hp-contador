'use client';

import { useEffect, useState } from 'react';
import {
  HIT_DICE,
  DamageReduction,
  HpConfig,
  applyDamageReduction,
  calcMaxHp,
  createDefaultConfig,
  formatMod,
  heal,
  takeDamage,
} from '@/lib/hp';
import {
  HpState,
  createDefaultState,
  loadState,
  saveState,
} from '@/lib/hp-storage';

type Mode = 'damage' | 'heal';

export default function Home() {
  const [state, setState] = useState<HpState | null>(null);
  const [showSetup, setShowSetup] = useState(false);
  const [mode, setMode] = useState<Mode>('damage');
  const [amount, setAmount] = useState('');
  const [reduction, setReduction] = useState<DamageReduction>('normal');

  // Cargar desde localStorage al iniciar
  useEffect(() => {
    const loaded = loadState();
    // Si es la primera vez (sin nombre ni HP), mostrar setup
    if (!loaded.config.name && loaded.hpCurrent === 0) setShowSetup(true);
    // Ajustar hpCurrent al máximo si nunca se configuró
    if (loaded.hpCurrent === 0 && calcMaxHp(loaded.config) > 0) {
      loaded.hpCurrent = calcMaxHp(loaded.config);
    }
    setState(loaded);
  }, []);

  // Guardar en cada cambio
  useEffect(() => {
    if (state) saveState(state);
  }, [state]);

  if (!state) return <div className="p-8 text-center text-slate-500">Cargando…</div>;

  const { config, hpCurrent, hpTemp, deathSavesSuccess, deathSavesFail } = state;
  const hpMax = calcMaxHp(config);
  const pct = hpMax > 0 ? Math.max(0, Math.min(100, (hpCurrent / hpMax) * 100)) : 0;
  const isDead = deathSavesFail >= 3;
  const isDown = hpCurrent === 0;

  // Color de la barra según estado
  const barColor = isDead
    ? 'bg-slate-800'
    : pct > 60
    ? 'bg-green-500'
    : pct > 30
    ? 'bg-amber-500'
    : pct > 0
    ? 'bg-orange-600'
    : 'bg-red-700';

  const applyAmount = () => {
    const value = parseInt(amount, 10);
    if (isNaN(value) || value <= 0) return;

    if (mode === 'damage') {
      const finalDamage = applyDamageReduction(value, reduction);
      const { hpCurrent: newHp, hpTemp: newTemp } = takeDamage(hpCurrent, hpTemp, finalDamage);
      // Si cae a 0 desde >0, resetear salvaciones de muerte
      const justDowned = hpCurrent > 0 && newHp === 0;
      setState({
        ...state,
        hpCurrent: newHp,
        hpTemp: newTemp,
        deathSavesSuccess: justDowned ? 0 : deathSavesSuccess,
        deathSavesFail: justDowned ? 0 : deathSavesFail,
      });
    } else {
      const newHp = heal(hpCurrent, hpMax, value);
      setState({
        ...state,
        hpCurrent: newHp,
        // Curar desde 0 resetea salvaciones de muerte
        deathSavesSuccess: hpCurrent === 0 && newHp > 0 ? 0 : deathSavesSuccess,
        deathSavesFail: hpCurrent === 0 && newHp > 0 ? 0 : deathSavesFail,
      });
    }
    setAmount('');
  };

  const quickApply = (delta: number) => {
    if (delta < 0) {
      const { hpCurrent: newHp, hpTemp: newTemp } = takeDamage(hpCurrent, hpTemp, -delta);
      const justDowned = hpCurrent > 0 && newHp === 0;
      setState({
        ...state,
        hpCurrent: newHp,
        hpTemp: newTemp,
        deathSavesSuccess: justDowned ? 0 : deathSavesSuccess,
        deathSavesFail: justDowned ? 0 : deathSavesFail,
      });
    } else {
      const newHp = heal(hpCurrent, hpMax, delta);
      setState({
        ...state,
        hpCurrent: newHp,
        deathSavesSuccess: hpCurrent === 0 && newHp > 0 ? 0 : deathSavesSuccess,
        deathSavesFail: hpCurrent === 0 && newHp > 0 ? 0 : deathSavesFail,
      });
    }
  };

  const setTempHp = (value: number) => {
    setState({ ...state, hpTemp: Math.max(0, value) });
  };

  const toggleDeathSave = (kind: 'success' | 'fail', index: number) => {
    if (kind === 'success') {
      const current = deathSavesSuccess;
      setState({ ...state, deathSavesSuccess: current === index + 1 ? index : index + 1 });
    } else {
      const current = deathSavesFail;
      setState({ ...state, deathSavesFail: current === index + 1 ? index : index + 1 });
    }
  };

  const longRest = () => {
    setState({
      ...state,
      hpCurrent: hpMax,
      hpTemp: 0,
      deathSavesSuccess: 0,
      deathSavesFail: 0,
    });
  };

  const updateConfig = (patch: Partial<HpConfig>) => {
    const newConfig = { ...config, ...patch };
    const newMax = calcMaxHp(newConfig);
    // Si el HP actual supera el nuevo máximo, ajustarlo
    const newCurrent = Math.min(hpCurrent, newMax);
    setState({ ...state, config: newConfig, hpCurrent: newCurrent });
  };

  const resetCharacter = () => {
    if (confirm('¿Reiniciar el personaje? Se perderán los datos actuales.')) {
      const fresh = createDefaultState();
      setState(fresh);
      setShowSetup(true);
    }
  };

  return (
    <main className="mx-auto max-w-2xl px-3 pb-16 pt-4">
      {/* Header */}
      <header className="mb-4 flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-black text-slate-800">
            {config.name || 'Contador de HP'}
          </h1>
          <p className="text-xs text-slate-500">
            Nivel {config.level} · d{config.hitDie} · CON {formatMod(config.conMod)}
            {config.extraPerLevel > 0 && ` · +${config.extraPerLevel}/nivel extra`}
          </p>
        </div>
        <button
          onClick={() => setShowSetup((s) => !s)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          {showSetup ? '✕ Cerrar' : '⚙️ Config'}
        </button>
        <button
          onClick={longRest}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-bold text-white hover:bg-indigo-700"
        >
          🌙 Descanso Largo
        </button>
      </header>

      {/* Panel de configuración */}
      {showSetup && (
        <section className="mb-4 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <h2 className="mb-3 text-xs font-black uppercase tracking-wider text-slate-500">
            Configuración del personaje
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold uppercase text-slate-500">Nombre</span>
              <input
                type="text"
                value={config.name}
                onChange={(e) => updateConfig({ name: e.target.value })}
                className="rounded-md border border-slate-300 px-2 py-1.5"
                placeholder="Nombre del personaje"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold uppercase text-slate-500">Nivel (1-20)</span>
              <input
                type="number"
                min={1}
                max={20}
                value={config.level}
                onChange={(e) =>
                  updateConfig({ level: Math.max(1, Math.min(20, Number(e.target.value))) })
                }
                className="rounded-md border border-slate-300 px-2 py-1.5 text-center font-bold"
              />
            </label>

            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="text-xs font-semibold uppercase text-slate-500">
                Dado de golpe (clase)
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {HIT_DICE.map((h) => (
                  <button
                    key={h.die}
                    type="button"
                    onClick={() => updateConfig({ hitDie: h.die })}
                    className={`rounded-lg border-2 px-2 py-2 text-sm font-bold transition-colors ${
                      config.hitDie === h.die
                        ? 'border-amber-600 bg-amber-500 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-amber-300'
                    }`}
                    title={h.example}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold uppercase text-slate-500">
                Modificador de CON
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => updateConfig({ conMod: config.conMod - 1 })}
                  className="h-9 w-9 rounded-lg bg-slate-200 font-bold hover:bg-slate-300"
                >
                  −
                </button>
                <span className="flex-1 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-center text-lg font-black">
                  {formatMod(config.conMod)}
                </span>
                <button
                  type="button"
                  onClick={() => updateConfig({ conMod: config.conMod + 1 })}
                  className="h-9 w-9 rounded-lg bg-slate-200 font-bold hover:bg-slate-300"
                >
                  +
                </button>
              </div>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold uppercase text-slate-500">
                Bonus extra por nivel
              </span>
              <input
                type="number"
                value={config.extraPerLevel}
                onChange={(e) => updateConfig({ extraPerLevel: Number(e.target.value) })}
                className="rounded-md border border-slate-300 px-2 py-1.5 text-center"
                placeholder="0"
              />
              <span className="text-[10px] text-slate-400">
                Dureza Enana, Dote Duro, etc. (por nivel)
              </span>
            </label>

            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="text-xs font-semibold uppercase text-slate-500">
                Override manual de HP máximo (opcional)
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={config.manualMaxOverride ?? ''}
                  onChange={(e) =>
                    updateConfig({
                      manualMaxOverride: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                  className="flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-center"
                  placeholder="Vacío = calcular automático"
                />
                <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm">
                  HP máx: <strong className="text-amber-800">{hpMax}</strong>
                </div>
              </div>
            </label>
          </div>

          <button
            onClick={resetCharacter}
            className="mt-3 w-full rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            🗑️ Reiniciar personaje
          </button>
        </section>
      )}

      {/* HP principal */}
      <section className="mb-3 rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-2 text-center">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">HP Actual</div>
        </div>
        <div className="flex items-center justify-center gap-2 text-center">
          <button
            onClick={() => quickApply(-1)}
            className="hp-step-btn h-14 w-14 rounded-xl bg-red-500 text-2xl font-black text-white shadow hover:bg-red-600 active:scale-95"
          >
            −
          </button>
          <div className="flex items-baseline gap-1 tabular-nums">
            <span
              className={`text-7xl font-black ${
                isDead ? 'text-slate-800' : hpCurrent === 0 ? 'text-red-700' : 'text-slate-800'
              }`}
            >
              {hpCurrent}
            </span>
            <span className="text-3xl font-bold text-slate-400">/ {hpMax}</span>
          </div>
          <button
            onClick={() => quickApply(1)}
            className="hp-step-btn h-14 w-14 rounded-xl bg-green-500 text-2xl font-black text-white shadow hover:bg-green-600 active:scale-95"
          >
            +
          </button>
        </div>

        {/* Barra */}
        <div className="mt-3 h-4 overflow-hidden rounded-full bg-slate-200">
          <div
            className={`h-full transition-all ${barColor}`}
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* HP temporal */}
        <div className="mt-3 flex items-center justify-between rounded-lg border border-cyan-200 bg-cyan-50 px-3 py-2">
          <span className="text-sm font-semibold text-cyan-800">🛡️ HP Temporal</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTempHp(hpTemp - 1)}
              className="h-8 w-8 rounded-md bg-cyan-200 font-bold text-cyan-900 hover:bg-cyan-300"
            >
              −
            </button>
            <input
              type="number"
              value={hpTemp}
              onChange={(e) => setTempHp(Number(e.target.value))}
              className="w-16 rounded-md border border-cyan-300 bg-white px-1 py-1 text-center font-bold"
            />
            <button
              onClick={() => setTempHp(hpTemp + 1)}
              className="h-8 w-8 rounded-md bg-cyan-200 font-bold text-cyan-900 hover:bg-cyan-300"
            >
              +
            </button>
          </div>
        </div>
      </section>

      {/* Panel de daño/curación */}
      <section className="mb-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        {/* Toggle Daño / Curación */}
        <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1">
          <button
            onClick={() => setMode('damage')}
            className={`rounded-md px-3 py-2 text-sm font-bold transition-colors ${
              mode === 'damage'
                ? 'bg-red-600 text-white shadow'
                : 'text-slate-600 hover:bg-white'
            }`}
          >
            ⚔️ Daño
          </button>
          <button
            onClick={() => setMode('heal')}
            className={`rounded-md px-3 py-2 text-sm font-bold transition-colors ${
              mode === 'heal'
                ? 'bg-green-600 text-white shadow'
                : 'text-slate-600 hover:bg-white'
            }`}
          >
            ❤️ Curación
          </button>
        </div>

        {/* Input de cantidad */}
        <div className="flex gap-2">
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') applyAmount();
            }}
            placeholder="Cantidad"
            className="flex-1 rounded-lg border-2 border-slate-300 px-3 py-3 text-center text-2xl font-black focus:border-indigo-500 focus:outline-none"
            inputMode="numeric"
          />
          <button
            onClick={applyAmount}
            className={`rounded-lg px-5 py-3 text-base font-black text-white shadow ${
              mode === 'damage'
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-green-600 hover:bg-green-700'
            }`}
          >
            Aplicar
          </button>
        </div>

        {/* Selector de reducción (solo en daño) */}
        {mode === 'damage' && (
          <>
            <div className="mt-3 grid grid-cols-4 gap-1.5">
              {(
                [
                  { key: 'normal', label: 'Normal', icon: '➖' },
                  { key: 'resistance', label: 'Resist.', icon: '½' },
                  { key: 'vulnerability', label: 'Vulnerable', icon: '×2' },
                  { key: 'immune', label: 'Inmune', icon: '🚫' },
                ] as { key: DamageReduction; label: string; icon: string }[]
              ).map((r) => (
                <button
                  key={r.key}
                  onClick={() => setReduction(r.key)}
                  className={`rounded-lg border-2 px-1 py-2 text-xs font-bold transition-colors ${
                    reduction === r.key
                      ? 'border-amber-600 bg-amber-500 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-amber-300'
                  }`}
                >
                  <div className="text-lg leading-none">{r.icon}</div>
                  {r.label}
                </button>
              ))}
            </div>
            {amount && parseInt(amount, 10) > 0 && reduction !== 'normal' && (
              <p className="mt-2 text-center text-xs text-slate-500">
                {parseInt(amount, 10)} {reduction === 'resistance' && `→ ${Math.floor(parseInt(amount, 10) / 2)}`}
                {reduction === 'vulnerability' && `→ ${parseInt(amount, 10) * 2}`}
                {reduction === 'immune' && `→ 0`}
                {' '}de daño real
              </p>
            )}
          </>
        )}

        {/* Botones rápidos */}
        <div className="mt-3 grid grid-cols-6 gap-1.5">
          {[-10, -5, -1, 1, 5, 10].map((v) => (
            <button
              key={v}
              onClick={() => quickApply(v)}
              className={`rounded-md py-2 text-sm font-bold ${
                v < 0
                  ? 'bg-red-100 text-red-800 hover:bg-red-200'
                  : 'bg-green-100 text-green-800 hover:bg-green-200'
              }`}
            >
              {v > 0 ? `+${v}` : v}
            </button>
          ))}
        </div>
      </section>

      {/* Salvaciones contra muerte */}
      {isDown && !isDead && (
        <section className="mb-3 rounded-xl border-2 border-red-300 bg-red-50 p-3 shadow-sm">
          <h2 className="mb-2 text-center text-sm font-black uppercase tracking-wider text-red-800">
            ☠️ Salvaciones contra Muerte
          </h2>
          <div className="flex flex-wrap justify-around gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-green-800">Éxitos</span>
              {[0, 1, 2].map((i) => (
                <button
                  key={i}
                  onClick={() => toggleDeathSave('success', i)}
                  className={`h-9 w-9 rounded-full border-2 transition-colors ${
                    deathSavesSuccess > i
                      ? 'border-green-700 bg-green-500'
                      : 'border-slate-400 bg-white hover:border-green-500'
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-red-800">Fallos</span>
              {[0, 1, 2].map((i) => (
                <button
                  key={i}
                  onClick={() => toggleDeathSave('fail', i)}
                  className={`h-9 w-9 rounded-full border-2 transition-colors ${
                    deathSavesFail > i
                      ? 'border-red-700 bg-red-600'
                      : 'border-slate-400 bg-white hover:border-red-500'
                  }`}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Estado muerto */}
      {isDead && (
        <section className="mb-3 rounded-xl border-2 border-slate-800 bg-slate-900 p-4 text-center shadow">
          <div className="text-3xl">💀</div>
          <p className="mt-1 text-lg font-black text-white">MUERTO</p>
          <button
            onClick={longRest}
            className="mt-3 rounded-lg bg-white px-4 py-2 text-sm font-bold text-slate-900 hover:bg-slate-100"
          >
            Revivir con descanso largo
          </button>
        </section>
      )}

      <p className="mt-6 text-center text-[10px] text-slate-400">
        Los datos se guardan automáticamente en tu navegador.
      </p>
    </main>
  );
}
