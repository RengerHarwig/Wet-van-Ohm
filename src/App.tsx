import { useMemo, useState } from 'react';
import { Gauge, Pause, Play, Power, Zap } from 'lucide-react';
import { ChartCanvas } from './components/ChartCanvas';
import { MethodExplainer } from './components/MethodExplainer';
import { ShareModal } from './components/ShareModal';
import { SimulationCanvas } from './components/SimulationCanvas';
import {
  BRANCH_COLORS,
  PARALLEL_PRESETS,
  SERIES_PRESETS,
  SUBSCRIPT_DIGITS,
  type BranchConfig,
  type BranchMetrics,
  type CircuitPreset,
  type CircuitTopology,
  type OhmValues,
  type SimulationMode,
  type SwitchId,
  type VisualStyle,
} from './types/ohm';

const INITIAL_BRANCHES: BranchConfig[] = [
  { id: 1, switchId: 'branch1', R: 6, closed: true },
  { id: 2, switchId: 'branch2', R: 6, closed: true },
  { id: 3, switchId: 'branch3', R: 12, closed: true },
  { id: 4, switchId: 'branch4', R: 12, closed: true },
];

const BRANCH_TEXT_CLASSES = [
  'text-sky-400',
  'text-emerald-400',
  'text-violet-400',
  'text-amber-400',
] as const;

export default function App() {
  const [voltage, setVoltage] = useState(12);
  const [branches, setBranches] = useState<BranchConfig[]>(INITIAL_BRANCHES);
  const [seriesCount, setSeriesCount] = useState<number>(1);
  const [branchCount, setBranchCount] = useState<number>(2);
  const [mainSwitchClosed, setMainSwitchClosed] = useState(true);
  const [topology, setTopology] = useState<CircuitTopology>('single');
  const [mode, setMode] = useState<SimulationMode>('circuit');
  const [visualStyle, setVisualStyle] = useState<VisualStyle>('symbols');
  const [animSpeed, setAnimSpeed] = useState(0.25);
  const [isPaused, setIsPaused] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const isWater = mode === 'water';
  const flowSymbol = isWater ? 'Q' : 'I';
  const flowUnit = isWater ? 'L/s' : 'A';
  const voltageSymbol = isWater ? 'Δp' : 'U';
  const pressureUnit = isWater ? 'bar' : 'V';

  const values = useMemo<OhmValues>(() => {
    if (topology === 'single') {
      const activeConfigs = branches.slice(0, seriesCount);
      const totalR = activeConfigs.reduce((sum, cfg) => sum + cfg.R, 0);
      const Itot = mainSwitchClosed && totalR > 0 ? voltage / totalR : 0;
      const activeMetrics: BranchMetrics[] = activeConfigs.map((cfg, idx) => {
        const resistorU = mainSwitchClosed ? Itot * cfg.R : 0;
        const P = resistorU * Itot;
        return {
          ...cfg,
          I: Itot,
          U: resistorU,
          P,
          color: BRANCH_COLORS[idx],
        };
      });

      return {
        topology,
        branchCount: seriesCount,
        U: voltage,
        mainSwitchClosed,
        branches: activeMetrics,
        Req: mainSwitchClosed ? totalR : Infinity,
        Itot,
        Ptot: mainSwitchClosed ? voltage * Itot : 0,
      };
    }

    const activeConfigs = branches.slice(0, branchCount);
    const activeMetrics: BranchMetrics[] = activeConfigs.map((cfg, idx) => {
      const isBranchActive = mainSwitchClosed && cfg.closed;
      const I = isBranchActive && cfg.R > 0 ? voltage / cfg.R : 0;
      const U = isBranchActive ? voltage : 0;
      const P = U * I;
      return {
        ...cfg,
        I,
        U,
        P,
        color: BRANCH_COLORS[idx],
      };
    });

    const Itot = activeMetrics.reduce((sum, b) => sum + b.I, 0);
    const Ptot = activeMetrics.reduce((sum, b) => sum + b.P, 0);

    let Req = Infinity;
    if (mainSwitchClosed) {
      const invSum = activeMetrics
        .filter((b) => b.closed && b.R > 0)
        .reduce((sum, b) => sum + 1 / b.R, 0);
      Req = invSum > 0 ? 1 / invSum : Infinity;
    }

    return {
      topology,
      branchCount,
      U: voltage,
      mainSwitchClosed,
      branches: activeMetrics,
      Req,
      Itot,
      Ptot,
    };
  }, [voltage, branches, seriesCount, branchCount, mainSwitchClosed, topology]);

  const handleToggleSwitch = (id: SwitchId) => {
    if (id === 'main') {
      setMainSwitchClosed((prev) => !prev);
      return;
    }
    setBranches((prev) =>
      prev.map((b) => (b.switchId === id ? { ...b, closed: !b.closed } : b))
    );
  };

  const handleBranchResistanceChange = (index: number, nextR: number) => {
    setBranches((prev) => prev.map((b, idx) => (idx === index ? { ...b, R: nextR } : b)));
  };

  const applyPreset = (preset: CircuitPreset) => {
    setTopology(preset.topology);
    setVoltage(preset.U);
    if (preset.topology === 'single') {
      setSeriesCount(preset.branchCount);
    } else {
      setBranchCount(preset.branchCount);
    }
    setMainSwitchClosed(preset.mainSwitchClosed);
    setBranches((prev) =>
      prev.map((b, idx) => ({
        ...b,
        R: preset.branches[idx]?.R ?? b.R,
        closed: preset.branches[idx]?.closed ?? true,
      }))
    );
  };

  const activePresets = topology === 'single' ? SERIES_PRESETS : PARALLEL_PRESETS;

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 antialiased">
      {/* Topbalk */}
      <header className="w-full bg-slate-950 border-b border-slate-800 sticky top-0 z-30">
        <div className="w-full px-3 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Zap className="w-5 h-5" strokeWidth={2.2} aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white leading-tight whitespace-nowrap">
                De Wet van Ohm
              </h1>
              <p className="text-xs text-slate-400">
                Spanning (U), stroomsterkte (I) en weerstand (R)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Simulatiemodus"
              className="inline-flex rounded-lg bg-slate-900 p-1 border border-slate-700"
            >
              <button
                type="button"
                aria-pressed={mode === 'circuit'}
                onClick={() => setMode('circuit')}
                className={`px-3 py-1 rounded-md text-xs font-bold transition whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400 ${
                  mode === 'circuit'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Stroomkring
              </button>
              <button
                type="button"
                aria-pressed={mode === 'water'}
                onClick={() => setMode('water')}
                className={`px-3 py-1 rounded-md text-xs font-bold transition whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400 ${
                  mode === 'water'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Waterleiding
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400"
            >
              Voor leerlingen / Delen
            </button>
          </div>
        </div>
      </header>

      {/* Hoofdinhoud */}
      <main className="w-full px-3 sm:px-5 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Linkerzijde: Simulatie & grafiek (7 kolommen) */}
        <div className="lg:col-span-7 space-y-4">
          <section className="bg-slate-800 rounded-xl border border-slate-700 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
              <div>
                <h2 className="text-sm font-extrabold text-white">
                  {mode === 'circuit'
                    ? topology === 'single'
                      ? `Live Serieschakeling (${seriesCount} ${seriesCount === 1 ? 'weerstand' : 'weerstanden'})`
                      : `Live Parallelschakeling (${branchCount} aftakkingen)`
                    : topology === 'single'
                      ? `Gesloten Waterleiding (Serie · ${seriesCount} ${seriesCount === 1 ? 'vernauwing' : 'vernauwingen'})`
                      : `Gesloten Waterleiding (${branchCount} aftakkingen)`}
                </h2>
                <div className="text-xs text-slate-400 font-mono-code mt-0.5">
                  {topology === 'single'
                    ? seriesCount === 1
                      ? isWater
                        ? 'Q = Δp / R₁  (debiet in L/s)'
                        : 'I = U / R₁'
                      : isWater
                        ? `Δp = ${values.branches.map((_, i) => `Δp${SUBSCRIPT_DIGITS[i]}`).join(' + ')}  ·  Rᵥ = ${values.branches.map((_, i) => `R${SUBSCRIPT_DIGITS[i]}`).join(' + ')}`
                        : `U = ${values.branches.map((_, i) => `U${SUBSCRIPT_DIGITS[i]}`).join(' + ')}  ·  Rᵥ = ${values.branches.map((_, i) => `R${SUBSCRIPT_DIGITS[i]}`).join(' + ')}`
                    : isWater
                      ? `Q_tot = ${values.branches.map((_, i) => `Q${SUBSCRIPT_DIGITS[i]}`).join(' + ')} (in L/s)`
                      : `U = ${values.branches.map((_, i) => `U${SUBSCRIPT_DIGITS[i]}`).join(' = ')}  ·  I_tot = ${values.branches.map((_, i) => `I${SUBSCRIPT_DIGITS[i]}`).join(' + ')}`}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Schakelingstype"
                  className="inline-flex rounded-lg bg-slate-900 p-1 border border-slate-700 text-xs"
                >
                  <button
                    type="button"
                    aria-pressed={topology === 'single'}
                    onClick={() => setTopology('single')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400 ${
                      topology === 'single'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Serie
                  </button>
                  <button
                    type="button"
                    aria-pressed={topology === 'parallel'}
                    onClick={() => setTopology('parallel')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400 ${
                      topology === 'parallel'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Parallel
                  </button>
                </div>

                {topology === 'single' ? (
                  <div
                    role="group"
                    aria-label={isWater ? 'Aantal vernauwingen in serie' : 'Aantal weerstanden in serie'}
                    className="inline-flex items-center rounded-lg bg-slate-900 p-1 border border-slate-700 text-xs"
                  >
                    <span className="px-2 text-slate-400 font-medium whitespace-nowrap">
                      {isWater ? 'Vernauwingen:' : 'Weerstanden:'}
                    </span>
                    {[1, 2, 3, 4].map((count) => (
                      <button
                        key={count}
                        type="button"
                        aria-pressed={seriesCount === count}
                        onClick={() => setSeriesCount(count)}
                        className={`px-2 py-1 rounded-md font-mono-code font-bold transition whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400 ${
                          seriesCount === count
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {count}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div
                    role="group"
                    aria-label="Aantal aftakkingen"
                    className="inline-flex items-center rounded-lg bg-slate-900 p-1 border border-slate-700 text-xs"
                  >
                    <span className="px-2 text-slate-400 font-medium whitespace-nowrap">
                      Takken:
                    </span>
                    {[2, 3, 4].map((count) => (
                      <button
                        key={count}
                        type="button"
                        aria-pressed={branchCount === count}
                        onClick={() => setBranchCount(count)}
                        className={`px-2 py-1 rounded-md font-mono-code font-bold transition whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400 ${
                          branchCount === count
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {count}
                      </button>
                    ))}
                  </div>
                )}

                <div
                  role="group"
                  aria-label="Weergavestijl"
                  className="inline-flex rounded-lg bg-slate-900 p-1 border border-slate-700 text-xs"
                >
                  <button
                    type="button"
                    aria-pressed={visualStyle === 'symbols'}
                    onClick={() => setVisualStyle('symbols')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400 ${
                      visualStyle === 'symbols'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Symbolen (IEC)
                  </button>
                  <button
                    type="button"
                    aria-pressed={visualStyle === 'realistic'}
                    onClick={() => setVisualStyle('realistic')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400 ${
                      visualStyle === 'realistic'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Realistisch
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-slate-950 rounded-xl border border-slate-800 p-2.5 flex items-center justify-center overflow-hidden">
              <SimulationCanvas
                mode={mode}
                visualStyle={visualStyle}
                values={values}
                animSpeed={animSpeed}
                isPaused={isPaused}
                onToggleSwitch={handleToggleSwitch}
              />
            </div>

            {/* Snelheidsregelaar & Pauze voor de animatie */}
            <div className="mt-3 bg-slate-900/90 rounded-lg border border-slate-700/80 px-3 py-2 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-1 min-w-[220px]">
                <button
                  type="button"
                  onClick={() => setIsPaused((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 transition whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400"
                >
                  {isPaused ? (
                    <>
                      <Play className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      Hervat
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                      Pauze
                    </>
                  )}
                </button>

                <label
                  htmlFor="speedSlider"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 whitespace-nowrap"
                >
                  <Gauge className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
                  Animatiesnelheid
                </label>

                <input
                  id="speedSlider"
                  type="range"
                  min={0.05}
                  max={0.5}
                  step={0.05}
                  value={animSpeed}
                  onChange={(e) => setAnimSpeed(parseFloat(e.target.value))}
                  className="flex-1 max-w-[180px]"
                />

                <span className="font-mono-code text-xs font-bold text-blue-300 w-11 text-right">
                  {animSpeed.toFixed(2)}×
                </span>
              </div>

              <span className="text-[11px] text-slate-400">
                Klik direct op{' '}
                {topology === 'single'
                  ? mode === 'circuit'
                    ? 'schakelaar S'
                    : 'kraan S'
                  : `S of S₁–S${SUBSCRIPT_DIGITS[branchCount - 1]}`}{' '}
                in de tekening
              </span>
            </div>

            <p className="mt-3 text-xs text-slate-300 leading-relaxed">
              {mode === 'circuit' ? (
                topology === 'single' ? (
                  seriesCount === 1 ? (
                    <>
                      De <strong className="text-red-400">rode stip</strong> toont de totale
                      stroomsterkte (<strong className="text-red-400">I</strong>) en beweegt met
                      constante snelheid van de <strong className="text-white">+</strong>-pool naar
                      de <strong className="text-white">−</strong>-pool. Bij{' '}
                      <strong className="text-white">R₁</strong> zie je direct de spanning{' '}
                      <strong className="text-sky-300">U₁</strong>.
                    </>
                  ) : (
                    <>
                      In een <strong className="text-white">serieschakeling</strong> is de
                      stroomsterkte (<strong className="text-red-400">I</strong>) overal gelijk,
                      terwijl de bronspanning <strong className="text-sky-300">U</strong> zich
                      verdeelt over de <strong className="text-white">{seriesCount} weerstanden</strong>{' '}
                      (grotere weerstand krijgt een groter deel van de spanning).
                    </>
                  )
                ) : (
                  <>
                    De <strong className="text-red-400">rode stip (I_tot)</strong> vertrekt bij de{' '}
                    <strong className="text-white">+</strong>-pool, splitst bij het eerste actieve
                    knooppunt in de ingeschakelde aftakkingen en komt op exact hetzelfde moment weer
                    samen als één rode stip terug naar de <strong className="text-white">−</strong>
                    -pool.
                  </>
                )
              ) : topology === 'single' ? (
                <>
                  De waterleiding vormt een <strong className="text-white">gesloten kring</strong>:
                  de pomp levert druk (in <strong className="text-sky-300">bar</strong>), de{' '}
                  {seriesCount === 1 ? 'vernauwing R₁ remt' : `${seriesCount} vernauwingen in serie remmen`}{' '}
                  de stroming af en de <strong className="text-red-400">rode stip</strong> toont het
                  debiet <strong className="text-red-400">Q</strong> in{' '}
                  <strong className="text-white">L/s</strong>.
                </>
              ) : (
                <>
                  In deze <strong className="text-white">gesloten waterkring</strong> splitst het
                  totale debiet (<strong className="text-red-400">Q_tot in L/s</strong>) zich over{' '}
                  <strong className="text-white">{branchCount} parallelle buizen</strong> en stroomt
                  via de onderste retourbuis weer terug naar de pomp.
                </>
              )}
            </p>
          </section>

          {/* Instellingen & Meetwaarden */}
          <section className="bg-slate-800 rounded-xl border border-slate-700 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-white">Instellingen &amp; Meetwaarden</h2>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleToggleSwitch('main')}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold border transition whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400 ${
                    mainSwitchClosed
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                      : 'bg-rose-500/15 border-rose-500/40 text-rose-300 hover:bg-rose-500/25'
                  }`}
                >
                  <Power className="w-3 h-3" aria-hidden="true" />
                  S: {mainSwitchClosed ? 'Aan' : 'Uit'}
                </button>

                {topology === 'parallel' &&
                  values.branches.map((branch, idx) => (
                    <button
                      key={branch.switchId}
                      type="button"
                      onClick={() => handleToggleSwitch(branch.switchId)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold border transition whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400 ${
                        branch.closed
                          ? 'bg-slate-900 border-slate-600 text-slate-100 hover:border-slate-400'
                          : 'bg-rose-500/15 border-rose-500/40 text-rose-300 hover:bg-rose-500/25'
                      }`}
                    >
                      S{SUBSCRIPT_DIGITS[idx]}: {branch.closed ? 'Aan' : 'Uit'}
                    </button>
                  ))}
              </div>
            </div>

            {/* Spanning U / Pompdruk */}
            <div>
              <div className="flex justify-between items-baseline mb-1">
                <label htmlFor="uSlider" className="text-xs font-bold text-slate-200">
                  {isWater ? 'Pompdruk (Δp — analogie U)' : 'Bronspanning (U)'}
                </label>
                <span className="font-mono-code text-sm font-bold text-sky-400">
                  {values.U.toFixed(1)} {pressureUnit}
                </span>
              </div>
              <input
                id="uSlider"
                type="range"
                min={0}
                max={24}
                step={0.5}
                value={voltage}
                onChange={(e) => setVoltage(parseFloat(e.target.value))}
                className="w-full"
              />
            </div>

            {/* Weerstandsregelaars voor actieve weerstand(en) / tak(ken) */}
            {values.branches.map((branch, idx) => {
              const sub = SUBSCRIPT_DIGITS[idx];
              const sliderId = `rSlider-${branch.id}`;
              return (
                <div
                  key={branch.id}
                  className={topology === 'parallel' && !branch.closed ? 'opacity-60' : ''}
                >
                  <div className="flex justify-between items-baseline mb-1">
                    <label htmlFor={sliderId} className="text-xs font-bold text-slate-200">
                      {topology === 'parallel'
                        ? isWater
                          ? `Vernauwing tak ${branch.id} (R${sub})`
                          : `Weerstand tak ${branch.id} (R${sub})`
                        : isWater
                          ? `Vernauwing ${branch.id} (R${sub})`
                          : `Weerstand ${branch.id} (R${sub})`}
                      {topology === 'parallel' && !branch.closed && ' — uitgeschakeld'}
                    </label>
                    <span
                      className={`font-mono-code text-sm font-bold ${BRANCH_TEXT_CLASSES[idx]}`}
                    >
                      {branch.R.toFixed(1)} Ω
                    </span>
                  </div>
                  <input
                    id={sliderId}
                    type="range"
                    min={1}
                    max={24}
                    step={0.5}
                    value={branch.R}
                    onChange={(e) => handleBranchResistanceChange(idx, parseFloat(e.target.value))}
                    className="w-full"
                  />
                </div>
              );
            })}

            {/* Meetwaarden paneel */}
            {topology === 'single' ? (
              <div className="bg-slate-950 rounded-xl border border-red-500/35 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-400">
                      {mainSwitchClosed
                        ? isWater
                          ? seriesCount === 1
                            ? 'Debiet (Q = Δp ÷ R₁)'
                            : 'Debiet overal gelijk (Q = Δp ÷ Rᵥ)'
                          : seriesCount === 1
                            ? 'Totale stroomsterkte (I = U ÷ R₁)'
                            : 'Stroomsterkte overal gelijk (I = U ÷ Rᵥ)'
                        : isWater
                          ? 'Hoofdkraan S dicht (geen stroming)'
                          : 'Schakelaar S open (geen stroom)'}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5 font-mono-code">
                      {seriesCount > 1 && (
                        <>
                          Rᵥ ={' '}
                          <span className="text-blue-300 font-semibold">
                            {Number.isFinite(values.Req) ? `${values.Req.toFixed(1)} Ω` : '∞ Ω'}
                          </span>{' '}
                          ·{' '}
                        </>
                      )}
                      Vermogen P = {values.Ptot.toFixed(1)} W
                    </div>
                  </div>
                  <div className="font-mono-code text-xl font-extrabold text-red-400 whitespace-nowrap">
                    {values.Itot.toFixed(2)} {flowUnit}
                  </div>
                </div>

                {seriesCount > 1 && (
                  <div
                    className={`grid gap-2 pt-2.5 border-t border-slate-800 text-xs ${
                      seriesCount === 2
                        ? 'grid-cols-2'
                        : seriesCount === 3
                          ? 'grid-cols-3'
                          : 'grid-cols-2 sm:grid-cols-4'
                    }`}
                  >
                    {values.branches.map((branch, idx) => (
                      <div key={branch.id}>
                        <div className="text-slate-400">
                          Over R{SUBSCRIPT_DIGITS[idx]} ({voltageSymbol}
                          {SUBSCRIPT_DIGITS[idx]})
                        </div>
                        <div className="font-mono-code font-bold mt-0.5 text-sky-300">
                          {branch.U.toFixed(1)} {pressureUnit}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-slate-950 rounded-xl border border-red-500/35 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-400">
                      {mainSwitchClosed
                        ? `${isWater ? 'Totaal debiet' : 'Totale stroom'} (${flowSymbol}_tot = ${values.branches.map((_, i) => `${flowSymbol}${SUBSCRIPT_DIGITS[i]}`).join(' + ')})`
                        : isWater
                          ? 'Hoofdkraan S dicht'
                          : 'Hoofdschakelaar S open'}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5 font-mono-code">
                      Vervangingsweerstand Rᵥ ={' '}
                      <span className="text-blue-300 font-semibold">
                        {Number.isFinite(values.Req) ? `${values.Req.toFixed(2)} Ω` : '∞ Ω'}
                      </span>{' '}
                      · P = {values.Ptot.toFixed(1)} W
                    </div>
                  </div>
                  <div className="font-mono-code text-xl font-extrabold text-red-400 whitespace-nowrap">
                    {values.Itot.toFixed(2)} {flowUnit}
                  </div>
                </div>

                <div
                  className={`grid gap-2 pt-2.5 border-t border-slate-800 text-xs ${
                    values.branchCount === 2
                      ? 'grid-cols-2'
                      : values.branchCount === 3
                        ? 'grid-cols-3'
                        : 'grid-cols-2 sm:grid-cols-4'
                  }`}
                >
                  {values.branches.map((branch, idx) => (
                    <div key={branch.id}>
                      <div className="text-slate-400">
                        Tak {branch.id} ({flowSymbol}
                        {SUBSCRIPT_DIGITS[idx]})
                      </div>
                      <div className={`font-mono-code font-bold mt-0.5 ${BRANCH_TEXT_CLASSES[idx]}`}>
                        {branch.I.toFixed(2)} {flowUnit}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* U-I-grafiek */}
          <section className="bg-slate-800 rounded-xl border border-slate-700 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-extrabold text-white">
                {isWater ? 'Druk–Debiet-karakteristiek (werkpunt)' : 'U–I-karakteristiek (werkpunt)'}
              </h2>
              <span className="text-xs text-slate-400">
                {topology === 'parallel'
                  ? 'Rᵥ (blauw) ligt altijd vlakker dan elke losse takweerstand'
                  : seriesCount > 1
                    ? 'Rᵥ (blauw) ligt in serie altijd steiler dan elke losse weerstand'
                    : isWater
                      ? 'Grotere vernauwing R₁ = steilere lijn bij gelijk debiet Q'
                      : 'Grotere weerstand R₁ = steilere U-lijn bij gelijke I'}
              </span>
            </div>
            <div className="bg-slate-950 rounded-xl border border-slate-800 p-2.5 flex items-center justify-center">
              <ChartCanvas values={values} mode={mode} />
            </div>
          </section>
        </div>

        {/* Rechterzijde: Voorbeelden & Rekenuitleg (5 kolommen) */}
        <div className="lg:col-span-5 space-y-4">

          {/* Voorbeelden voor serie of parallel */}
          <section className="bg-slate-800 rounded-xl border border-slate-700 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-white">
                {topology === 'single'
                  ? 'Voorbeelden serieschakeling'
                  : 'Voorbeelden parallelschakeling'}
              </h2>
              <span className="text-xs text-slate-400">Klik om te laden</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {activePresets.map((preset) => {
                const currentCount = topology === 'single' ? seriesCount : branchCount;
                const isSelected =
                  topology === preset.topology &&
                  voltage === preset.U &&
                  currentCount === preset.branchCount &&
                  mainSwitchClosed === preset.mainSwitchClosed &&
                  preset.branches
                    .slice(0, preset.branchCount)
                    .every(
                      (pb, idx) =>
                        branches[idx]?.R === pb.R &&
                        (preset.topology === 'single' || branches[idx]?.closed === pb.closed)
                    );
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`text-left p-2.5 rounded-lg border transition cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400 ${
                      isSelected
                        ? 'bg-blue-600/20 border-blue-400 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-200 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-bold leading-snug">{preset.title}</div>
                    <div className="text-[11px] text-slate-400 font-mono-code mt-0.5 leading-snug">
                      {preset.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Uitlegmethodes */}
          <MethodExplainer values={values} />
        </div>
      </main>

      {/* Modal: Voor leerlingen / Delen */}
      <ShareModal open={shareOpen} onClose={() => setShareOpen(false)} />
    </div>
  );
}
