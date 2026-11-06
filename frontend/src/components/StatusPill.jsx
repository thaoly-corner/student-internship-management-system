import { Ban, Check, CircleDashed, Clock, Minus } from 'lucide-react'
import styles from './StatusPill.module.css'

// Five tones (DESIGN.md Colors). Each tone has its own glyph so the state never rests on colour alone.
const GLYPHS = { waiting: Clock, active: CircleDashed, done: Check, negative: Ban, ended: Minus }

/**
 * A status pill or flag. The Vietnamese word is the state; the glyph is decoration for sighted users.
 * One status pill per row; flags (Cần phân công giảng viên, Đã hết đợt, Quá hạn, Cần chú ý) follow it.
 * @param {{ tone: 'waiting'|'active'|'done'|'negative'|'ended', children: string, flag?: boolean }} props
 */
export function StatusPill({ tone, children, flag = false }) {
  const Glyph = GLYPHS[tone]
  return (
    <span className={`${styles.pill} ${styles[tone]} ${flag ? styles.flag : ''}`}>
      <Glyph className={styles.glyph} size={12} strokeWidth={2} aria-hidden="true" />
      {children}
    </span>
  )
}

/** A flag chip: same anatomy as the status pill, shown after it (COMPONENT-INVENTORY §4). */
export function FlagChip({ tone, children }) {
  return <StatusPill tone={tone} flag>{children}</StatusPill>
}
