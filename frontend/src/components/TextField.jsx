import { forwardRef } from 'react'
import { Field, controlClass } from './Field.jsx'

/** A single-line text input in the shared field frame (COMPONENT-INVENTORY §5). */
export const TextField = forwardRef(function TextField(
  { label, required = false, help, error, id, type = 'text', className = '', ...rest }, ref) {
  return (
    <Field label={label} required={required} help={help} error={error} id={id}>
      {({ id: fieldId, invalid, ariaProps }) => (
        <input ref={ref} id={fieldId} type={type} className={controlClass(invalid, className)} {...ariaProps} {...rest} />
      )}
    </Field>
  )
})
