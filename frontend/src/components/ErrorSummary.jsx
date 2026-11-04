import { forwardRef } from 'react'
import { CircleAlert } from 'lucide-react'
import styles from './ErrorSummary.module.css'

/**
 * Shown at the top of a form after a failed submit; receives focus and links to each invalid field
 * (COMPONENT-INVENTORY §5). `errors` is a list of { fieldId, message }; a message without fieldId is a form error.
 */
export const ErrorSummary = forwardRef(function ErrorSummary({ title, errors }, ref) {
  return (
    <div ref={ref} className={styles.summary} role="alert" tabIndex={-1}>
      <p className={styles.title}>
        <CircleAlert size={16} strokeWidth={1.75} aria-hidden="true" className={styles.icon} />
        {title}
      </p>
      {errors.length > 0 && (
        <ul className={styles.list}>
          {errors.map((error) => (
            <li key={error.fieldId || error.message}>
              {error.fieldId ? <a href={`#${error.fieldId}`}>{error.message}</a> : error.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
})
