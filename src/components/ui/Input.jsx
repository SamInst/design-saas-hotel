import { cloneElement, isValidElement, useId } from 'react';
import styles from './Input.module.css';

export function Input({ className = '', ...props }) {
  return <input className={[styles.input, className].join(' ')} {...props} />;
}

export function Select({ className = '', children, ...props }) {
  return (
    <select className={[styles.input, className].join(' ')} {...props}>
      {children}
    </select>
  );
}

export function FormField({ label, children }) {
  const autoId = useId();
  const controle = isValidElement(children) && [Input, Select, 'input', 'select', 'textarea'].includes(children.type);
  const id = controle ? children.props.id ?? autoId : undefined;
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>{label}</label>
      {controle ? cloneElement(children, { id }) : children}
    </div>
  );
}
