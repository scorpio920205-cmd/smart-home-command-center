import { motion } from 'framer-motion';
import { Power, Home, LogOut, Moon, Film, Sun } from 'lucide-react';
import type { SceneModel } from '@/types/smartHome';
import { useHome } from '@/context/HomeContext';
import { cn } from '@/lib/utils';

const SCENE_ICONS = {
  power: Power,
  home: Home,
  'log-out': LogOut,
  moon: Moon,
  film: Film,
  sun: Sun,
};

const ACCENT_STYLES: Record<SceneModel['accent'], string> = {
  amber: 'bg-amber-500/15 text-amber-500 border-amber-500/25 hover:bg-amber-500/25',
  blue: 'bg-sky-500/15 text-sky-500 border-sky-500/25 hover:bg-sky-500/25',
  emerald: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/25 hover:bg-emerald-500/25',
  violet: 'bg-violet-500/15 text-violet-500 border-violet-500/25 hover:bg-violet-500/25',
  rose: 'bg-rose-500/15 text-rose-500 border-rose-500/25 hover:bg-rose-500/25',
};

interface SceneCardProps {
  scene: SceneModel;
  compact?: boolean;
}

export function SceneCard({ scene, compact = false }: SceneCardProps) {
  const { triggerScene, isOffline } = useHome();
  const Icon = SCENE_ICONS[scene.icon];

  if (compact) {
    return (
      <motion.button
        type="button"
        whileTap={{ scale: 0.96 }}
        disabled={isOffline}
        onClick={() => triggerScene(scene.id)}
        className={cn(
          'flex items-center gap-2.5 rounded-full border px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0',
          'glass-surface text-ink hover:bg-surface-elevated',
          isOffline && 'opacity-50 cursor-not-allowed'
        )}
      >
        <span
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-full border',
            ACCENT_STYLES[scene.accent]
          )}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
        <span>{scene.name}</span>
      </motion.button>
    );
  }

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.98 }}
      disabled={isOffline}
      onClick={() => triggerScene(scene.id)}
      className={cn(
        'w-full text-left glass-surface rounded-bubble p-4 shadow-glass-light dark:shadow-glass transition-all hover:border-border/20 hover:bg-surface-elevated/85 flex items-start gap-3.5',
        isOffline && 'opacity-50 cursor-not-allowed'
      )}
    >
      <div
        className={cn(
          'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border',
          ACCENT_STYLES[scene.accent]
        )}
      >
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">{scene.name}</p>
        <p className="mt-1 text-xs text-ink-muted leading-relaxed">{scene.description}</p>
        <p className="mt-2 text-[10px] font-mono text-ink-muted/80 truncate">{scene.entityId}</p>
      </div>
    </motion.button>
  );
}
