import type { ReactNode } from 'react';

type NoticeProps = {
  tone?: 'info' | 'success' | 'error';
  children: ReactNode;
  action?: ReactNode;
  className?: string;
};

const TONES = {
  info: 'border-text/10 text-muted',
  success: 'border-frost/40 text-frost',
  error: 'border-amber/60 text-text',
} as const;

/** Mensagem de estado (sucesso, erro, informação) com ação opcional. */
export const Notice = ({ tone = 'info', children, action, className }: NoticeProps) => (
  <div
    role={tone === 'error' ? 'alert' : 'status'}
    className={`flex flex-col items-start gap-3 rounded-lg border bg-surface px-4 py-3 text-sm ${TONES[tone]} ${className ?? ''}`}
  >
    <div>{children}</div>
    {action}
  </div>
);
