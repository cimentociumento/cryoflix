import type { ReactNode } from 'react';

const GRID = 'grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6';

/** Grade responsiva de MediaCard (Catálogo, Séries, Minha lista, Busca). */
export const CardGrid = ({ children, as: Tag = 'div' }: { children: ReactNode; as?: 'div' | 'ul' }) => (
  <Tag className={GRID}>{children}</Tag>
);
