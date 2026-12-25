import { cn } from '@/lib/utils';

interface BubbleSliderProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  fillColor?: string;
  label?: string;
  valueText?: string;
  className?: string;
}

export function BubbleSlider({
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  disabled = false,
  fillColor = 'bg-amber-400/35 dark:bg-amber-400/30',
  label,
  valueText,
  className,
}: BubbleSliderProps) {
  const pct = max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0;

  return (
    <div className={cn('space-y-1.5', className)}>
      {(label || valueText) && (
        <div className="flex items-center justify-between text-xs text-ink-muted">
          <span>{label}</span>
          <span className="font-medium text-ink tabular-nums">{valueText}</span>
        </div>
      )}
      <div
        className={cn(
          'relative h-10 w-full overflow-hidden rounded-full bg-surface-subtle/90 border border-border/10',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
      >
        <div
          className={cn('absolute inset-y-0 left-0 rounded-full transition-all duration-100', fillColor)}
          style={{ width: `${pct}%` }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          onClick={(e) => e.stopPropagation()}
          aria-label={label}
          className="relative z-10 h-full w-full cursor-pointer appearance-none bg-transparent opacity-0 disabled:cursor-not-allowed"
        />
        <div
          className="pointer-events-none absolute top-1/2 h-5 w-1.5 -translate-y-1/2 rounded-full bg-white/90 shadow-sm dark:bg-white/80"
          style={{ left: `calc(${pct}% - 3px)` }}
        />
      </div>
    </div>
  );
}
