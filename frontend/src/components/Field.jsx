import { useId } from 'react'
import { vi } from '../strings/vi.js'
import styles from './Field.module.css'

/**
 * The frame every form control shares (COMPONENT-INVENTORY §5): label above, optional help line, the control,
 * then the error line. It hands the control the ids and ARIA attributes so help and error are announced.
 * @param {{ label: string, required?: boolean, help?: import('react').ReactNode, error?: string, id?: string,
 *           children: (control: { id: string, invalid: boolean, describedBy?: string,
 *                                 ariaProps: Record<string, unknown> }) => import('react').ReactNode }} props
 */
export function Field({ label, required = false, help, error, id, children }) {
  const autoId = useId()
  const fieldId = id || autoId
  const helpId = help ? `${fieldId}-help` : undefined
  const errorId = error ? `${fieldId}-error` : undefined
  const describedBy = [helpId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={fieldId}>
        {label}
        {required && <span className={styles.required}> {vi.common.required}</span>}
      </label>
      {help && <p id={helpId} className={styles.help}>{help}</p>}
      {children({
        id: fieldId,
        invalid: Boolean(error),
        describedBy,
        ariaProps: {
          'aria-invalid': error ? true : undefined,
          'aria-describedby': describedBy,
          'aria-required': required || undefined,
        },
      })}
      {error && <p id={errorId} className={styles.error}>{error}</p>}
    </div>
  )
}

/** Class names for the control itself, shared by inputs, selects and text areas. */
export const controlClass = (invalid, extra = '') =>
  [styles.control, invalid ? styles.invalid : '', extra].filter(Boolean).join(' ')
