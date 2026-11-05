import { useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { getStudentProfile } from '../../api/people.js'
import { ApiError } from '../../api/http.js'
import { PageHeader } from '../../components/PageHeader.jsx'
import { BlockError, Skeleton } from '../../components/States.jsx'
import { ErrorPage } from '../errors/ErrorPage.jsx'
import { StudentFacts, studentSubline } from './StudentFacts.jsx'
import styles from '../applications/applications.module.css'

/**
 * X-04 Hồ sơ sinh viên (chỉ xem) · /sinh-vien/:id · Lecturer (assigned students), Coordinator (FR-08).
 * The server decides scope: a Lecturer who does not supervise this student gets 403, shown as X-02.
 */
export function StudentProfilePage() {
  const { id } = useParams()
  const query = useQuery({ queryKey: ['students', 'profile', id], queryFn: () => getStudentProfile(id), retry: false })

  if (query.error instanceof ApiError && (query.error.status === 403 || query.error.status === 404)) {
    return <ErrorPage code={String(query.error.status)} />
  }
  return (
    <div className={styles.page}>
      {query.isPending && <div aria-busy="true"><Skeleton width={320} height={28} /></div>}
      {query.isError && <BlockError message="Không tải được hồ sơ sinh viên." onRetry={() => query.refetch()} />}
      {query.data && (
        <>
          <PageHeader title={query.data.fullName} subline={studentSubline(query.data) || 'Hồ sơ sinh viên'} />
          <section className={styles.panel} aria-label="Hồ sơ sinh viên">
            <StudentFacts student={query.data} />
          </section>
        </>
      )}
    </div>
  )
}
