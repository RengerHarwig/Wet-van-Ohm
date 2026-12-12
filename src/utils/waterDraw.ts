import {
  SUBSCRIPT_DIGITS,
  getCanvasLogicalHeight,
  type CircuitTopology,
  type OhmValues,
  type SwitchHitbox,
  type SwitchId,
  type VisualStyle,
} from '../types/ohm';

export interface WaterAnimState {
  phaseMain: number;
  branchPhases: number[];
  impellerAngle: number;
  tracerProgress: number;
}

const LOGICAL_W = 740;

const SINGLE_WATER = {
  left: 112,
  right: LOGICAL_W - 88,
  top: 78,
  bottom: 256,
  valveX: 255,
};

const PARALLEL_WATER = {
  left: 102,
  splitX: 222,
  joinX: LOGICAL_W - 76,
  topY: 74,
  rowGap: 108,
  mainValveX: 162,
  branchValveX: 274,
};

function getWaterBranchYs(branchCount: number): number[] {
  const ys: number[] = [];
  for (let i = 0; i < branchCount; i++) {
    ys.push(PARALLEL_WATER.topY + i * PARALLEL_WATER.rowGap);
  }
  return ys;
}

export function getWaterSwitchHitboxes(
  topology: CircuitTopology,
  branchCount: number
): SwitchHitbox[] {
  if (topology === 'single') {
    return [
      {
        id: 'main',
        x: SINGLE_WATER.valveX,
        y: SINGLE_WATER.top,
        radius: 26,
        label: 'Hoofdkraan S',
      },
    ];
  }

  const ys = getWaterBranchYs(branchCount);
  const hitboxes: SwitchHitbox[] = [
    {
      id: 'main',
      x: PARALLEL_WATER.mainValveX,
      y: PARALLEL_WATER.topY,
      radius: 23,
      label: 'Hoofdkraan S',
    },
  ];
  const ids: SwitchId[] = ['branch1', 'branch2', 'branch3', 'branch4'];
  for (let i = 0; i < branchCount; i++) {
    hitboxes.push({
      id: ids[i],
      x: PARALLEL_WATER.branchValveX,
      y: ys[i],
      radius: 23,
      label: `Kraan tak ${i + 1} (S${SUBSCRIPT_DIGITS[i]})`,
    });
  }
  return hitboxes;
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

function drawPipePolyline(
  ctx: CanvasRenderingContext2D,
  points: [number, number][],
  pipeWidth: number,
  style: VisualStyle,
  active: boolean
) {
  if (points.length < 2) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i][0], points[i][1]);
    }
  };

  trace();
  ctx.strokeStyle = style === 'realistic' ? '#64748b' : '#475569';
  ctx.lineWidth = pipeWidth + 4;
  ctx.stroke();

  trace();
  ctx.strokeStyle = active
    ? style === 'realistic'
      ? '#0c4a6e'
      : '#0f172a'
    : '#09111f';
  ctx.lineWidth = pipeWidth;
  ctx.stroke();

  if (style === 'realistic') {
    trace();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.16)';
    ctx.lineWidth = Math.max(2, pipeWidth * 0.22);
    ctx.stroke();
  }

  ctx.restore();
}

function drawWaterFlowPulses(
  ctx: CanvasRenderingContext2D,
  points: [number, number][],
  phase: number,
  spacing: number,
  style: VisualStyle,
  color: string,
  active: boolean
) {
  if (!active || points.length < 2) return;
  const segments: { x1: number; y1: number; x2: number; y2: number; len: number; angle: number }[] =
    [];
  let totalLen = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];
    const len = Math.hypot(x2 - x1, y2 - y1);
    segments.push({ x1, y1, x2, y2, len, angle: Math.atan2(y2 - y1, x2 - x1) });
    totalLen += len;
  }
  if (totalLen <= 0) return;

  ctx.save();
  const offset = ((phase % spacing) + spacing) % spacing;
  for (let d = offset; d < totalLen; d += spacing) {
    let rem = d;
    for (const seg of segments) {
      if (rem <= seg.len) {
        const t = rem / seg.len;
        const px = seg.x1 + (seg.x2 - seg.x1) * t;
        const py = seg.y1 + (seg.y2 - seg.y1) * t;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(seg.angle);

        if (style === 'realistic') {
          ctx.fillStyle = color;
          ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.roundRect(-7, -3.5, 14, 7, 3.5);
          ctx.fill();
        } else {
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(-6, 0);
          ctx.lineTo(6, 0);
          ctx.moveTo(2, -3.5);
          ctx.lineTo(6, 0);
          ctx.lineTo(2, 3.5);
          ctx.stroke();
        }

        ctx.restore();
        break;
      }
      rem -= seg.len;
    }
  }
  ctx.restore();
}

function drawConstriction(
  ctx: CanvasRenderingContext2D,
  cx: number,
  yMid: number,
  pipeH: number,
  R: number,
  style: VisualStyle,
  label: string,
  pressureDrop: number,
  pressureLabel: string
) {
  ctx.save();
  const halfH = pipeH / 2;
  const throatH = Math.max(5, pipeH - 4 - R * 0.72);

  ctx.fillStyle = style === 'realistic' ? '#b45309' : '#1e293b';
  ctx.strokeStyle = style === 'realistic' ? '#f59e0b' : '#94a3b8';
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  ctx.moveTo(cx - 34, yMid - halfH - 1);
  ctx.lineTo(cx + 34, yMid - halfH - 1);
  ctx.lineTo(cx + 14, yMid - throatH / 2);
  ctx.lineTo(cx - 14, yMid - throatH / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - 34, yMid + halfH + 1);
  ctx.lineTo(cx + 34, yMid + halfH + 1);
  ctx.lineTo(cx + 14, yMid + throatH / 2);
  ctx.lineTo(cx - 14, yMid + throatH / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#93c5fd';
  ctx.font = "700 10.5px 'JetBrains Mono', monospace";
  ctx.textAlign = 'center';
  ctx.fillText(`${label} = ${R.toFixed(1)} Ω`, cx, yMid + halfH + 15);

  const pText = `${pressureLabel} = ${pressureDrop.toFixed(1)} bar`;
  ctx.font = "700 10px 'JetBrains Mono', monospace";
  const textW = ctx.measureText(pText).width;
  const boxW = textW + 10;
  const boxH = 17;
  const bx = cx - boxW / 2;
  const by = yMid + halfH + 21;
  const hasPressure = pressureDrop > 0.01;

  ctx.fillStyle = hasPressure ? 'rgba(14, 116, 144, 0.24)' : 'rgba(30, 41, 59, 0.65)';
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 4);
  ctx.fill();
  ctx.strokeStyle = hasPressure ? 'rgba(56, 189, 248, 0.7)' : 'rgba(100, 116, 139, 0.45)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.fillStyle = hasPressure ? '#7dd3fc' : '#94a3b8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(pText, cx, by + boxH / 2 + 0.5);
  ctx.restore();
}

function drawWaterValve(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  open: boolean,
  name: string,
  hovered: boolean
) {
  ctx.save();
  if (hovered) {
    ctx.fillStyle = 'rgba(59, 130, 246, 0.22)';
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x - 19, y - 24, 38, 46, 7);
    ctx.fill();
    ctx.stroke();
  }

  ctx.strokeStyle = open ? '#22c55e' : '#ef4444';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  if (open) {
    ctx.moveTo(x - 10, y);
    ctx.lineTo(x + 10, y);
  } else {
    ctx.moveTo(x, y - 13);
    ctx.lineTo(x, y + 13);
  }
  ctx.stroke();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - 13);
  ctx.lineTo(x, y - 21);
  ctx.moveTo(x - 8, y - 21);
  ctx.lineTo(x + 8, y - 21);
  ctx.stroke();

  ctx.fillStyle = open ? '#86efac' : '#fca5a5';
  ctx.font = "700 9.5px 'Plus Jakarta Sans', sans-serif";
  ctx.textAlign = 'center';
  ctx.fillText(`${name} ${open ? 'open' : 'dicht'}`, x, y + 25);
  ctx.restore();
}

function drawPump(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  U: number,
  angle: number,
  style: VisualStyle
) {
  ctx.save();
  const r = 25;

  if (style === 'symbols') {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x - 10, y + 8);
    ctx.lineTo(x, y - 12);
    ctx.lineTo(x + 10, y + 8);
    ctx.closePath();
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
  } else {
    const housingGrad = ctx.createRadialGradient(x - 6, y - 6, 4, x, y, r + 2);
    housingGrad.addColorStop(0, '#475569');
    housingGrad.addColorStop(0.7, '#1e293b');
    housingGrad.addColorStop(1, '#0f172a');
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = housingGrad;
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x, y, r - 6, 0, Math.PI * 2);
    ctx.fillStyle = '#0c4a6e';
    ctx.fill();

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(6, -4, 14, -2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = '#f87171';
  ctx.font = "700 11px 'JetBrains Mono', monospace";
  ctx.textAlign = 'left';
  ctx.fillText('+', x + r + 5, y - 14);
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('−', x + r + 5, y + 20);

  ctx.fillStyle = '#7dd3fc';
  ctx.font = "700 11px 'JetBrains Mono', monospace";
  ctx.textAlign = 'right';
  ctx.fillText(`${U.toFixed(1)} bar`, x - r - 6, y + 4);
  ctx.fillStyle = '#94a3b8';
  ctx.font = "600 9.5px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText('Pomp', x - r - 6, y - 10);
  ctx.restore();
}

function drawWaterTracerDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  accentColor: string,
  radius: number,
  canvasW: number,
  preferBelow = false
) {
  ctx.save();

  // Egaal gekleurde stip zonder zwarte rand
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = accentColor;
  ctx.fill();

  ctx.font = "700 9.5px 'JetBrains Mono', monospace";
  const textW = ctx.measureText(label).width;
  const boxW = textW + 9;
  const boxH = 16;
  const bx = Math.max(8, Math.min(canvasW - boxW - 8, x - boxW / 2));
  const placeBelow = preferBelow || y < 38;
  const by = placeBelow ? y + radius + 5 : y - radius - boxH - 5;

  ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 4);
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

export function drawWaterScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  values: OhmValues,
  style: VisualStyle,
  anim: WaterAnimState,
  dtScale: number,
  animSpeed: number,
  isPaused: boolean,
  reducedMotion: boolean,
  hoveredSwitch: SwitchId | null
) {
  ctx.clearRect(0, 0, w, h);

  const effectiveSpeed = isPaused || reducedMotion ? 0 : animSpeed;
  const impellerSpeed = Math.min(0.24, values.U * 0.01) * dtScale * effectiveSpeed;
  if (values.Itot > 0.01) {
    anim.impellerAngle = (anim.impellerAngle + impellerSpeed) % (Math.PI * 2);
  }

  if (values.topology === 'single') {
    const { left, right, top, bottom, valveX } = SINGLE_WATER;
    const midY = (top + bottom) / 2;
    const loopPts: [number, number][] = [
      [left, midY - 25],
      [left, top],
      [right, top],
      [right, bottom],
      [left, bottom],
      [left, midY + 25],
    ];

    drawPipePolyline(ctx, [...loopPts, [left, midY - 25]], 24, style, values.mainSwitchClosed);

    const speed = Math.min(8, values.Itot * 1.9) * dtScale * effectiveSpeed;
    anim.phaseMain = (anim.phaseMain + speed) % 10000;

    drawWaterFlowPulses(ctx, loopPts, anim.phaseMain, 42, style, '#38bdf8', values.Itot > 0.01);

    const seriesCount = values.branches.length;
    const placements: { x: number; y: number }[] =
      seriesCount <= 1
        ? [{ x: 465, y: top }]
        : seriesCount === 2
          ? [
              { x: 395, y: top },
              { x: 545, y: top },
            ]
          : seriesCount === 3
            ? [
                { x: 395, y: top },
                { x: 545, y: top },
                { x: 440, y: bottom },
              ]
            : [
                { x: 395, y: top },
                { x: 545, y: top },
                { x: 515, y: bottom },
                { x: 340, y: bottom },
              ];

    values.branches.forEach((branch, idx) => {
      const pos = placements[idx];
      if (!pos) return;
      const sub = SUBSCRIPT_DIGITS[idx];
      drawConstriction(ctx, pos.x, pos.y, 24, branch.R, style, `R${sub}`, branch.U, `Δp${sub}`);
    });

    drawWaterValve(ctx, valveX, top, values.mainSwitchClosed, 'S', hoveredSwitch === 'main');
    drawPump(ctx, left, midY, values.U, anim.impellerAngle, style);

    ctx.fillStyle = '#f87171';
    ctx.font = "700 11px 'JetBrains Mono', monospace";
    ctx.textAlign = 'center';
    ctx.fillText(
      `Debiet Q = ${values.Itot.toFixed(2)} L/s`,
      (left + right) / 2,
      seriesCount >= 3 ? midY + 4 : bottom + 28
    );

    // Rode dikke stip met constante snelheid en debiet-eenheid L/s
    if (values.Itot > 0.01) {
      const pxPerFrame = (2.6 + Math.min(8.5, values.Itot * 1.5)) * dtScale * effectiveSpeed;
      const totalDist = polylineLength(loopPts);
      anim.tracerProgress = (anim.tracerProgress + pxPerFrame / Math.max(1, totalDist)) % 1;
      const [tx, ty] = samplePolyline(loopPts, anim.tracerProgress);
      drawWaterTracerDot(
        ctx,
        tx,
        ty,
        `Q = ${values.Itot.toFixed(2)} L/s`,
        '#ef4444',
        5.5,
        w,
        false
      );
    }
  } else {
    const { left, splitX, joinX, mainValveX, branchValveX } = PARALLEL_WATER;
    const branchCount = values.branches.length;
    const ys = getWaterBranchYs(branchCount);
    const firstY = ys[0];
    const lastY = ys[ys.length - 1];
    const logicalH = getCanvasLogicalHeight('parallel', branchCount);
    const returnY = logicalH - 46;
    const pumpY = (firstY + returnY) / 2;

    const feedPath: [number, number][] = [
      [left, pumpY - 25],
      [left, firstY],
      [splitX, firstY],
    ];
    const returnPath: [number, number][] = [
      [joinX, lastY],
      [joinX, returnY],
      [left, returnY],
      [left, pumpY + 25],
    ];

    drawPipePolyline(ctx, feedPath, 22, style, values.mainSwitchClosed);
    drawPipePolyline(ctx, returnPath, 22, style, values.Itot > 0.01);
    drawPipePolyline(
      ctx,
      [
        [splitX, firstY],
        [splitX, lastY],
      ],
      20,
      style,
      values.mainSwitchClosed
    );
    drawPipePolyline(
      ctx,
      [
        [joinX, firstY],
        [joinX, lastY],
      ],
      20,
      style,
      values.Itot > 0.01
    );

    values.branches.forEach((branch, idx) => {
      const by = ys[idx];
      drawPipePolyline(
        ctx,
        [
          [splitX, by],
          [joinX, by],
        ],
        18,
        style,
        values.mainSwitchClosed && branch.closed
      );
    });

    const activeIndices: number[] = [];
    values.branches.forEach((b, idx) => {
      if (b.I > 0.01) activeIndices.push(idx);
    });

    const firstActiveIdx = activeIndices.length > 0 ? activeIndices[0] : 0;
    const lastActiveIdx =
      activeIndices.length > 0 ? activeIndices[activeIndices.length - 1] : branchCount - 1;

    const fullBranchPaths: [number, number][][] = values.branches.map((_, idx) => {
      const by = ys[idx];
      const raw: [number, number][] = [
        [left, pumpY - 25],
        [left, firstY],
        [splitX, firstY],
        [splitX, by],
        [joinX, by],
        [joinX, lastY],
        [joinX, returnY],
        [left, returnY],
        [left, pumpY + 25],
      ];
      return raw.filter(
        (pt, i) => i === 0 || pt[0] !== raw[i - 1][0] || pt[1] !== raw[i - 1][1]
      );
    });

    const activeFeedPath: [number, number][] = [
      [left, pumpY - 25],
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
      [left, pumpY + 25]
    );

    const mainStep = Math.min(8.5, values.Itot * 1.4) * dtScale * effectiveSpeed;
    anim.phaseMain = (anim.phaseMain + mainStep) % 10000;
    drawWaterFlowPulses(
      ctx,
      activeFeedPath,
      anim.phaseMain,
      40,
      style,
      '#fca5a5',
      values.Itot > 0.01
    );
    drawWaterFlowPulses(
      ctx,
      activeReturnPath,
      anim.phaseMain,
      40,
      style,
      '#fca5a5',
      values.Itot > 0.01
    );

    if (activeIndices.length > 1) {
      drawWaterFlowPulses(
        ctx,
        [
          [splitX, ys[firstActiveIdx]],
          [splitX, ys[lastActiveIdx]],
        ],
        anim.phaseMain,
        42,
        style,
        '#cbd5e1',
        true
      );
      drawWaterFlowPulses(
        ctx,
        [
          [joinX, ys[firstActiveIdx]],
          [joinX, ys[lastActiveIdx]],
        ],
        anim.phaseMain,
        42,
        style,
        '#cbd5e1',
        true
      );
    }

    values.branches.forEach((branch, idx) => {
      const by = ys[idx];
      const sub = SUBSCRIPT_DIGITS[idx];
      const bStep = Math.min(8, branch.I * 1.7) * dtScale * effectiveSpeed;
      anim.branchPhases[idx] = ((anim.branchPhases[idx] ?? 0) + bStep) % 10000;

      drawWaterFlowPulses(
        ctx,
        [
          [splitX, by],
          [joinX, by],
        ],
        anim.branchPhases[idx],
        42,
        style,
        branch.color,
        branch.I > 0.01
      );

      drawConstriction(
        ctx,
        458,
        by,
        18,
        branch.R,
        style,
        `R${sub}`,
        branch.U,
        `Δp${sub}`
      );
      drawWaterValve(
        ctx,
        branchValveX,
        by,
        branch.closed,
        `S${sub}`,
        hoveredSwitch === branch.switchId
      );

      ctx.save();
      ctx.fillStyle = branch.color;
      ctx.font = "700 10.5px 'JetBrains Mono', monospace";
      ctx.textAlign = 'right';
      ctx.fillText(`Q${sub} = ${branch.I.toFixed(2)} L/s`, joinX - 18, by - 14);
      ctx.restore();
    });

    drawWaterValve(ctx, mainValveX, firstY, values.mainSwitchClosed, 'S', hoveredSwitch === 'main');
    drawPump(ctx, left, pumpY, values.U, anim.impellerAngle, style);

    ctx.fillStyle = '#f87171';
    ctx.font = "700 11px 'JetBrains Mono', monospace";
    ctx.textAlign = 'center';
    ctx.fillText(
      `Totaal retourdebiet Q_tot = ${values.Itot.toFixed(2)} L/s`,
      (splitX + joinX) / 2,
      returnY + 28
    );

    // Groepering van samenvallende debiet-stippen langs gedeelde leidingsegmenten
    if (values.Itot > 0.01 && activeIndices.length > 0) {
      const totalDist = Math.max(1, polylineLength(fullBranchPaths[0]));
      const pxPerFrame = (2.6 + Math.min(8.5, values.Itot * 0.95)) * dtScale * effectiveSpeed;
      anim.tracerProgress = (anim.tracerProgress + pxPerFrame / totalDist) % 1;

      const dist = anim.tracerProgress * totalDist;
      const hasSplit = activeIndices.length > 1;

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

      interface WaterDotGroup {
        x: number;
        y: number;
        indices: number[];
        flowSum: number;
      }

      const groups: WaterDotGroup[] = [];
      for (const idx of activeIndices) {
        const [px, py] = samplePolyline(fullBranchPaths[idx], anim.tracerProgress);
        const existing = groups.find((g) => Math.hypot(g.x - px, g.y - py) < 2);
        if (existing) {
          existing.indices.push(idx);
          existing.flowSum += values.branches[idx].I;
        } else {
          groups.push({
            x: px,
            y: py,
            indices: [idx],
            flowSum: values.branches[idx].I,
          });
        }
      }

      for (const group of groups) {
        const isTotal = group.indices.length === activeIndices.length;
        if (isTotal) {
          drawWaterTracerDot(
            ctx,
            group.x,
            group.y,
            `Q_tot = ${group.flowSum.toFixed(2)} L/s`,
            '#ef4444',
            6,
            w,
            group.y > returnY - 12
          );
        } else if (group.indices.length > 1) {
          const names = group.indices.map((i) => `Q${SUBSCRIPT_DIGITS[i]}`).join('+');
          drawWaterTracerDot(
            ctx,
            group.x,
            group.y,
            `${names} = ${group.flowSum.toFixed(2)} L/s`,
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
          drawWaterTracerDot(
            ctx,
            group.x,
            group.y,
            `Q${sub} = ${branch.I.toFixed(2)} L/s`,
            branch.color,
            dotR,
            w,
            false
          );
        }
      }
    }
  }
}
