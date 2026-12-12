import {
  SUBSCRIPT_DIGITS,
  getCanvasLogicalHeight,
  type CircuitTopology,
  type OhmValues,
  type SwitchHitbox,
  type SwitchId,
  type VisualStyle,
} from '../types/ohm';

export interface CircuitAnimState {
  phaseMain: number;
  branchPhases: number[];
  /** Genormaliseerde voortgang [0, 1) van de dikkere stroomsterkte-stip(pen) van + naar − */
  tracerProgress: number;
}

export const LOGICAL_W = 740;

const SINGLE_COORDS = {
  left: 135,
  right: LOGICAL_W - 125,
  top: 78,
  bottom: 258,
  switchX: 290,
};

const PARALLEL_COORDS = {
  left: 112,
  splitX: 248,
  joinX: LOGICAL_W - 82,
  topY: 74,
  rowGap: 108,
  mainSwitchX: 182,
  branchSwitchX: 300,
};

function getParallelBranchYs(branchCount: number): number[] {
  const ys: number[] = [];
  for (let i = 0; i < branchCount; i++) {
    ys.push(PARALLEL_COORDS.topY + i * PARALLEL_COORDS.rowGap);
  }
  return ys;
}

export function getCircuitSwitchHitboxes(
  topology: CircuitTopology,
  branchCount: number
): SwitchHitbox[] {
  if (topology === 'single') {
    return [
      {
        id: 'main',
        x: SINGLE_COORDS.switchX,
        y: SINGLE_COORDS.top,
        radius: 26,
        label: 'Hoofdschakelaar S',
      },
    ];
  }

  const ys = getParallelBranchYs(branchCount);
  const hitboxes: SwitchHitbox[] = [
    {
      id: 'main',
      x: PARALLEL_COORDS.mainSwitchX,
      y: PARALLEL_COORDS.topY,
      radius: 24,
      label: 'Hoofdschakelaar S',
    },
  ];

  const ids: SwitchId[] = ['branch1', 'branch2', 'branch3', 'branch4'];
  for (let i = 0; i < branchCount; i++) {
    hitboxes.push({
      id: ids[i],
      x: PARALLEL_COORDS.branchSwitchX,
      y: ys[i],
      radius: 24,
      label: `Schakelaar tak ${i + 1} (S${SUBSCRIPT_DIGITS[i]})`,
    });
  }

  return hitboxes;
}

const DIGIT_COLORS = [
  '#1e293b',
  '#78350f',
  '#dc2626',
  '#ea580c',
  '#eab308',
  '#16a34a',
  '#2563eb',
  '#7c3aed',
  '#64748b',
  '#f8fafc',
];

function getResistorBandColors(ohms: number): [string, string, string, string] {
  const clamped = Math.max(1, Math.min(99, ohms));
  const scaled = Math.round(clamped * 10);
  if (scaled < 100) {
    const d1 = Math.floor(scaled / 10);
    const d2 = scaled % 10;
    return [DIGIT_COLORS[d1], DIGIT_COLORS[d2], '#d4af37', '#d4af37'];
  }
  const rounded = Math.round(clamped);
  const d1 = Math.floor(rounded / 10);
  const d2 = rounded % 10;
  return [DIGIT_COLORS[d1], DIGIT_COLORS[d2], DIGIT_COLORS[0], '#d4af37'];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function polylineLength(points: [number, number][]): number {
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    total += Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
  }
  return total;
}

function samplePolyline(points: [number, number][], t: number): [number, number] {
  const clampedT = Math.max(0, Math.min(1, t));
  let totalLen = 0;
  const lengths: number[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const len = Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
    lengths.push(len);
    totalLen += len;
  }
  if (totalLen <= 0) return points[0];

  let target = clampedT * totalLen;
  for (let i = 0; i < lengths.length; i++) {
    if (target <= lengths[i] || i === lengths.length - 1) {
      const segT = lengths[i] > 0 ? target / lengths[i] : 0;
      return [
        points[i][0] + (points[i + 1][0] - points[i][0]) * segT,
        points[i][1] + (points[i + 1][1] - points[i][1]) * segT,
      ];
    }
    target -= lengths[i];
  }
  return points[points.length - 1];
}

function drawCurrentTracerDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  accentColor: string,
  dotRadius: number,
  canvasW: number,
  preferBelow = false
) {
  ctx.save();

  // Egaal gekleurde stip zonder zwarte rand
  ctx.beginPath();
  ctx.arc(x, y, dotRadius, 0, Math.PI * 2);
  ctx.fillStyle = accentColor;
  ctx.fill();

  // Compact zwevend stroomsterkte-label
  ctx.font = "700 9.5px 'JetBrains Mono', monospace";
  const textW = ctx.measureText(label).width;
  const boxW = textW + 9;
  const boxH = 16;

  let bx = x - boxW / 2;
  bx = Math.max(8, Math.min(canvasW - boxW - 8, bx));

  const placeBelow = preferBelow || y < 38;
  const by = placeBelow ? y + dotRadius + 5 : y - dotRadius - boxH - 5;

  ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
  drawRoundedRect(ctx, bx, by, boxW, boxH, 4);
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, bx + boxW / 2, by + boxH / 2 + 0.5);

  ctx.restore();
}

function drawJunctionPulse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  progress: number,
  color: string
) {
  if (progress <= 0 || progress >= 1) return;
  ctx.save();
  const radius = 6 + progress * 22;
  ctx.strokeStyle = color;
  ctx.globalAlpha = (1 - progress) * 0.85;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawIecBattery(ctx: CanvasRenderingContext2D, x: number, y: number, U: number) {
  ctx.save();
  ctx.fillStyle = '#020617';
  ctx.fillRect(x - 24, y - 22, 48, 44);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x - 22, y - 9);
  ctx.lineTo(x + 22, y - 9);
  ctx.stroke();

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 11, y + 9);
  ctx.lineTo(x + 11, y + 9);
  ctx.stroke();

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y - 24);
  ctx.lineTo(x, y - 9);
  ctx.moveTo(x, y + 9);
  ctx.lineTo(x, y + 24);
  ctx.stroke();

  ctx.fillStyle = '#f87171';
  ctx.font = "700 13px 'JetBrains Mono', monospace";
  ctx.textAlign = 'left';
  ctx.fillText('+', x + 16, y - 14);
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('−', x + 16, y + 22);

  ctx.fillStyle = '#38bdf8';
  ctx.font = "700 12px 'JetBrains Mono', monospace";
  ctx.textAlign = 'right';
  ctx.fillText(`${U.toFixed(1)} V`, x - 28, y + 4);
  ctx.fillStyle = '#94a3b8';
  ctx.font = "600 10px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText('U', x - 28, y - 11);
  ctx.restore();
}

function drawRealisticPowerSupply(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  U: number
) {
  ctx.save();
  const w = 78;
  const h = 92;
  const left = x - w / 2;
  const top = y - h / 2;

  const bodyGrad = ctx.createLinearGradient(left, top, left + w, top + h);
  bodyGrad.addColorStop(0, '#334155');
  bodyGrad.addColorStop(0.5, '#1e293b');
  bodyGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = bodyGrad;
  drawRoundedRect(ctx, left, top, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = "700 8px 'Plus Jakarta Sans', sans-serif";
  ctx.textAlign = 'center';
  ctx.fillText('DC VOEDING', x, top + 13);

  ctx.fillStyle = '#020617';
  drawRoundedRect(ctx, left + 8, top + 19, w - 16, 26, 4);
  ctx.fill();
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.font = "700 13px 'JetBrains Mono', monospace";
  ctx.textAlign = 'center';
  ctx.fillText(`${U.toFixed(1)}V`, x, top + 37);

  ctx.beginPath();
  ctx.arc(left + 21, top + 66, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const angle = -2.2 + (U / 24) * 4.4;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(left + 21, top + 66);
  ctx.lineTo(left + 21 + Math.cos(angle) * 6, top + 66 + Math.sin(angle) * 6);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, top + 2, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#dc2626';
  ctx.fill();
  ctx.strokeStyle = '#fca5a5';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#f87171';
  ctx.font = "700 11px 'JetBrains Mono', monospace";
  ctx.textAlign = 'left';
  ctx.fillText('+', x + 10, top + 7);

  ctx.beginPath();
  ctx.arc(x, top + h - 2, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('−', x + 10, top + h - 1);

  ctx.fillStyle = U > 0 ? '#22c55e' : '#475569';
  ctx.beginPath();
  ctx.arc(left + w - 18, top + 66, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawResistorVoltageBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  voltageLabel: string,
  voltage: number,
  align: 'center' | 'left'
) {
  ctx.save();
  const text = `${voltageLabel} = ${voltage.toFixed(1)} V`;
  ctx.font = "700 10px 'JetBrains Mono', monospace";
  const textW = ctx.measureText(text).width;
  const boxW = textW + 10;
  const boxH = 17;
  const bx = align === 'center' ? x - boxW / 2 : x;
  const by = y;
  const hasVoltage = voltage > 0.01;

  ctx.fillStyle = hasVoltage ? 'rgba(14, 116, 144, 0.24)' : 'rgba(30, 41, 59, 0.65)';
  drawRoundedRect(ctx, bx, by, boxW, boxH, 4);
  ctx.fill();
  ctx.strokeStyle = hasVoltage ? 'rgba(56, 189, 248, 0.7)' : 'rgba(100, 116, 139, 0.45)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.fillStyle = hasVoltage ? '#7dd3fc' : '#94a3b8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + boxW / 2, by + boxH / 2 + 0.5);
  ctx.restore();
}

function drawIecResistor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ohms: number,
  label: string,
  orientation: 'horizontal' | 'vertical',
  voltage: number,
  voltageLabel: string
) {
  ctx.save();
  const rw = orientation === 'horizontal' ? 54 : 22;
  const rh = orientation === 'horizontal' ? 20 : 54;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x - rw / 2, y - rh / 2, rw, rh);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(x - rw / 2, y - rh / 2, rw, rh);

  ctx.font = "700 10.5px 'JetBrains Mono', monospace";
  ctx.fillStyle = '#93c5fd';
  if (orientation === 'horizontal') {
    ctx.textAlign = 'center';
    ctx.fillText(`${label} = ${ohms.toFixed(1)} Ω`, x, y + rh / 2 + 14);
    drawResistorVoltageBadge(ctx, x, y + rh / 2 + 21, voltageLabel, voltage, 'center');
  } else {
    ctx.textAlign = 'left';
    ctx.fillText(`${label} = ${ohms.toFixed(1)} Ω`, x + rw / 2 + 8, y - 5);
    drawResistorVoltageBadge(ctx, x + rw / 2 + 8, y + 3, voltageLabel, voltage, 'left');
  }
  ctx.restore();
}

function drawRealisticResistor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ohms: number,
  label: string,
  orientation: 'horizontal' | 'vertical',
  voltage: number,
  voltageLabel: string
) {
  ctx.save();
  ctx.translate(x, y);
  if (orientation === 'vertical') {
    ctx.rotate(Math.PI / 2);
  }

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.lineTo(34, 0);
  ctx.stroke();

  const bodyGrad = ctx.createLinearGradient(0, -9.5, 0, 9.5);
  bodyGrad.addColorStop(0, '#fef3c7');
  bodyGrad.addColorStop(0.28, '#fde68a');
  bodyGrad.addColorStop(0.75, '#d97706');
  bodyGrad.addColorStop(1, '#78350f');
  ctx.fillStyle = bodyGrad;

  drawRoundedRect(ctx, -25, -9.5, 11, 19, 4);
  ctx.fill();
  drawRoundedRect(ctx, 14, -9.5, 11, 19, 4);
  ctx.fill();
  ctx.fillRect(-16, -7.5, 32, 15);

  ctx.strokeStyle = 'rgba(120, 53, 15, 0.65)';
  ctx.lineWidth = 1;
  drawRoundedRect(ctx, -25, -9.5, 50, 19, 5);
  ctx.stroke();

  const bands = getResistorBandColors(ohms);
  const bandX = [-17, -7, 3, 15];
  bands.forEach((color, idx) => {
    ctx.fillStyle = color;
    ctx.fillRect(
      bandX[idx],
      idx === 0 || idx === 3 ? -9 : -7.5,
      4.4,
      idx === 0 || idx === 3 ? 18 : 15
    );
  });

  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fillRect(-22, -6.5, 44, 3);

  ctx.restore();

  ctx.save();
  ctx.font = "700 10.5px 'JetBrains Mono', monospace";
  ctx.fillStyle = '#93c5fd';
  if (orientation === 'horizontal') {
    ctx.textAlign = 'center';
    ctx.fillText(`${label} = ${ohms.toFixed(1)} Ω`, x, y + 23);
    drawResistorVoltageBadge(ctx, x, y + 30, voltageLabel, voltage, 'center');
  } else {
    ctx.textAlign = 'left';
    ctx.fillText(`${label} = ${ohms.toFixed(1)} Ω`, x + 18, y - 5);
    drawResistorVoltageBadge(ctx, x + 18, y + 3, voltageLabel, voltage, 'left');
  }
  ctx.restore();
}

function drawIecVoltmeter(ctx: CanvasRenderingContext2D, x: number, y: number, U: number) {
  ctx.save();
  const r = 14.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.font = "800 12.5px 'JetBrains Mono', monospace";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('V', x, y + 0.5);

  ctx.textBaseline = 'alphabetic';
  ctx.font = "700 10px 'JetBrains Mono', monospace";
  ctx.textAlign = 'left';
  ctx.fillText(`U = ${U.toFixed(1)} V`, x + r + 7, y + 4);
  ctx.restore();
}

function drawRealisticVoltmeter(ctx: CanvasRenderingContext2D, x: number, y: number, U: number) {
  ctx.save();
  const r = 17;

  const bezelGrad = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  bezelGrad.addColorStop(0, '#cbd5e1');
  bezelGrad.addColorStop(0.5, '#475569');
  bezelGrad.addColorStop(1, '#1e293b');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = bezelGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x, y, r - 3, 0, Math.PI * 2);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x, y + 3, r - 6, Math.PI * 1.15, Math.PI * 1.85);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = "800 8.5px 'JetBrains Mono', monospace";
  ctx.textAlign = 'center';
  ctx.fillText('V', x, y + 9.5);

  const ratio = Math.min(1, Math.max(0, U / 24));
  const needleAngle = Math.PI * 1.15 + ratio * (Math.PI * 0.7);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y + 3);
  ctx.lineTo(x + Math.cos(needleAngle) * (r - 6), y + 3 + Math.sin(needleAngle) * (r - 6));
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, y + 3, 2, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();

  ctx.font = "700 10px 'JetBrains Mono', monospace";
  ctx.fillStyle = '#7dd3fc';
  ctx.textAlign = 'left';
  ctx.fillText(`U = ${U.toFixed(1)} V`, x + r + 7, y + 4);
  ctx.restore();
}

function drawSwitch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  closed: boolean,
  style: VisualStyle,
  name: string,
  hovered: boolean
) {
  ctx.save();

  if (hovered) {
    ctx.fillStyle = 'rgba(59, 130, 246, 0.2)';
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 1.6;
    drawRoundedRect(ctx, x - 23, y - 21, 46, 40, 8);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = '#020617';
    drawRoundedRect(ctx, x - 19, y - 17, 38, 33, 6);
    ctx.fill();
    ctx.setLineDash([2, 3]);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.fillStyle = style === 'realistic' ? '#fbbf24' : '#e2e8f0';
  ctx.beginPath();
  ctx.arc(x - 13, y, 3.1, 0, Math.PI * 2);
  ctx.arc(x + 13, y, 3.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = style === 'realistic' ? '#f59e0b' : closed ? '#f8fafc' : '#fca5a5';
  ctx.lineWidth = style === 'realistic' ? 3.1 : 2.3;
  ctx.beginPath();
  ctx.moveTo(x - 13, y);
  if (closed) {
    ctx.lineTo(x + 13, y);
  } else {
    ctx.lineTo(x + 9, y - 13);
  }
  ctx.stroke();

  if (style === 'realistic') {
    const hx = closed ? x + 9 : x + 7;
    const hy = closed ? y - 3 : y - 13;
    ctx.fillStyle = closed ? '#22c55e' : '#ef4444';
    ctx.beginPath();
    ctx.arc(hx, hy, 3.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = closed ? '#86efac' : '#fca5a5';
  ctx.font = "700 9.5px 'Plus Jakarta Sans', sans-serif";
  ctx.textAlign = 'center';
  ctx.fillText(`${name} ${closed ? 'aan' : 'uit'}`, x, y + 15);
  ctx.restore();
}

function drawJunctionDot(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 4.8, 0, Math.PI * 2);
  ctx.fillStyle = '#e2e8f0';
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawParticlesAlongSegments(
  ctx: CanvasRenderingContext2D,
  points: [number, number][],
  phase: number,
  spacing: number,
  color: string,
  active: boolean
) {
  if (!active || points.length < 2) return;
  const segments: { x1: number; y1: number; x2: number; y2: number; len: number }[] = [];
  let totalLen = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];
    const len = Math.hypot(x2 - x1, y2 - y1);
    segments.push({ x1, y1, x2, y2, len });
    totalLen += len;
  }
  if (totalLen <= 0) return;

  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.52;
  const offset = ((phase % spacing) + spacing) % spacing;
  for (let d = offset; d < totalLen; d += spacing) {
    let rem = d;
    for (const seg of segments) {
      if (rem <= seg.len) {
        const t = rem / seg.len;
        const px = seg.x1 + (seg.x2 - seg.x1) * t;
        const py = seg.y1 + (seg.y2 - seg.y1) * t;
        ctx.beginPath();
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      rem -= seg.len;
    }
  }
  ctx.restore();
}

function drawWirePath(
  ctx: CanvasRenderingContext2D,
  points: [number, number][],
  style: VisualStyle,
  polarity: 'positive' | 'negative' | 'neutral'
) {
  if (points.length < 2) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i][0], points[i][1]);
  }

  if (style === 'realistic') {
    ctx.strokeStyle =
      polarity === 'positive' ? '#991b1b' : polarity === 'negative' ? '#334155' : '#475569';
    ctx.lineWidth = 6.5;
    ctx.stroke();

    ctx.strokeStyle =
      polarity === 'positive' ? '#ef4444' : polarity === 'negative' ? '#64748b' : '#94a3b8';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCircuitScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  values: OhmValues,
  style: VisualStyle,
  anim: CircuitAnimState,
  dtScale: number,
  animSpeed: number,
  isPaused: boolean,
  reducedMotion: boolean,
  hoveredSwitch: SwitchId | null
) {
  ctx.clearRect(0, 0, w, h);

  if (style === 'symbols') {
    ctx.save();
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.22)';
    ctx.lineWidth = 1;
    for (let gx = 20; gx < w; gx += 28) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = 20; gy < h; gy += 28) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }
    ctx.restore();
  }

  const effectiveSpeed = isPaused || reducedMotion ? 0 : animSpeed;

  if (values.topology === 'single') {
    drawSingleCircuit(ctx, w, values, style, anim, dtScale, effectiveSpeed, hoveredSwitch);
  } else {
    drawParallelCircuit(ctx, w, values, style, anim, dtScale, effectiveSpeed, hoveredSwitch);
  }
}

function getSeriesResistorPlacements(
  count: number,
  top: number,
  bottom: number,
  right: number,
  midY: number
): { x: number; y: number; orientation: 'horizontal' | 'vertical' }[] {
  if (count <= 1) {
    return [{ x: right, y: midY, orientation: 'vertical' }];
  }
  if (count === 2) {
    return [
      { x: 465, y: top, orientation: 'horizontal' },
      { x: right, y: midY, orientation: 'vertical' },
    ];
  }
  if (count === 3) {
    return [
      { x: 465, y: top, orientation: 'horizontal' },
      { x: right, y: midY, orientation: 'vertical' },
      { x: 445, y: bottom, orientation: 'horizontal' },
    ];
  }
  return [
    { x: 465, y: top, orientation: 'horizontal' },
    { x: right, y: midY, orientation: 'vertical' },
    { x: 520, y: bottom, orientation: 'horizontal' },
    { x: 355, y: bottom, orientation: 'horizontal' },
  ];
}

function drawSingleCircuit(
  ctx: CanvasRenderingContext2D,
  w: number,
  values: OhmValues,
  style: VisualStyle,
  anim: CircuitAnimState,
  dtScale: number,
  effectiveSpeed: number,
  hoveredSwitch: SwitchId | null
) {
  const { left, right, top, bottom, switchX } = SINGLE_COORDS;
  const midY = (top + bottom) / 2;

  drawWirePath(
    ctx,
    [
      [left, midY],
      [left, top],
      [right, top],
      [right, midY],
    ],
    style,
    values.mainSwitchClosed ? 'positive' : 'neutral'
  );
  drawWirePath(
    ctx,
    [
      [right, midY],
      [right, bottom],
      [left, bottom],
      [left, midY],
    ],
    style,
    'negative'
  );

  const vmX = left + 82;
  drawWirePath(
    ctx,
    [
      [left, top],
      [vmX, top],
      [vmX, bottom],
      [left, bottom],
    ],
    'symbols',
    'neutral'
  );

  const particleStep = Math.min(7.5, values.Itot * 1.45) * dtScale * effectiveSpeed;
  anim.phaseMain = (anim.phaseMain + particleStep * 1.4) % 10000;

  const fullPath: [number, number][] = [
    [left, midY - 26],
    [left, top],
    [right, top],
    [right, bottom],
    [left, bottom],
    [left, midY + 26],
  ];

  drawParticlesAlongSegments(ctx, fullPath, anim.phaseMain, 48, '#fca5a5', values.Itot > 0.01);

  drawJunctionDot(ctx, vmX, top);
  drawJunctionDot(ctx, vmX, bottom);

  if (style === 'symbols') {
    drawIecBattery(ctx, left, midY, values.U);
    drawIecVoltmeter(ctx, vmX, midY, values.U);
  } else {
    drawRealisticPowerSupply(ctx, left, midY, values.U);
    drawRealisticVoltmeter(ctx, vmX, midY, values.U);
  }

  drawSwitch(ctx, switchX, top, values.mainSwitchClosed, style, 'S', hoveredSwitch === 'main');

  const placements = getSeriesResistorPlacements(values.branches.length, top, bottom, right, midY);
  values.branches.forEach((branch, idx) => {
    const pos = placements[idx];
    if (!pos) return;
    const sub = SUBSCRIPT_DIGITS[idx];
    if (style === 'symbols') {
      drawIecResistor(ctx, pos.x, pos.y, branch.R, `R${sub}`, pos.orientation, branch.U, `U${sub}`);
    } else {
      drawRealisticResistor(
        ctx,
        pos.x,
        pos.y,
        branch.R,
        `R${sub}`,
        pos.orientation,
        branch.U,
        `U${sub}`
      );
    }
  });

  // Rode dikke stip voor totale stroomsterkte I (constante snelheid van + naar −)
  if (values.Itot > 0.01) {
    const pxPerFrame = (2.6 + Math.min(8.5, values.Itot * 1.5)) * dtScale * effectiveSpeed;
    const totalDist = polylineLength(fullPath);
    anim.tracerProgress = (anim.tracerProgress + pxPerFrame / Math.max(1, totalDist)) % 1;
    const [tx, ty] = samplePolyline(fullPath, anim.tracerProgress);
    drawCurrentTracerDot(
      ctx,
      tx,
      ty,
      `I = ${values.Itot.toFixed(2)} A`,
      '#ef4444',
      5.5,
      w,
      false
    );
  }
}

function drawParallelCircuit(
  ctx: CanvasRenderingContext2D,
  w: number,
  values: OhmValues,
  style: VisualStyle,
  anim: CircuitAnimState,
  dtScale: number,
  effectiveSpeed: number,
  hoveredSwitch: SwitchId | null
) {
  const { left, splitX, joinX, topY, mainSwitchX, branchSwitchX } = PARALLEL_COORDS;
  const branchCount = values.branches.length;
  const ys = getParallelBranchYs(branchCount);
  const firstY = ys[0];
  const lastY = ys[ys.length - 1];
  const logicalH = getCanvasLogicalHeight('parallel', branchCount);
  const returnY = logicalH - 46;
  const sourceY = (firstY + returnY) / 2;

  // Hoofdtak aanvoer (+) en retour (−)
  drawWirePath(
    ctx,
    [
      [left, sourceY],
      [left, firstY],
      [splitX, firstY],
    ],
    style,
    values.mainSwitchClosed ? 'positive' : 'neutral'
  );
  drawWirePath(
    ctx,
    [
      [joinX, lastY],
      [joinX, returnY],
      [left, returnY],
      [left, sourceY],
    ],
    style,
    'negative'
  );

  drawWirePath(
    ctx,
    [
      [splitX, firstY],
      [splitX, lastY],
    ],
    style,
    values.mainSwitchClosed ? 'positive' : 'neutral'
  );
  drawWirePath(
    ctx,
    [
      [joinX, firstY],
      [joinX, lastY],
    ],
    style,
    'negative'
  );

  values.branches.forEach((branch, idx) => {
    const by = ys[idx];
    drawWirePath(
      ctx,
      [
        [splitX, by],
        [joinX, by],
      ],
      style,
      values.mainSwitchClosed && branch.closed ? 'positive' : 'neutral'
    );
  });

  const activeIndices: number[] = [];
  values.branches.forEach((b, idx) => {
    if (b.I > 0.01) activeIndices.push(idx);
  });

  const firstActiveIdx = activeIndices.length > 0 ? activeIndices[0] : 0;
  const lastActiveIdx =
    activeIndices.length > 0 ? activeIndices[activeIndices.length - 1] : branchCount - 1;

  // Volledig pad voor elke tak vanaf de pluspool (+) naar de minpool (−)
  // Elke tak heeft exact dezelfde totale lengte!
  const fullBranchPaths: [number, number][][] = values.branches.map((_, idx) => {
    const by = ys[idx];
    const raw: [number, number][] = [
      [left, sourceY - 26],
      [left, firstY],
      [splitX, firstY],
      [splitX, by],
      [joinX, by],
      [joinX, lastY],
      [joinX, returnY],
      [left, returnY],
      [left, sourceY + 26],
    ];
    return raw.filter(
      (pt, i) => i === 0 || pt[0] !== raw[i - 1][0] || pt[1] !== raw[i - 1][1]
    );
  });

  // Achtergronddeeltjes: alleen op werkelijk stroomvoerende draadsegmenten
  const mainStep = Math.min(8.5, values.Itot * 1.1) * dtScale * effectiveSpeed;
  anim.phaseMain = (anim.phaseMain + mainStep * 1.4) % 10000;

  const activeFeedPath: [number, number][] = [
    [left, sourceY - 26],
    [left, firstY],
    [splitX, firstY],
  ];
  if (firstActiveIdx > 0) {
    activeFeedPath.push([splitX, ys[firstActiveIdx]]);
  }

  const activeReturnPath: [number, number][] = [];
  if (lastActiveIdx < branchCount - 1) {
    activeReturnPath.push([joinX, ys[lastActiveIdx]]);
  }
  activeReturnPath.push(
    [joinX, lastY],
    [joinX, returnY],
    [left, returnY],
    [left, sourceY + 26]
  );

  drawParticlesAlongSegments(
    ctx,
    activeFeedPath,
    anim.phaseMain,
    42,
    '#fca5a5',
    values.Itot > 0.01
  );
  drawParticlesAlongSegments(
    ctx,
    activeReturnPath,
    anim.phaseMain,
    42,
    '#fca5a5',
    values.Itot > 0.01
  );

  // Deeltjes langs de tussenliggende verticale railsegmenten tussen eerste en laatste actieve tak
  if (activeIndices.length > 1) {
    drawParticlesAlongSegments(
      ctx,
      [
        [splitX, ys[firstActiveIdx]],
        [splitX, ys[lastActiveIdx]],
      ],
      anim.phaseMain,
      44,
      '#cbd5e1',
      true
    );
    drawParticlesAlongSegments(
      ctx,
      [
        [joinX, ys[firstActiveIdx]],
        [joinX, ys[lastActiveIdx]],
      ],
      anim.phaseMain,
      44,
      '#cbd5e1',
      true
    );
  }

  values.branches.forEach((branch, idx) => {
    const by = ys[idx];
    const bStep = Math.min(7.5, branch.I * 1.35) * dtScale * effectiveSpeed;
    anim.branchPhases[idx] = ((anim.branchPhases[idx] ?? 0) + bStep * 1.4) % 10000;

    drawParticlesAlongSegments(
      ctx,
      [
        [splitX, by],
        [joinX, by],
      ],
      anim.branchPhases[idx],
      48,
      branch.color,
      branch.I > 0.01
    );
  });

  for (let i = 0; i < branchCount; i++) {
    if (i < branchCount - 1) drawJunctionDot(ctx, splitX, ys[i]);
    if (i > 0) drawJunctionDot(ctx, joinX, ys[i]);
  }
  drawJunctionDot(ctx, splitX, firstY);
  drawJunctionDot(ctx, joinX, lastY);

  if (style === 'symbols') {
    drawIecBattery(ctx, left, sourceY, values.U);
  } else {
    drawRealisticPowerSupply(ctx, left, sourceY, values.U);
  }

  drawSwitch(
    ctx,
    mainSwitchX,
    topY,
    values.mainSwitchClosed,
    style,
    'S',
    hoveredSwitch === 'main'
  );

  // Weerstanden gecentreerd op elke tak (zonder lampjes)
  const resX = 486;

  values.branches.forEach((branch, idx) => {
    const by = ys[idx];
    const sub = SUBSCRIPT_DIGITS[idx];

    drawSwitch(
      ctx,
      branchSwitchX,
      by,
      branch.closed,
      style,
      `S${sub}`,
      hoveredSwitch === branch.switchId
    );

    if (style === 'symbols') {
      drawIecResistor(ctx, resX, by, branch.R, `R${sub}`, 'horizontal', branch.U, `U${sub}`);
    } else {
      drawRealisticResistor(
        ctx,
        resX,
        by,
        branch.R,
        `R${sub}`,
        'horizontal',
        branch.U,
        `U${sub}`
      );
    }

    ctx.save();
    ctx.fillStyle = branch.color;
    ctx.font = "600 10px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = 'right';
    ctx.fillText(`Tak ${idx + 1}`, splitX - 10, by - 10);
    ctx.restore();
  });

  // Kirchhoff-groepering van stippen op exact dezelfde draadpositie:
  // - Als alle actieve takken nog/weer samen op dezelfde draad zitten -> één rode stip I_tot
  // - Als een deel van de takken samen een verticale rail deelt -> één deelstroom-stip (bijv. I₂+I₃)
  // - Op een eigen horizontale tak -> losse takstip (bijv. I₁, I₂, I₃)
  if (values.Itot > 0.01 && activeIndices.length > 0) {
    const totalDist = Math.max(1, polylineLength(fullBranchPaths[0]));
    const pxPerFrame = (2.6 + Math.min(8.5, values.Itot * 0.95)) * dtScale * effectiveSpeed;
    anim.tracerProgress = (anim.tracerProgress + pxPerFrame / totalDist) % 1;

    const dist = anim.tracerProgress * totalDist;
    const hasSplit = activeIndices.length > 1;

    // Puls op het werkelijke eerste splitsingspunt en laatste verzamelpunt
    if (hasSplit) {
      const distFirstSplit = polylineLength(activeFeedPath);
      const distLastJoin =
        distFirstSplit + (joinX - splitX) + (ys[lastActiveIdx] - ys[firstActiveIdx]);

      const splitWindow = 46;
      if (dist >= distFirstSplit && dist < distFirstSplit + splitWindow) {
        drawJunctionPulse(
          ctx,
          splitX,
          ys[firstActiveIdx],
          (dist - distFirstSplit) / splitWindow,
          '#ef4444'
        );
      }
      if (dist >= distLastJoin && dist < distLastJoin + splitWindow) {
        drawJunctionPulse(
          ctx,
          joinX,
          ys[lastActiveIdx],
          (dist - distLastJoin) / splitWindow,
          '#ef4444'
        );
      }
    }

    // Verzamel posities van alle actieve takken en groepeer overlappende stippen
    interface DotGroup {
      x: number;
      y: number;
      indices: number[];
      currentSum: number;
    }

    const groups: DotGroup[] = [];
    for (const idx of activeIndices) {
      const [px, py] = samplePolyline(fullBranchPaths[idx], anim.tracerProgress);
      const existing = groups.find((g) => Math.hypot(g.x - px, g.y - py) < 2);
      if (existing) {
        existing.indices.push(idx);
        existing.currentSum += values.branches[idx].I;
      } else {
        groups.push({
          x: px,
          y: py,
          indices: [idx],
          currentSum: values.branches[idx].I,
        });
      }
    }

    for (const group of groups) {
      const isTotal = group.indices.length === activeIndices.length;
      if (isTotal) {
        drawCurrentTracerDot(
          ctx,
          group.x,
          group.y,
          `I_tot = ${group.currentSum.toFixed(2)} A`,
          '#ef4444',
          6,
          w,
          group.y > returnY - 12
        );
      } else if (group.indices.length > 1) {
        const names = group.indices.map((i) => `I${SUBSCRIPT_DIGITS[i]}`).join('+');
        drawCurrentTracerDot(
          ctx,
          group.x,
          group.y,
          `${names} = ${group.currentSum.toFixed(2)} A`,
          '#f59e0b',
          5.5,
          w,
          false
        );
      } else {
        const idx = group.indices[0];
        const branch = values.branches[idx];
        const sub = SUBSCRIPT_DIGITS[idx];
        const dotR = 4.5 + (branch.I / values.Itot) * 1.5;
        drawCurrentTracerDot(
          ctx,
          group.x,
          group.y,
          `I${sub} = ${branch.I.toFixed(2)} A`,
          branch.color,
          dotR,
          w,
          false
        );
      }
    }
  }
}
