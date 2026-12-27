'use client';

import { useCallback, useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Eraser, PenTool, Type } from 'lucide-react';
import type { SignatureInput } from '@/lib/media-release/schema';
import { cn } from '@/lib/utils';

interface SignaturePadFieldProps {
  label: string;
  drawTabLabel: string;
  typeTabLabel: string;
  clearLabel: string;
  drawHint: string;
  typePlaceholder: string;
  required?: boolean;
  value: SignatureInput | null;
  onChange: (next: SignatureInput | null) => void;
  testIdPrefix: string;
}

const CANVAS_WIDTH = 560;
const CANVAS_HEIGHT = 160;

export function SignaturePadField({
  label,
  drawTabLabel,
  typeTabLabel,
  clearLabel,
  drawHint,
  typePlaceholder,
  required = false,
  value,
  onChange,
  testIdPrefix,
}: SignaturePadFieldProps) {
  const inputId = useId();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const hasStrokeRef = useRef(false);
  const [mode, setMode] = useState<'draw' | 'type'>(value?.mode === 'type' ? 'type' : 'draw');
  const [typedName, setTypedName] = useState(value?.mode === 'type' ? value.typedName : '');

  const paintWhiteBackground = useCallback((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || mode !== 'draw') return;
    paintWhiteBackground(canvas);
    hasStrokeRef.current = false;
  }, [mode, paintWhiteBackground]);

  const pointFromEvent = (canvas: HTMLCanvasElement, event: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(rect.width, 1);
    const scaleY = canvas.height / Math.max(rect.height, 1);
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(event.pointerId);
    const { x, y } = pointFromEvent(canvas, event);
    drawingRef.current = true;
    hasStrokeRef.current = true;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.1, y + 0.1);
    ctx.stroke();
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { x, y } = pointFromEvent(canvas, event);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const finishStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas || !hasStrokeRef.current) return;
    onChange({ mode: 'draw', dataUrl: canvas.toDataURL('image/png') });
  };

  const clearSignature = () => {
    if (mode === 'draw') {
      const canvas = canvasRef.current;
      if (canvas) paintWhiteBackground(canvas);
      hasStrokeRef.current = false;
    } else {
      setTypedName('');
    }
    onChange(null);
  };

  const switchMode = (nextMode: 'draw' | 'type') => {
    if (nextMode === mode) return;
    setMode(nextMode);
    if (nextMode === 'type') {
      const trimmed = typedName.trim();
      onChange(trimmed.length >= 2 ? { mode: 'type', typedName: trimmed } : null);
    } else {
      hasStrokeRef.current = false;
      onChange(null);
    }
  };

  const handleTypedChange = (next: string) => {
    setTypedName(next);
    const trimmed = next.trim();
    onChange(trimmed.length >= 2 ? { mode: 'type', typedName: trimmed } : null);
  };

  return (
    <div className="space-y-2.5" data-testid={`${testIdPrefix}-signature-field`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-sm font-semibold text-white">
          {label}
          {required && <span className="ms-1 text-orange-400" aria-hidden="true">*</span>}
        </label>
        <div className="inline-flex items-center gap-1.5">
          <div className="inline-flex rounded-full border border-slate-700 bg-slate-950 p-0.5" role="group" aria-label={label}>
            <button
              type="button"
              aria-pressed={mode === 'draw'}
              onClick={() => switchMode('draw')}
              data-testid={`${testIdPrefix}-mode-draw`}
              className={cn(
                'inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors',
                mode === 'draw' ? 'bg-sky-500/20 text-white' : 'text-slate-300 hover:text-white'
              )}
            >
              <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{drawTabLabel}</span>
            </button>
            <button
              type="button"
              aria-pressed={mode === 'type'}
              onClick={() => switchMode('type')}
              data-testid={`${testIdPrefix}-mode-type`}
              className={cn(
                'inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors',
                mode === 'type' ? 'bg-sky-500/20 text-white' : 'text-slate-300 hover:text-white'
              )}
            >
              <Type className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{typeTabLabel}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={clearSignature}
            data-testid={`${testIdPrefix}-clear`}
            className="inline-flex min-h-8 items-center gap-1 rounded-full border border-slate-700 bg-slate-950 px-3 text-xs font-semibold text-slate-300 hover:border-sky-400/60 hover:text-white"
          >
            <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{clearLabel}</span>
          </button>
        </div>
      </div>

      {mode === 'draw' ? (
        <div className="space-y-1.5">
          <div className="overflow-hidden rounded-xl border border-slate-700 bg-white">
            <canvas
              id={inputId}
              ref={canvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              role="img"
              aria-label={label}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishStroke}
              onPointerCancel={finishStroke}
              onPointerLeave={finishStroke}
              className="block h-36 w-full cursor-crosshair touch-none"
            />
          </div>
          <p className="text-xs text-slate-400">{drawHint}</p>
        </div>
      ) : (
        <div className="space-y-2">
          <input
            id={inputId}
            type="text"
            value={typedName}
            onChange={(event) => handleTypedChange(event.target.value)}
            placeholder={typePlaceholder}
            maxLength={120}
            data-testid={`${testIdPrefix}-type-input`}
            className="w-full min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white placeholder:text-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
          />
          {typedName.trim() && (
            <div className="rounded-xl border border-slate-700 bg-white px-4 py-3 text-center font-serif text-2xl italic text-slate-900">
              {typedName.trim()}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
