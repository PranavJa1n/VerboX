import type { Decision } from './types';

export const BADGES: Record<Decision, { label: string; cls: string; sev: string }> = {
  blocked: {
    label: 'BLOCKED',
    cls: 'bg-terracotta-light text-terracotta border-terracotta/30',
    sev: 'text-terracotta',
  },
  flagged: { label: 'FLAGGED', cls: 'bg-amber-light text-amber border-amber/30', sev: 'text-amber' },
  cached: { label: 'CACHE HIT', cls: 'bg-sage-light text-sage border-sage/30', sev: 'text-sage' },
  clean: { label: 'CLEAN', cls: 'bg-sage-light text-sage border-sage/30', sev: 'text-sage' },
};
