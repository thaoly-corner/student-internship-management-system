import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { listPostings, postingCounts } from '../../api/postings.js'
import { listTerms } from '../../api/terms.js'
import { useSession } from '../../app/session.jsx'
import { ButtonLink } from '../../components/Button.jsx'
import { CountGroup } from '../../components/CountGroup.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { BlockError, EmptyState, Skeleton } from '../../components/States.jsx'
import { formatDate, formatDateTime } from '../../lib/format.js'
import { vi } from '../../strings/vi.js'
import { POSTING_STATUS } from '../postings/postingLabels.js'
import styles from './home.module.css'

/**
 * Role homes S-01, C-01, L-01, K-01 (DEC-07). The Must core is the landing page after login (FR-01) with the
 * role's shortcuts (NFR-12); summary panels are Should (FR-68, FR-65) and appear only once their data exists, so
 * the I1 homes show postings and nothing that later modules will add (DEC-06: no placeholders).
 */
export function RoleHome() {
  const { user } = useSession()
  switch (user.role) {
    case 'COMPANY': return <CompanyHome user={user} />
    case 'COORDINATOR': return <CoordinatorHome user={user} />
    case 'LECTURER': return <BasicHome user={user} shortcuts={[]} />
    default: return <BasicHome user={user} shortcuts={[{ to: '/sv/ho-so', label: vi.nav.profile, note: 'Xem và cập nhật thông tin sinh viên.' }]} />
  }
}

function Shortcuts({ items }) {
  if (items.length === 0) return null
  return (
    <section className={styles.panel} aria-labelledby="loi-tat">
      <h2 id="loi-tat" className={styles.panelTitle}>Lối tắt</h2>
      <ul className={styles.shortcuts}>
        {items.map((item) => (
          <li key={item.to}>
            <Link to={item.to}>{item.label}</Link>
            {item.note && <span className={styles.meta}> · {item.note}</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** S-01 and L-01 in I1: the landing page and the role's built shortcuts only (their panels start in I2). */
function BasicHome({ user, shortcuts }) {
  return (
    <div className={styles.page}>
      <PageHeader title={vi.nav.home} subline={`${user.fullName} · ${vi.roles[user.role]}`} />
      <Shortcuts items={shortcuts} />
    </div>
  )
}

/** C-01: postings by status (FR-11 counts) and the rejected postings that need fixing. */
function CompanyHome({ user }) {
  const counts = useQuery({ queryKey: ['postings', 'counts'], queryFn: postingCounts })
  const rejected = useQuery({ queryKey: ['postings', 'list', 'REJECTED', 'home'], queryFn: () => listPostings({ status: 'REJECTED', size: 5 }) })

  const cells = ['PENDING', 'PUBLISHED', 'REJECTED', 'CLOSED'].map((status) => ({
    label: POSTING_STATUS[status].label,
    value: counts.data?.[status],
    to: `/dn/tin?trang-thai=${POSTING_STATUS[status].slug}`,
    noun: 'tin',
  }))

  return (
    <div className={styles.page}>
      <PageHeader title={vi.nav.home} subline={user.companyName ?? vi.roles.COMPANY}
        actions={<ButtonLink variant="primary" to="/dn/tin/moi">Tạo tin thực tập</ButtonLink>} />
      <CountGroup title="Tin thực tập theo trạng thái" cells={cells} loading={counts.isPending}
        error={counts.isError ? 'Không tải được số lượng tin.' : undefined} onRetry={() => counts.refetch()} />
      <section className={styles.panel} aria-labelledby="tin-can-sua">
        <div className={styles.panelHead}>
          <h2 id="tin-can-sua" className={styles.panelTitle}>Tin bị từ chối cần sửa</h2>
          {rejected.data?.total > 0 && <Link to="/dn/tin?trang-thai=bi-tu-choi">Xem tất cả ({rejected.data.total})</Link>}
        </div>
        {rejected.isPending && <div aria-busy="true"><Skeleton width="60%" /></div>}
        {rejected.isError && <BlockError message="Không tải được danh sách tin bị từ chối." onRetry={() => rejected.refetch()} />}
        {rejected.data && rejected.data.items.length === 0 && <EmptyState>Không có tin nào bị từ chối.</EmptyState>}
        {rejected.data && rejected.data.items.length > 0 && (
          <ul className={styles.rows}>
            {rejected.data.items.map((p) => (
              <li key={p.id} className={styles.row}>
                <span className={styles.rowMain}>
                  <Link to={`/dn/tin/${p.id}`}>{p.title}</Link>
                  <span className={styles.meta}>Lý do: {p.rejectionReason}</span>
                </span>
                <Link to={`/dn/tin/${p.id}/sua`} aria-label={`Sửa tin ${p.title}`}>Sửa và gửi lại</Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Shortcuts items={[{ to: '/dn/tin', label: vi.nav.companyPostings, note: 'Danh sách và trạng thái duyệt.' }]} />
    </div>
  )
}

/** K-01: what is waiting on the Coordinator. In I1 that is the Pending postings (FR-65, part). */
function CoordinatorHome() {
  const counts = useQuery({ queryKey: ['postings', 'counts'], queryFn: postingCounts })
  const queue = useQuery({ queryKey: ['postings', 'list', 'PENDING', 'home'], queryFn: () => listPostings({ status: 'PENDING', size: 5 }) })
  const terms = useQuery({ queryKey: ['terms', 'all'], queryFn: () => listTerms() })
  const openTerms = terms.data?.filter((t) => t.status === 'OPEN').map((t) => t.name).join(', ')

  return (
    <div className={styles.page}>
      <PageHeader title={vi.nav.overview} subline={openTerms ? `Kỳ đang mở: ${openTerms}` : undefined} />
      <CountGroup title="Việc đang chờ bạn" loading={counts.isPending}
        error={counts.isError ? 'Không tải được số lượng.' : undefined} onRetry={() => counts.refetch()}
        cells={[{ label: 'Tin chờ duyệt', value: counts.data?.PENDING, to: '/dpv/tin', noun: 'tin chờ duyệt' }]} />
      <section className={styles.panel} aria-labelledby="tin-cho-duyet">
        <div className={styles.panelHead}>
          <h2 id="tin-cho-duyet" className={styles.panelTitle}>Tin chờ duyệt lâu nhất</h2>
          {queue.data?.total > 0 && <Link to="/dpv/tin">Xem tất cả ({queue.data.total})</Link>}
        </div>
        {queue.isPending && <div aria-busy="true"><Skeleton width="60%" /></div>}
        {queue.isError && <BlockError message="Không tải được tin chờ duyệt." onRetry={() => queue.refetch()} />}
        {queue.data && queue.data.items.length === 0 && <EmptyState>Không có tin nào chờ duyệt.</EmptyState>}
        {queue.data && queue.data.items.length > 0 && (
          <ul className={styles.rows}>
            {queue.data.items.map((p) => (
              <li key={p.id} className={styles.row}>
                <span className={styles.rowMain}>
                  <Link to={`/dpv/tin/${p.id}`}>{p.title}</Link>
                  <span className={styles.meta}>{p.company.name} · hạn nộp <span className="num">{formatDate(p.applicationDeadline)}</span></span>
                </span>
                <span className={`${styles.meta} num`}>gửi {formatDateTime(p.submittedAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
