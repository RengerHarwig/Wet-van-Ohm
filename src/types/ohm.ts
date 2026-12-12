export type SimulationMode = 'circuit' | 'water';

export type CircuitTopology = 'single' | 'parallel';

export type VisualStyle = 'symbols' | 'realistic';

export type MethodTab = 'example' | 'ratio' | 'triangle';

export type SwitchId = 'main' | 'branch1' | 'branch2' | 'branch3' | 'branch4';

export interface SwitchHitbox {
  id: SwitchId;
  x: number;
  y: number;
  radius: number;
  label: string;
}

export interface BranchConfig {
  id: number; // 1..4
  switchId: 'branch1' | 'branch2' | 'branch3' | 'branch4';
  R: number;
  closed: boolean;
}

export interface BranchMetrics extends BranchConfig {
  /** Stroomsterkte door deze weerstand (A) / debiet (L/s) */
  I: number;
  /** Spanning over deze weerstand (V) / drukverschil (bar) */
  U: number;
  P: number;
  color: string;
}

export const BRANCH_COLORS = ['#38bdf8', '#34d399', '#a78bfa', '#fbbf24'] as const;

export const SUBSCRIPT_DIGITS = ['₁', '₂', '₃', '₄'] as const;

export interface OhmValues {
  topology: CircuitTopology;
  /** Aantal actieve weerstanden/aftakkingen (1..4 bij serie, 2..4 bij parallel) */
  branchCount: number;
  /** Spanning in Volt (V) */
  U: number;
  /** Of de hoofdschakelaar S gesloten is */
  mainSwitchClosed: boolean;
  /** Actieve weerstanden/takken met berekende stroomsterkte, spanning en vermogen */
  branches: BranchMetrics[];
  /** Vervangingsweerstand Rᵥ (Ω), of Infinity bij open kring */
  Req: number;
  /** Totale stroomsterkte I_tot (A) */
  Itot: number;
  /** Totaal vermogen P_tot (W) */
  Ptot: number;
}

export interface CircuitPreset {
  id: string;
  topology: CircuitTopology;
  title: string;
  subtitle: string;
  U: number;
  branchCount: number;
  mainSwitchClosed: boolean;
  branches: { R: number; closed: boolean }[];
}

export const SERIES_PRESETS: CircuitPreset[] = [
  {
    id: 'series-single',
    topology: 'single',
    title: 'Eén weerstand (R₁)',
    subtitle: '1 weerstand · 12 V · R₁ = 6,0 Ω → I = 2,00 A',
    U: 12,
    branchCount: 1,
    mainSwitchClosed: true,
    branches: [
      { R: 6, closed: true },
      { R: 6, closed: true },
      { R: 12, closed: true },
      { R: 12, closed: true },
    ],
  },
  {
    id: 'series-equal-two',
    topology: 'single',
    title: 'Twee gelijke weerstanden',
    subtitle: '2 in serie · 12 V · 6 Ω + 6 Ω → U₁ = U₂ = 6,0 V',
    U: 12,
    branchCount: 2,
    mainSwitchClosed: true,
    branches: [
      { R: 6, closed: true },
      { R: 6, closed: true },
      { R: 12, closed: true },
      { R: 12, closed: true },
    ],
  },
  {
    id: 'series-divider-three',
    topology: 'single',
    title: 'Spanningsdeler (3 in serie)',
    subtitle: '3 in serie · 12 V · 2 + 4 + 6 Ω → U = 2 + 4 + 6 V',
    U: 12,
    branchCount: 3,
    mainSwitchClosed: true,
    branches: [
      { R: 2, closed: true },
      { R: 4, closed: true },
      { R: 6, closed: true },
      { R: 12, closed: true },
    ],
  },
  {
    id: 'series-four',
    topology: 'single',
    title: 'Vier weerstanden in serie',
    subtitle: '4 in serie · 24 V · 2 + 4 + 6 + 12 Ω → Rᵥ = 24 Ω',
    U: 24,
    branchCount: 4,
    mainSwitchClosed: true,
    branches: [
      { R: 2, closed: true },
      { R: 4, closed: true },
      { R: 6, closed: true },
      { R: 12, closed: true },
    ],
  },
];

export const PARALLEL_PRESETS: CircuitPreset[] = [
  {
    id: 'equal-two',
    topology: 'parallel',
    title: 'Twee gelijke weerstanden',
    subtitle: '2 takken · 12 V · 6 Ω // 6 Ω → Rᵥ = 3,0 Ω',
    U: 12,
    branchCount: 2,
    mainSwitchClosed: true,
    branches: [
      { R: 6, closed: true },
      { R: 6, closed: true },
      { R: 12, closed: true },
      { R: 12, closed: true },
    ],
  },
  {
    id: 'unequal-two',
    topology: 'parallel',
    title: 'Ongelijke takken',
    subtitle: '2 takken · 12 V · 4 Ω // 12 Ω → 3× meer stroom door tak 1',
    U: 12,
    branchCount: 2,
    mainSwitchClosed: true,
    branches: [
      { R: 4, closed: true },
      { R: 12, closed: true },
      { R: 12, closed: true },
      { R: 12, closed: true },
    ],
  },
  {
    id: 'three-lamps',
    topology: 'parallel',
    title: 'Drie gelijke weerstanden',
    subtitle: '3 takken · 12 V · 6 Ω // 6 Ω // 6 Ω → Rᵥ = 2,0 Ω',
    U: 12,
    branchCount: 3,
    mainSwitchClosed: true,
    branches: [
      { R: 6, closed: true },
      { R: 6, closed: true },
      { R: 6, closed: true },
      { R: 12, closed: true },
    ],
  },
  {
    id: 'four-home-group',
    topology: 'parallel',
    title: 'Huisgroep (4 aftakkingen)',
    subtitle: '4 takken · 24 V · 4 // 8 // 12 // 24 Ω → Rᵥ = 2,0 Ω',
    U: 24,
    branchCount: 4,
    mainSwitchClosed: true,
    branches: [
      { R: 4, closed: true },
      { R: 8, closed: true },
      { R: 12, closed: true },
      { R: 24, closed: true },
    ],
  },
];

export function getCanvasLogicalHeight(topology: CircuitTopology, branchCount: number): number {
  if (topology === 'single') return 325;
  if (branchCount <= 2) return 340;
  if (branchCount === 3) return 445;
  return 550;
}
