import { forwardRef } from 'react'
import { Field, controlClass } from './Field.jsx'

/**
 * A native select in the shared field frame. Native keeps keyboard and screen-reader behaviour standard.
 * @param {{ options: { value: string, label: string, disabled?: boolean }[], placeholder?: string } & Record<string, unknown>} props
 */
export const Select = forwardRef(function Select(
  { label, required = false, help, error, id, options, placeholder, className = '', ...rest }, ref) {
  return (
    <Field label={label} required={required} help={help} error={error} id={id}>
      {({ id: fieldId, invalid, ariaProps }) => (
        <select ref={ref} id={fieldId} className={controlClass(invalid, className)} {...ariaProps} {...rest}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((option) => <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>)}
        </select>
      )}
    </Field>
  )
})
