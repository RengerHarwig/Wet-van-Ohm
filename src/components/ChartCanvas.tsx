import { useEffect, useRef } from 'react';
import { SUBSCRIPT_DIGITS, type OhmValues, type SimulationMode } from '../types/ohm';

interface ChartCanvasProps {
  values: OhmValues;
  mode: SimulationMode;
}

const LOGICAL_WIDTH = 740;
const LOGICAL_HEIGHT = 220;

export function ChartCanvas({ values, mode }: ChartCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_WIDTH * dpr;
    canvas.height = LOGICAL_HEIGHT * dpr;

    ctx.save();
    ctx.scale(dpr, dpr);

    const w = LOGICAL_WIDTH;
    const h = LOGICAL_HEIGHT;
    ctx.clearRect(0, 0, w, h);

    const padL = 52;
    const padR = 26;
    const padT = 22;
    const padB = 36;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const isWater = mode === 'water';
    const flowUnit = isWater ? 'L/s' : 'A';
    const pressureUnit = isWater ? 'bar' : 'V';

    const maxU = 24;
    const maxI = values.Itot > 24 ? 48 : values.Itot > 12 ? 24 : values.Itot > 6 ? 12 : 6;
    const iStep = maxI === 48 ? 8 : maxI === 24 ? 4 : maxI === 12 ? 2 : 1;

    ctx.strokeStyle = 'rgba(71, 85, 105, 0.25)';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#64748b';
    ctx.font = "10px 'JetBrains Mono', monospace";

    for (let uTick = 6; uTick <= maxU; uTick += 6) {
      const y = padT + plotH - (uTick / maxU) * plotH;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();

      ctx.textAlign = 'right';
      ctx.fillText(`${uTick}`, padL - 8, y + 3);
    }

    for (let iTick = iStep; iTick <= maxI; iTick += iStep) {
      const x = padL + (iTick / maxI) * plotW;
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillText(`${iTick}`, x, padT + plotH + 14);
    }

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.lineTo(padL + plotW, padT + plotH);
    ctx.stroke();

    const drawResistanceLine = (
      R: number,
      color: string,
      width: number,
      dashed: boolean,
      tag: string,
      yOffset = 0
    ) => {
      if (!Number.isFinite(R)) return;
      const safeR = Math.max(0.1, R);
      const uAtMaxI = Math.min(maxU, maxI * safeR);
      const iEnd = uAtMaxI / safeR;
      const xEnd = padL + (iEnd / maxI) * plotW;
      const yEnd = padT + plotH - (uAtMaxI / maxU) * plotH;

      ctx.save();
      if (dashed) ctx.setLineDash([5, 4]);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(padL, padT + plotH);
      ctx.lineTo(xEnd, yEnd);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = color;
      ctx.font = "700 10px 'JetBrains Mono', monospace";
      ctx.textAlign = xEnd > padL + plotW - 50 ? 'right' : 'left';
      const labelX = xEnd > padL + plotW - 50 ? xEnd - 6 : xEnd + 5;
      const labelY = Math.min(padT + plotH - 6, Math.max(padT + 10, yEnd + 11 + yOffset));
      ctx.fillText(tag, labelX, labelY);
      ctx.restore();
    };

    const isOpenCircuit = !Number.isFinite(values.Req);

    if (values.topology === 'parallel') {
      values.branches.forEach((branch, idx) => {
        const sub = SUBSCRIPT_DIGITS[idx];
        drawResistanceLine(
          branch.R,
          branch.closed ? branch.color : `${branch.color}55`,
          1.6,
          true,
          `R${sub}`,
          idx * 11
        );
      });
      if (!isOpenCircuit) {
        drawResistanceLine(values.Req, '#3b82f6', 2.8, false, `Rᵥ (${values.Req.toFixed(1)}Ω)`);
      }
    } else if (values.branches.length > 1) {
      values.branches.forEach((branch, idx) => {
        const sub = SUBSCRIPT_DIGITS[idx];
        drawResistanceLine(branch.R, branch.color, 1.5, true, `R${sub}`, idx * 11);
      });
      if (!isOpenCircuit) {
        drawResistanceLine(values.Req, '#3b82f6', 2.8, false, `Rᵥ (${values.Req.toFixed(1)}Ω)`);
      }
    } else {
      const rMain = values.branches[0]?.R ?? 6;
      drawResistanceLine(
        rMain,
        isOpenCircuit ? 'rgba(59, 130, 246, 0.35)' : '#3b82f6',
        2.6,
        isOpenCircuit,
        `R₁ (${rMain.toFixed(1)}Ω)`
      );
    }

    const clampedI = Math.min(maxI, values.Itot);
    const clampedU = Math.min(maxU, values.U);
    const px = padL + (clampedI / maxI) * plotW;
    const py = padT + plotH - (clampedU / maxU) * plotH;

    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px, padT + plotH);
    ctx.moveTo(px, py);
    ctx.lineTo(padL, py);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(px, py, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#fca5a5';
    ctx.font = "700 10.5px 'JetBrains Mono', monospace";
    const alignRight = px > padL + plotW - 155;
    ctx.textAlign = alignRight ? 'right' : 'left';
    const pointLabel = isOpenCircuit
      ? `(0.00 ${flowUnit}, ${values.U.toFixed(1)} ${pressureUnit} · open)`
      : `(${values.Itot.toFixed(2)} ${flowUnit}, ${values.U.toFixed(1)} ${pressureUnit})`;
    ctx.fillText(pointLabel, alignRight ? px - 10 : px + 10, Math.max(padT + 14, py - 8));

    ctx.fillStyle = '#94a3b8';
    ctx.font = "11px 'JetBrains Mono', monospace";
    ctx.textAlign = 'center';
    const xAxisTitle = isWater
      ? values.topology === 'parallel'
        ? 'Q_tot (L/s)'
        : 'Q (L/s)'
      : values.topology === 'parallel'
        ? 'I_tot (A)'
        : 'I (A)';
    ctx.fillText(xAxisTitle, padL + plotW / 2, h - 6);
    ctx.textAlign = 'left';
    ctx.fillText(isWater ? 'p (bar)' : 'U (V)', 6, padT + 6);

    ctx.restore();
  }, [values, mode]);

  return (
    <canvas
      ref={canvasRef}
      width={LOGICAL_WIDTH}
      height={LOGICAL_HEIGHT}
      aria-label={`Karakteristiek-grafiek met werkpunt op ${values.Itot.toFixed(2)} ${mode === 'water' ? 'L/s' : 'A'} en ${values.U.toFixed(1)} ${mode === 'water' ? 'bar' : 'V'}`}
      className="w-full h-auto max-h-[230px]"
    />
  );
}
