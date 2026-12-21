import type { ReactNode } from 'react';

/** Página sem herói: margem lateral de 4vw e espaço para o cabeçalho fixo. */
export const PageShell = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={`px-[4vw] pb-16 pt-24 md:pt-28 ${className ?? ''}`}>{children}</div>
);
