import { useState } from 'react'
import { Field, controlClass } from './Field.jsx'
import { formatDate, parseDate } from '../lib/format.js'

const INVALID = 'Ngày không hợp lệ. Nhập theo dạng ngày/tháng/năm, ví dụ 03/08/2026.'

/**
 * A date the user types in Vietnamese order. It accepts the common forms (3/8/2026, 03-08-2026, 2026-08-03),
 * shows the value back as dd/MM/yyyy and reports ISO (yyyy-MM-dd) or null through onChange.
 * Format help is shown under the label rather than as a placeholder (DESIGN.md Inputs).
 * @param {{ value: string | null, onChange: (iso: string | null) => void, label: string,
 *           required?: boolean, help?: string, error?: string, id?: string, disabled?: boolean }} props
 */
export function DateField({ value, onChange, label, required = false, help = 'Dạng ngày/tháng/năm, ví dụ 03/08/2026.',
  error, id, disabled = false, ...rest }) {
  const [text, setText] = useState(value ? formatDate(value) : '')
  const [parseError, setParseError] = useState('')
  // The last value this field reported, and the last value it saw from the parent. Only a change that did
  // not come from this field (a reset, loaded data) rewrites the text, so an invalid entry and its error stay
  // visible for the user to fix.
  const [emitted, setEmitted] = useState(value)
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    setSeen(value)
    if (value !== emitted) {
      setText(value ? formatDate(value) : '')
      setParseError('')
    }
  }

  function report(iso) {
    setEmitted(iso)
    onChange(iso)
  }

  function commit() {
    if (!text.trim()) {
      setParseError('')
      report(null)
      return
    }
    const iso = parseDate(text)
    if (!iso) {
      setParseError(INVALID)
      report(null)
      return
    }
    setParseError('')
    setText(formatDate(iso))
    report(iso)
  }

  return (
    <Field label={label} required={required} help={help} error={parseError || error} id={id}>
      {({ id: fieldId, invalid, ariaProps }) => (
        <input
          id={fieldId}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          className={controlClass(invalid, 'num')}
          value={text}
          disabled={disabled}
          onChange={(event) => setText(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => { if (event.key === 'Enter') commit() }}
          {...ariaProps}
          {...rest}
        />
      )}
    </Field>
  )
}
