import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  interactive?: boolean;
}

export function GlassCard({ children, interactive = false, className, ...rest }: GlassCardProps) {
  return (
    <div
      className={cn(
        'glass-surface rounded-bubble p-4 shadow-glass-light dark:shadow-glass transition-all duration-200',
        interactive &&
          'cursor-pointer hover:border-border/20 hover:bg-surface-elevated/85 active:scale-[0.99]',
        className
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
