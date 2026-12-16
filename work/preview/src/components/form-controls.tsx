'use client';

import type { ReactNode } from 'react';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export function Field({ label, hint, children, className }: {
  label?: ReactNode;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('journal-field space-y-2', className)}>
      {label !== undefined && <Label className="text-base font-medium leading-6 text-foreground/85">{label}</Label>}
      {children}
      {hint && <p className="text-[13px] leading-5 text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function StepFooter({ children, note }: { children: ReactNode; note?: string }) {
  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
      <p className="max-w-md text-xs leading-5 text-muted-foreground">{note ?? '修改会自动保存在当前浏览器，可稍后继续。'}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export const inputClass = 'course-input rounded-xl border-input/80 bg-card shadow-none focus-visible:border-primary';
export const selectClass = 'course-input flex h-11 w-full rounded-xl border border-input/80 bg-card px-4 py-2 text-foreground outline-none transition-colors focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/50';
