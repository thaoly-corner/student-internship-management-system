import { useId, useRef } from 'react'
import { FileText, X } from 'lucide-react'
import { Button } from './Button.jsx'
import { FILE_ACCEPT, FILE_CONSTRAINT } from '../lib/files.js'
import { formatFileSize } from '../lib/format.js'
import { vi } from '../strings/vi.js'
import fieldStyles from './Field.module.css'
import styles from './FileField.module.css'

/**
 * COMPONENT-INVENTORY §5 FileField, single file: "Chọn tệp", the constraint line linked by aria-describedby, the
 * chosen file (name, size, remove) and a progress bar while uploading. Validation is the caller's (lib/files.js
 * for instant feedback, then the server's fieldErrors).
 * @param {{ id: string, label: string, required?: boolean, file: File|null, onChange: (file: File|null) => void,
 *           error?: string, progress?: number|null, disabled?: boolean }} props
 */
export function FileField({ id, label, required = false, file, onChange, error, progress = null, disabled = false }) {
  const inputRef = useRef(null)
  const labelId = useId()
  const constraintId = `${id}-constraint`
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [constraintId, errorId].filter(Boolean).join(' ')

  return (
    <div className={fieldStyles.field}>
      <span id={labelId} className={fieldStyles.label}>
        {label}
        {required && <span className={fieldStyles.required}> {vi.common.required}</span>}
      </span>
      <div className={styles.picker}>
        <Button id={id} onClick={() => inputRef.current?.click()} disabled={disabled}
          aria-labelledby={`${labelId} ${id}`} aria-describedby={describedBy} aria-invalid={error ? true : undefined}
          className={error ? styles.invalid : ''}>
          Chọn tệp
        </Button>
        <span id={constraintId} className={styles.constraint}>{FILE_CONSTRAINT}</span>
      </div>
      {/* The native input is only the OS picker behind "Chọn tệp"; the button is the one accessible control. */}
      <input ref={inputRef} type="file" accept={FILE_ACCEPT} className="visually-hidden" tabIndex={-1}
        aria-hidden="true" data-file-input={id} disabled={disabled}
        onChange={(event) => { onChange(event.target.files?.[0] ?? null); event.target.value = '' }} />
      {file && (
        <ul className={styles.list} aria-label="Tệp đã chọn">
          <li className={styles.item}>
            <FileText size={16} strokeWidth={1.75} aria-hidden="true" className={styles.icon} />
            <span className={styles.name}>{file.name}</span>
            <span className={`${styles.size} num`}>{formatFileSize(file.size)}</span>
            {progress === null
              ? <Button variant="tertiary" onClick={() => onChange(null)} disabled={disabled} aria-label={`Bỏ tệp ${file.name}`}>
                  <X size={16} strokeWidth={1.75} aria-hidden="true" /> Bỏ chọn
                </Button>
              : <progress className={styles.progress} max={1} value={progress}
                  aria-label={`Đang tải lên ${file.name}`} aria-valuetext={`${Math.round(progress * 100)}%`} />}
          </li>
        </ul>
      )}
      {error && <p id={errorId} className={fieldStyles.error}>{error}</p>}
    </div>
  )
}
