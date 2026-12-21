import { Link, type LinkProps } from 'react-router-dom';

/** Link de texto padrão da interface. */
export const TextLink = ({ className, ...props }: LinkProps) => (
  <Link
    className={`text-sm font-medium text-text underline decoration-text/30 underline-offset-4 transition-colors hover:decoration-frost focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost ${className ?? ''}`}
    {...props}
  />
);
