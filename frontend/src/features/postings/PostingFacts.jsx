import { FactsGrid } from '../../components/FactsGrid.jsx'
import { formatDate, formatDateRange, formatDateTime } from '../../lib/format.js'
import { WORK_MODE } from './postingLabels.js'
import styles from './postings.module.css'

/** A posting's facts and texts, shared by the Company view (C-02 detail) and the Coordinator review (K-02). */
export function PostingFacts({ posting, showSubmitted = false }) {
  const facts = [
    { label: 'Doanh nghiệp', value: posting.company.name },
    { label: 'Kỳ thực tập', value: posting.term.name },
    { label: 'Số chỗ', value: posting.slots, numeric: true },
    { label: 'Địa điểm', value: posting.location },
    { label: 'Hình thức làm việc', value: WORK_MODE[posting.workMode] },
    { label: 'Hạn nộp hồ sơ', value: formatDate(posting.applicationDeadline), numeric: true },
    { label: 'Thời gian thực tập', value: formatDateRange(posting.startDate, posting.endDate), numeric: true },
  ]
  if (showSubmitted) facts.push({ label: 'Ngày gửi duyệt', value: formatDateTime(posting.submittedAt), numeric: true })

  return (
    <div className={styles.facts}>
      <FactsGrid items={facts} />
      <section className={styles.text} aria-labelledby={`mo-ta-${posting.id}`}>
        <h2 id={`mo-ta-${posting.id}`} className={styles.textTitle}>Mô tả công việc</h2>
        <p className={styles.prose}>{posting.description}</p>
      </section>
      <section className={styles.text} aria-labelledby={`yeu-cau-${posting.id}`}>
        <h2 id={`yeu-cau-${posting.id}`} className={styles.textTitle}>Yêu cầu và kỹ năng</h2>
        <p className={styles.prose}>{posting.requirements}</p>
      </section>
    </div>
  )
}
