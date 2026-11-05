import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createPosting, getPosting, updatePosting } from '../../api/postings.js'
import { listTerms } from '../../api/terms.js'
import { ApiError } from '../../api/http.js'
import { useSession } from '../../app/session.jsx'
import { Breadcrumb } from '../../components/Breadcrumb.jsx'
import { Button, ButtonLink } from '../../components/Button.jsx'
import { DateField } from '../../components/DateField.jsx'
import { ErrorSummary } from '../../components/ErrorSummary.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { Select } from '../../components/Select.jsx'
import { BlockError, EmptyState, Skeleton } from '../../components/States.jsx'
import { TextArea } from '../../components/TextArea.jsx'
import { TextField } from '../../components/TextField.jsx'
import { ErrorPage } from '../errors/ErrorPage.jsx'
import { useUnsavedGuard } from '../../lib/useUnsavedGuard.jsx'
import { vi } from '../../strings/vi.js'
import { WORK_MODE_OPTIONS } from './postingLabels.js'
import { isDirty, toBody, toValues, validate } from './postingForm.js'
import styles from './postings.module.css'

const fieldId = (field) => `tin-${field}`

/**
 * C-03 Tạo/sửa tin thực tập (FR-09, FR-10, FR-14). New postings start Pending; editing a Rejected posting sends
 * it back for review. Published and Closed postings cannot be edited (the server refuses; the page says so).
 */
export function PostingFormPage() {
  const { id } = useParams()
  const editing = Boolean(id)
  const terms = useQuery({ queryKey: ['terms', 'OPEN'], queryFn: () => listTerms() })
  const posting = useQuery({ queryKey: ['postings', 'detail', id], queryFn: () => getPosting(id), enabled: editing })

  if (editing && posting.isError && posting.error instanceof ApiError && posting.error.status === 404) return <ErrorPage code="404" />
  if (editing && posting.data && !posting.data.editable) return <Navigate to={`/dn/tin/${id}`} replace />

  const loading = terms.isPending || (editing && posting.isPending)
  const failed = terms.isError || (editing && posting.isError)

  return (
    <div className={styles.page}>
      <Breadcrumb items={[{ to: '/dn/tin', label: 'Tin thực tập của tôi' }]}
        current={editing ? (posting.data?.title ?? 'Sửa tin') : 'Tạo tin thực tập'} />
      <PageHeader title={editing ? 'Sửa tin thực tập' : 'Tạo tin thực tập'} />
      {loading && <div aria-busy="true" className={styles.stack}><Skeleton width={240} height={20} /><Skeleton height={40} /><Skeleton height={40} /></div>}
      {failed && <BlockError message="Không tải được dữ liệu của biểu mẫu." onRetry={() => { terms.refetch(); posting.refetch() }} />}
      {!loading && !failed && (
        terms.data.length === 0 && !editing
          ? <EmptyState>Hiện không có kỳ thực tập nào đang mở, nên chưa thể tạo tin mới.</EmptyState>
          : <PostingForm posting={editing ? posting.data : null} terms={terms.data} />
      )}
    </div>
  )
}

function PostingForm({ posting, terms }) {
  const { user } = useSession()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const initial = toValues(posting)
  const [values, setValues] = useState(initial)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const summaryRef = useRef(null)
  const rejected = posting?.status === 'REJECTED'
  const leaveGuard = useUnsavedGuard(isDirty(values, initial) && !busy, vi.common.leaveDialog)

  const errorList = [
    ...Object.entries(fieldErrors).map(([field, message]) => ({ fieldId: fieldId(field), message })),
    ...(formError ? [{ message: formError }] : []),
  ]
  useEffect(() => {
    if (errorList.length > 0) summaryRef.current?.focus()
  }, [fieldErrors, formError]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }))
    if (fieldErrors[field]) setFieldErrors(({ [field]: _removed, ...rest }) => rest)
  }
  const onText = (field) => (event) => set(field, event.target.value)

  async function submit(event) {
    event.preventDefault()
    setFormError('')
    const errors = validate(values)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return
    setBusy(true)
    try {
      const saved = posting
        ? await updatePosting(posting.id, toBody(values, posting.version))
        : await createPosting(toBody(values, null))
      await queryClient.invalidateQueries({ queryKey: ['postings'] })
      const notice = !posting ? 'Đã gửi tin để duyệt. Trạng thái: Chờ duyệt.'
        : rejected ? 'Đã lưu và gửi lại tin để duyệt. Trạng thái: Chờ duyệt.' : 'Đã lưu thay đổi.'
      navigate(`/dn/tin/${saved.id}`, { replace: true, state: { notice } })
    } catch (error) {
      setBusy(false)
      if (error instanceof ApiError && error.fieldErrors.length > 0) {
        setFieldErrors(Object.fromEntries(error.fieldErrors.map((item) => [item.field, item.message])))
      } else {
        setFormError(error instanceof ApiError ? error.message : vi.errors.network)
      }
    }
  }

  const termOptions = terms.map((term) => ({ value: String(term.id), label: term.name }))
  const onlyFormError = formError && Object.keys(fieldErrors).length === 0
  const submitLabel = !posting ? 'Gửi tin để duyệt' : rejected ? 'Lưu và gửi lại để duyệt' : 'Lưu thay đổi'

  return (
    <div className={styles.formLayout}>
      <form className={styles.form} onSubmit={submit} noValidate aria-labelledby="tin-muc">
        {errorList.length > 0 && (
          <ErrorSummary ref={summaryRef} title={onlyFormError ? formError : `Chưa lưu được. Vui lòng sửa ${errorList.length} lỗi:`}
            errors={onlyFormError ? [] : errorList} />
        )}
        <section className={styles.section}>
          <h2 id="tin-muc" className={styles.sectionTitle}>Thông tin tin thực tập</h2>
          <div className={styles.grid}>
            <div className={styles.wide}>
              <TextField label="Doanh nghiệp" value={posting?.company.name ?? user.companyName ?? ''} readOnly
                help="Tin được đăng dưới tên doanh nghiệp của tài khoản." />
            </div>
            <Select id={fieldId('termId')} label="Kỳ thực tập" required placeholder="Chọn kỳ thực tập" options={termOptions}
              value={values.termId} onChange={onText('termId')} error={fieldErrors.termId} />
            <TextField id={fieldId('slots')} label="Số chỗ" required type="number" min={1} max={1000} inputMode="numeric"
              className="num" value={values.slots} onChange={onText('slots')} error={fieldErrors.slots} />
            <div className={styles.wide}>
              <TextField id={fieldId('title')} label="Vị trí" required value={values.title} onChange={onText('title')}
                error={fieldErrors.title} help="Ví dụ: Thực tập sinh Phát triển Backend (Java)." />
            </div>
            <div className={styles.wide}>
              <TextArea id={fieldId('description')} label="Mô tả công việc" required value={values.description}
                onChange={onText('description')} error={fieldErrors.description} />
            </div>
            <div className={styles.wide}>
              <TextArea id={fieldId('requirements')} label="Yêu cầu và kỹ năng" required value={values.requirements}
                onChange={onText('requirements')} error={fieldErrors.requirements} />
            </div>
            <TextField id={fieldId('location')} label="Địa điểm" required value={values.location}
              onChange={onText('location')} error={fieldErrors.location} />
            <Select id={fieldId('workMode')} label="Hình thức làm việc" required placeholder="Chọn hình thức"
              options={WORK_MODE_OPTIONS} value={values.workMode} onChange={onText('workMode')} error={fieldErrors.workMode} />
            <DateField id={fieldId('applicationDeadline')} label="Hạn nộp hồ sơ" required value={values.applicationDeadline}
              onChange={(iso) => set('applicationDeadline', iso)} error={fieldErrors.applicationDeadline} />
            <div />
            <DateField id={fieldId('startDate')} label="Ngày bắt đầu thực tập" required value={values.startDate}
              onChange={(iso) => set('startDate', iso)} error={fieldErrors.startDate} />
            <DateField id={fieldId('endDate')} label="Ngày kết thúc thực tập" required value={values.endDate}
              onChange={(iso) => set('endDate', iso)} error={fieldErrors.endDate} />
          </div>
          <div className={styles.formActions}>
            <ButtonLink variant="tertiary" to={posting ? `/dn/tin/${posting.id}` : '/dn/tin'}>Hủy bỏ</ButtonLink>
            <Button type="submit" variant="primary" busy={busy} busyLabel="Đang gửi…">{submitLabel}</Button>
          </div>
        </section>
      </form>

      <aside className={styles.rules} aria-labelledby="tin-luu-y">
        <h2 id="tin-luu-y" className={styles.panelTitle}>Lưu ý</h2>
        {rejected && <p className={styles.reasonBox}><strong>Lý do từ chối: </strong>{posting.rejectionReason}</p>}
        <ul className={styles.ruleList}>
          <li>Tin mới ở trạng thái Chờ duyệt cho đến khi điều phối viên duyệt; sinh viên chưa thấy tin.</li>
          {rejected && <li>Lưu sẽ gửi lại tin để duyệt (Chờ duyệt).</li>}
          <li>Hạn nộp hồ sơ phải trước hoặc bằng ngày bắt đầu; ngày bắt đầu phải trước ngày kết thúc.</li>
          <li>Chỉ chọn được kỳ thực tập đang mở. Tin đã đăng không sửa được.</li>
        </ul>
      </aside>
      {leaveGuard}
    </div>
  )
}
