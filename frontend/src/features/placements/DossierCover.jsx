import { FactsGrid } from '../../components/FactsGrid.jsx'
import { StatusPill, FlagChip } from '../../components/StatusPill.jsx'
import { PLACEMENT_STATUS } from '../applications/applicationLabels.js'
import { formatDate } from '../../lib/format.js'
import styles from './placements.module.css'

/** The I2 cover contains known facts. Completion conditions join in I4 (DEC-06). */
export function DossierCover({ placement: p }) {
  return <section className={styles.cover} aria-label={`Hồ sơ thực tập ${p.code}`}>
    <div className={styles.coverHead}>
      <h2 className={styles.coverTitle}>{p.student.fullName} <span className="num">· {p.student.studentCode ?? '—'}</span></h2>
      <span className={styles.status}>
        <StatusPill tone={PLACEMENT_STATUS[p.status].tone}>{PLACEMENT_STATUS[p.status].label}</StatusPill>
        {p.lecturerNeeded && ['APPROVED', 'IN_PROGRESS'].includes(p.status) && <FlagChip tone="waiting">Cần phân công giảng viên</FlagChip>}
      </span>
    </div>
    <FactsGrid items={[
      { label: 'Mã thực tập', value: p.code, numeric: true }, { label: 'Kỳ thực tập', value: p.term.name },
      { label: 'Lớp', value: p.student.className }, { label: 'Doanh nghiệp', value: p.company.name },
      { label: 'Vị trí', value: p.posting.name }, { label: 'Giảng viên hướng dẫn', value: p.lecturer?.name ?? 'Chưa phân công' },
      { label: 'Ngày bắt đầu', value: formatDate(p.startDate), numeric: true },
      { label: 'Ngày kết thúc dự kiến', value: formatDate(p.plannedEndDate), numeric: true },
    ]} />
  </section>
}
