import { forwardRef, useCallback, useLayoutEffect, useRef } from 'react'
import { Field, controlClass } from './Field.jsx'

/** A multi-line field that grows with its content (min 96px), in the shared field frame. */
export const TextArea = forwardRef(function TextArea(
  { label, required = false, help, error, id, className = '', value, ...rest }, forwardedRef) {
  const innerRef = useRef(null)
  const setRef = useCallback((node) => {
    innerRef.current = node
    if (typeof forwardedRef === 'function') forwardedRef(node)
    else if (forwardedRef) forwardedRef.current = node
  }, [forwardedRef])

  useLayoutEffect(() => {
    const node = innerRef.current
    if (!node) return
    node.style.height = 'auto'
    node.style.height = `${Math.max(node.scrollHeight + 2, 96)}px`
  }, [value])

  return (
    <Field label={label} required={required} help={help} error={error} id={id}>
      {({ id: fieldId, invalid, ariaProps }) => (
        <textarea ref={setRef} id={fieldId} className={controlClass(invalid, className)} value={value} {...ariaProps} {...rest} />
      )}
    </Field>
  )
})
