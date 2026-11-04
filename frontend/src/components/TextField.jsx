import { forwardRef, useId } from 'react'
import { vi } from '../strings/vi.js'
import styles from './TextField.module.css'

/**
 * Label above, optional help line, the field, then the error line (COMPONENT-INVENTORY §5).
 * Help and error are linked with aria-describedby; aria-invalid marks the error state.
 */
export const TextField = forwardRef(function TextField(
  { label, required = false, help, error, id, type = 'text', ...rest }, ref) {
  const autoId = useId()
  const fieldId = id || autoId
  const helpId = help ? `${fieldId}-help` : undefined
  const errorId = error ? `${fieldId}-error` : undefined

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={fieldId}>
        {label}
        {required && <span className={styles.required}> {vi.common.required}</span>}
      </label>
      {help && <p id={helpId} className={styles.help}>{help}</p>}
      <input
        ref={ref}
        id={fieldId}
        type={type}
        className={[styles.input, error ? styles.invalid : ''].join(' ')}
        aria-invalid={error ? true : undefined}
        aria-describedby={[helpId, errorId].filter(Boolean).join(' ') || undefined}
        aria-required={required || undefined}
        {...rest}
      />
      {error && <p id={errorId} className={styles.error}>{error}</p>}
    </div>
  )
})
