import { forwardRef, useContext } from 'react';
import { TemaCalendarioContext } from './temaCalendario';
import styles from './Button.module.css';

const TONS = {
  primary: styles.tomPrimary,
  secondary: styles.tomSecondary,
  outline: styles.tomOutline,
  ghost: styles.tomGhost,
  destructive: styles.tomDestructive,
};

export const CalendarButton = forwardRef(function CalendarButton(
  { variant = 'primary', as: Base = 'button', baseVariant, type = 'button', className = '', children, ...rest },
  ref,
) {
  const ativo = useContext(TemaCalendarioContext);
  const classes = [className, ativo && styles.tom, ativo && TONS[variant]].filter(Boolean).join(' ');
  return (
    <Base ref={Base === 'button' ? ref : undefined} type={type} className={classes} {...(baseVariant ? { variant: baseVariant } : null)} {...rest}>
      {children}
    </Base>
  );
});
