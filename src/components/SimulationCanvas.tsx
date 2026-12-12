import { useEffect, useRef, useState, type MouseEvent } from 'react';
import {
  getCanvasLogicalHeight,
  type OhmValues,
  type SimulationMode,
  type SwitchId,
  type VisualStyle,
} from '../types/ohm';
import {
  LOGICAL_W,
  drawCircuitScene,
  getCircuitSwitchHitboxes,
  type CircuitAnimState,
} from '../utils/circuitDraw';
import {
  drawWaterScene,
  getWaterSwitchHitboxes,
  type WaterAnimState,
} from '../utils/waterDraw';

interface SimulationCanvasProps {
  mode: SimulationMode;
  visualStyle: VisualStyle;
  values: OhmValues;
  animSpeed: number;
  isPaused: boolean;
  onToggleSwitch: (id: SwitchId) => void;
}

export function SimulationCanvas({
  mode,
  visualStyle,
  values,
  animSpeed,
  isPaused,
  onToggleSwitch,
}: SimulationCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoveredSwitch, setHoveredSwitch] = useState<SwitchId | null>(null);
  const [hoverTitle, setHoverTitle] = useState<string>('');

  const logicalHeight = getCanvasLogicalHeight(values.topology, values.branchCount);

  const stateRef = useRef({
    mode,
    visualStyle,
    values,
    animSpeed,
    isPaused,
    hoveredSwitch,
    logicalHeight,
  });

  const circuitAnimRef = useRef<CircuitAnimState>({
    phaseMain: 0,
    branchPhases: [0, 0, 0, 0],
    tracerProgress: 0,
  });

  const waterAnimRef = useRef<WaterAnimState>({
    phaseMain: 0,
    branchPhases: [0, 0, 0, 0],
    impellerAngle: 0,
    tracerProgress: 0,
  });

  stateRef.current = {
    mode,
    visualStyle,
    values,
    animSpeed,
    isPaused,
    hoveredSwitch,
    logicalHeight,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let animationFrameId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      const dtMs = Math.min(50, Math.max(0, now - lastTime));
      lastTime = now;
      const dtScale = dtMs / 16.6667;

      const {
        mode: currentMode,
        visualStyle: currentStyle,
        values: currentValues,
        animSpeed: currentSpeed,
        isPaused: currentPaused,
        hoveredSwitch: currentHover,
        logicalHeight: currentH,
      } = stateRef.current;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(LOGICAL_W * dpr);
      const targetH = Math.round(currentH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      if (currentMode === 'circuit') {
        drawCircuitScene(
          ctx,
          LOGICAL_W,
          currentH,
          currentValues,
          currentStyle,
          circuitAnimRef.current,
          dtScale,
          currentSpeed,
          currentPaused,
          reducedMotionQuery.matches,
          currentHover
        );
      } else {
        drawWaterScene(
          ctx,
          LOGICAL_W,
          currentH,
          currentValues,
          currentStyle,
          waterAnimRef.current,
          dtScale,
          currentSpeed,
          currentPaused,
          reducedMotionQuery.matches,
          currentHover
        );
      }

      ctx.restore();
      animationFrameId = requestAnimationFrame(animate);
    };

    animationFrameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrameId);
  }, []);

  const hitTestSwitch = (event: MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;

    const x = ((event.clientX - rect.left) / rect.width) * LOGICAL_W;
    const y = ((event.clientY - rect.top) / rect.height) * logicalHeight;

    const hitboxes =
      mode === 'circuit'
        ? getCircuitSwitchHitboxes(values.topology, values.branchCount)
        : getWaterSwitchHitboxes(values.topology, values.branchCount);

    for (const box of hitboxes) {
      if (Math.hypot(x - box.x, y - box.y) <= box.radius) {
        return box;
      }
    }
    return null;
  };

  const handleMouseMove = (event: MouseEvent<HTMLCanvasElement>) => {
    const hit = hitTestSwitch(event);
    const nextId = hit ? hit.id : null;
    if (nextId !== hoveredSwitch) {
      setHoveredSwitch(nextId);
      setHoverTitle(hit ? `Klik om ${hit.label} om te schakelen` : '');
    }
  };

  const handleMouseLeave = () => {
    setHoveredSwitch(null);
    setHoverTitle('');
  };

  const handleClick = (event: MouseEvent<HTMLCanvasElement>) => {
    const hit = hitTestSwitch(event);
    if (hit) {
      onToggleSwitch(hit.id);
    }
  };

  const ariaLabel =
    mode === 'circuit'
      ? values.topology === 'single'
        ? `Live serieschakeling met ${values.branchCount} ${values.branchCount === 1 ? 'weerstand' : 'weerstanden'}, spanning ${values.U.toFixed(1)} V en stroomsterkte ${values.Itot.toFixed(2)} A`
        : `Live parallelschakeling met ${values.branchCount} aftakkingen, spanning ${values.U.toFixed(1)} V en totale stroomsterkte ${values.Itot.toFixed(2)} A`
      : `Gesloten waterleiding-kring (${values.topology === 'single' ? `${values.branchCount} in serie` : `${values.branchCount} parallelle aftakkingen`}) met pompdruk ${values.U.toFixed(1)} bar en totaal debiet ${values.Itot.toFixed(2)} L/s`;

  return (
    <canvas
      ref={canvasRef}
      width={LOGICAL_W}
      height={logicalHeight}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      title={hoverTitle}
      aria-label={ariaLabel}
      className={`w-full h-auto select-none ${hoveredSwitch ? 'cursor-pointer' : 'cursor-default'}`}
    />
  );
}
