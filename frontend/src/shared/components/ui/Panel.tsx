import type { HTMLAttributes } from 'react';

type PanelProps = HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'section' | 'aside' | 'form' | 'article';
};

/** Superfície elevada padrão (surface) para formulários, avisos e blocos de conteúdo. */
export const Panel = ({ as: Tag = 'div', className, ...props }: PanelProps) => (
  <Tag
    className={`rounded-2xl border border-text/10 bg-surface/95 p-5 backdrop-blur sm:p-6 ${className ?? ''}`}
    {...props}
  />
);
