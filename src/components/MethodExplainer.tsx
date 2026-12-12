import { useState } from 'react';
import { SUBSCRIPT_DIGITS, type MethodTab, type OhmValues } from '../types/ohm';

interface MethodExplainerProps {
  values: OhmValues;
}

type TriangleTarget = 'U' | 'I' | 'R';

const TABS: { id: MethodTab; label: string }[] = [
  { id: 'example', label: '6 = 2 × 3' },
  { id: 'ratio', label: 'Verhouding' },
  { id: 'triangle', label: 'Driehoek' },
];

export function MethodExplainer({ values }: MethodExplainerProps) {
  const [activeTab, setActiveTab] = useState<MethodTab>('example');
  const [coveredVar, setCoveredVar] = useState<TriangleTarget>('I');

  const isParallel = values.topology === 'parallel';
  const isMultiSeries = !isParallel && values.branchCount > 1;
  const usesReq = isParallel || isMultiSeries;
  const isOpen = !Number.isFinite(values.Req);
  const uStr = values.U.toFixed(1);
  const rMainStr = (values.branches[0]?.R ?? 6).toFixed(1);
  const rEffStr = isOpen ? '∞' : isMultiSeries ? values.Req.toFixed(1) : values.Req.toFixed(2);
  const iTotStr = values.Itot.toFixed(2);

  const uEqChain = values.branches.map((_, i) => `U${SUBSCRIPT_DIGITS[i]}`).join(' = ');
  const uSumSymbols = values.branches.map((_, i) => `U${SUBSCRIPT_DIGITS[i]}`).join(' + ');
  const uSumValues = values.branches.map((b) => b.U.toFixed(1)).join(' + ');
  const rSumSymbols = values.branches.map((_, i) => `R${SUBSCRIPT_DIGITS[i]}`).join(' + ');
  const rSumValues = values.branches.map((b) => b.R.toFixed(1)).join(' + ');
  const iEqChain = values.branches.map((_, i) => `I${SUBSCRIPT_DIGITS[i]}`).join(' = ');
  const iSumSymbols = values.branches.map((_, i) => `I${SUBSCRIPT_DIGITS[i]}`).join(' + ');
  const iSumValues = values.branches.map((b) => b.I.toFixed(2)).join(' + ');
  const closedBranches = values.branches.filter((b) => b.closed);
  const invRFormula = closedBranches.map((b) => `1/${b.R.toFixed(1)}`).join(' + ');

  return (
    <section className="bg-slate-800 rounded-xl border border-slate-700 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold text-white">Formule begrijpen &amp; ombouwen</h2>
        <div
          role="tablist"
          aria-label="Uitlegmethodes"
          className="inline-flex rounded-lg bg-slate-900 p-1 border border-slate-700 text-xs"
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`px-2.5 py-1 rounded-md font-semibold transition whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400 ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-slate-950 rounded-xl border border-slate-800 p-3.5 text-xs text-slate-200 leading-relaxed space-y-2.5">
        {activeTab === 'example' && (
          <>
            <p className="font-bold text-white">
              Rekenvoorbeeld met eenvoudige getallen:{' '}
              <span className="font-mono-code text-blue-400">6 = 2 × 3</span>
            </p>
            <p>
              Hier staat <span className="font-mono-code text-blue-300">U</span> op de plek van{' '}
              <strong>6</strong>, <span className="font-mono-code text-blue-300">I</span> op de
              plek van <strong>2</strong> en{' '}
              <span className="font-mono-code text-blue-300">R</span> op de plek van{' '}
              <strong>3</strong>.
            </p>
            <ul className="list-disc pl-4 space-y-1 text-slate-300 font-mono-code">
              <li>
                Stroom zoeken: 2 = 6 ÷ 3 →{' '}
                {isOpen
                  ? 'Schakelaar open → I = 0.00 A'
                  : usesReq
                    ? `${isParallel ? 'I_tot' : 'I'} = U ÷ Rᵥ = ${uStr} ÷ ${rEffStr} = ${iTotStr} A`
                    : `I = U ÷ R₁ = ${uStr} ÷ ${rMainStr} = ${iTotStr} A`}
              </li>
              <li>Spanning zoeken: 6 = 2 × 3 → U = I × R</li>
              <li>Weerstand zoeken: 3 = 6 ÷ 2 → R = U ÷ I</li>
            </ul>
          </>
        )}

        {activeTab === 'ratio' && (
          <>
            <p className="font-bold text-white">
              Evenredigheid bij huidige instellingen ({uStr} V,{' '}
              {isOpen ? 'open kring' : usesReq ? `Rᵥ = ${rEffStr} Ω` : `R₁ = ${rMainStr} Ω`})
            </p>
            <p>
              • <strong>Spanning (U) groter</strong> bij gelijke weerstand → stroomsterkte (I)
              wordt evenredig groter.
            </p>
            <p>
              • <strong>Weerstand (R) groter</strong> bij gelijke spanning → stroomsterkte (I)
              wordt omgekeerd evenredig kleiner.
            </p>
            {isMultiSeries && (
              <p>
                • <strong>Meer weerstanden in serie</strong> → de vervangingsweerstand{' '}
                <span className="font-mono-code text-blue-300">Rᵥ</span> wordt{' '}
                <strong>groter</strong> (optellen) en de stroomsterkte{' '}
                <span className="font-mono-code text-red-400">I</span> wordt kleiner.
              </p>
            )}
            {isParallel && (
              <p>
                • <strong>Meer parallelle aftakkingen</strong> → elke extra tak biedt een extra pad
                voor stroom, waardoor <span className="font-mono-code text-blue-300">Rᵥ</span> steeds{' '}
                <strong>kleiner</strong> wordt en <span className="font-mono-code text-red-400">I_tot</span>{' '}
                groter.
              </p>
            )}
            <p className="font-mono-code text-blue-300">
              {isOpen
                ? 'Nu: kring onderbroken door schakelaar → I = 0.00 A'
                : usesReq
                  ? `Nu: ${isParallel ? 'I_tot' : 'I'} = ${uStr} V / ${rEffStr} Ω = ${iTotStr} A`
                  : `Nu: I = ${uStr} V / ${rMainStr} Ω = ${iTotStr} A`}
            </p>
          </>
        )}

        {activeTab === 'triangle' && (
          <div className="space-y-3">
            <div>
              <p className="font-bold text-white">Formuledriehoek (U boven, I en R onder)</p>
              <p className="mt-1">
                Dek de gevraagde grootheid af: naast elkaar vermenigvuldigen (
                <span className="font-mono-code text-blue-300">I × R</span>), boven op onder delen
                (<span className="font-mono-code text-blue-300">U ÷ R</span> of{' '}
                <span className="font-mono-code text-blue-300">U ÷ I</span>).
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4 pt-1">
              <div className="w-36 shrink-0">
                <div className="grid grid-cols-2 gap-1.5 text-center font-mono-code">
                  <button
                    type="button"
                    onClick={() => setCoveredVar('U')}
                    aria-pressed={coveredVar === 'U'}
                    className={`col-span-2 py-2 rounded-lg border text-sm font-bold transition cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400 ${
                      coveredVar === 'U'
                        ? 'bg-blue-600/25 border-blue-400 text-blue-200'
                        : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
                    }`}
                  >
                    U
                  </button>
                  <button
                    type="button"
                    onClick={() => setCoveredVar('I')}
                    aria-pressed={coveredVar === 'I'}
                    className={`py-2 rounded-lg border text-sm font-bold transition cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400 ${
                      coveredVar === 'I'
                        ? 'bg-blue-600/25 border-blue-400 text-blue-200'
                        : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
                    }`}
                  >
                    I
                  </button>
                  <button
                    type="button"
                    onClick={() => setCoveredVar('R')}
                    aria-pressed={coveredVar === 'R'}
                    className={`py-2 rounded-lg border text-sm font-bold transition cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400 ${
                      coveredVar === 'R'
                        ? 'bg-blue-600/25 border-blue-400 text-blue-200'
                        : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
                    }`}
                  >
                    R
                  </button>
                </div>
              </div>

              <div className="flex-1 space-y-1">
                <div className="text-slate-400">Klik op een letter om deze af te dekken:</div>
                {coveredVar === 'I' && (
                  <p className="font-mono-code text-blue-300 font-semibold">
                    {isOpen
                      ? 'Kring open → I = 0.00 A'
                      : usesReq
                        ? `${isParallel ? 'I_tot' : 'I'} = U ÷ Rᵥ = ${uStr} ÷ ${rEffStr} = ${iTotStr} A`
                        : `I = U ÷ R₁ = ${uStr} ÷ ${rMainStr} = ${iTotStr} A`}
                  </p>
                )}
                {coveredVar === 'U' && (
                  <p className="font-mono-code text-blue-300 font-semibold">
                    {isOpen
                      ? `Bronspanning U = ${uStr} V (kring open)`
                      : usesReq
                        ? `U = ${isParallel ? 'I_tot' : 'I'} × Rᵥ = ${iTotStr} × ${rEffStr} = ${uStr} V`
                        : `U = I × R₁ = ${iTotStr} × ${rMainStr} = ${uStr} V`}
                  </p>
                )}
                {coveredVar === 'R' && (
                  <p className="font-mono-code text-blue-300 font-semibold">
                    {values.Itot > 0
                      ? usesReq
                        ? `Rᵥ = U ÷ ${isParallel ? 'I_tot' : 'I'} = ${uStr} ÷ ${iTotStr} = ${rEffStr} Ω`
                        : `R₁ = U ÷ I = ${uStr} ÷ ${iTotStr} = ${rMainStr} Ω`
                      : `R = U ÷ I (geen stroom bij open kring of U = 0 V)`}
                  </p>
                )}
                <p className="font-mono-code text-slate-400">
                  U = {uStr} V | I = {iTotStr} A |{' '}
                  {usesReq ? `Rᵥ = ${rEffStr} Ω` : `R₁ = ${rEffStr} Ω`}
                </p>
              </div>
            </div>
          </div>
        )}

        {isMultiSeries && (
          <div className="pt-2.5 mt-2 border-t border-slate-800 space-y-1">
            <p className="font-bold text-white">
              Rekenregels serieschakeling ({values.branchCount} weerstanden)
            </p>
            <div className="font-mono-code text-slate-300 space-y-0.5">
              <div>
                • I_tot = {iEqChain} = <span className="text-red-400 font-semibold">{iTotStr} A</span>
              </div>
              <div>
                • U_tot = {uSumSymbols} ={' '}
                {values.mainSwitchClosed
                  ? `${uSumValues} = ${uStr} V`
                  : '0.0 V (schakelaar S open)'}
              </div>
              <div>
                • Rᵥ = {rSumSymbols} = {rSumValues} ={' '}
                <span className="text-blue-300 font-semibold">
                  {values.branches.reduce((sum, b) => sum + b.R, 0).toFixed(1)} Ω
                </span>
              </div>
            </div>
          </div>
        )}

        {isParallel && (
          <div className="pt-2.5 mt-2 border-t border-slate-800 space-y-1">
            <p className="font-bold text-white">
              Rekenregels parallelschakeling ({values.branchCount} aftakkingen)
            </p>
            <div className="font-mono-code text-slate-300 space-y-0.5">
              <div>
                • U_tot = {uEqChain} = {uStr} V
              </div>
              <div>
                • I_tot = {iSumSymbols} = {iSumValues} ={' '}
                <span className="text-red-400 font-semibold">{iTotStr} A</span>
              </div>
              <div>
                •{' '}
                {!values.mainSwitchClosed
                  ? 'Hoofdschakelaar S staat uit → kring onderbroken'
                  : closedBranches.length === 0
                    ? 'Alle takken uitgeschakeld → Rᵥ = ∞ Ω'
                    : closedBranches.length === 1
                      ? `Alleen tak ${closedBranches[0].id} aan → Rᵥ = ${closedBranches[0].R.toFixed(1)} Ω`
                      : `1/Rᵥ = ${invRFormula} → Rᵥ = ${rEffStr} Ω`}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
