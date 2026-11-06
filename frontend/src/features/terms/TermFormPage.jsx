import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getTerm, saveTerm } from '../../api/terms.js'
import { ApiError } from '../../api/http.js'
import { Breadcrumb } from '../../components/Breadcrumb.jsx'
import { Button, ButtonLink } from '../../components/Button.jsx'
import { DateField } from '../../components/DateField.jsx'
import { ErrorSummary } from '../../components/ErrorSummary.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { BlockError, Skeleton } from '../../components/States.jsx'
import { TextField } from '../../components/TextField.jsx'
import { useUnsavedGuard } from '../../lib/useUnsavedGuard.jsx'
import { vi } from '../../strings/vi.js'
import { ErrorPage } from '../errors/ErrorPage.jsx'
import styles from '../postings/postings.module.css'

const DATE_LABELS = { startDate: 'Ngày bắt đầu', endDate: 'Ngày kết thúc', applicationOpenDate: 'Ngày mở nhận đơn', applicationCloseDate: 'Ngày đóng nhận đơn' }
const fieldId = (key) => `ky-${key}`

export function TermFormPage() {
  const { id } = useParams()
  const query = useQuery({ queryKey: ['terms', 'detail', id], queryFn: () => getTerm(id), enabled: Boolean(id) })
  if (id && query.isPending) return <div aria-busy="true"><Skeleton height={32} width="60%" /></div>
  if (query.isError && query.error instanceof ApiError && query.error.status === 404) return <ErrorPage code="404" />
  if (query.isError) return <BlockError message="Không tải được kỳ thực tập." onRetry={() => query.refetch()} />
  return <TermForm key={id ?? 'new'} term={query.data} />
}

function TermForm({ term }) {
  const initial = { name: term?.name ?? '', ...Object.fromEntries(Object.keys(DATE_LABELS).map((key) => [key, term?.[key] ?? null])) }
  const [values, setValues] = useState(initial), [errors, setErrors] = useState({}), [message, setMessage] = useState(''), [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const summary = useRef(null), navigate = useNavigate(), client = useQueryClient()
  const dirty = JSON.stringify(values) !== JSON.stringify(initial)
  const leave = useUnsavedGuard(dirty && !busy && !saved, vi.common.leaveDialog)
  useEffect(() => { if (Object.keys(errors).length || message) summary.current?.focus() }, [errors, message])
  function set(key, value) { setValues((v) => ({ ...v, [key]: value })); setErrors((e) => { const next = { ...e }; delete next[key]; return next }) }
  async function submit(event) {
    event.preventDefault(); setMessage('')
    const invalid = {}
    if (!values.name.trim()) invalid.name = 'Vui lòng nhập tên kỳ thực tập.'
    if (values.name.trim().length > 60) invalid.name = 'Tên kỳ thực tập tối đa 60 ký tự.'
    Object.keys(DATE_LABELS).forEach((key) => { if (!values[key]) invalid[key] = `Vui lòng nhập ${DATE_LABELS[key].toLowerCase()}.` })
    if (values.startDate && values.endDate && values.endDate <= values.startDate) invalid.endDate = 'Ngày kết thúc phải sau ngày bắt đầu thực tập.'
    if (values.applicationOpenDate && values.applicationCloseDate && values.applicationCloseDate < values.applicationOpenDate) invalid.applicationCloseDate = 'Ngày đóng nhận đơn phải từ ngày mở nhận đơn trở đi.'
    setErrors(invalid)
    if (Object.keys(invalid).length) return
    setBusy(true)
    try {
      await saveTerm(term?.id, { ...values, name: values.name.trim(), version: term?.version })
      setSaved(true)
      await client.invalidateQueries({ queryKey: ['terms'] })
      navigate('/dpv/ky', { replace: true, state: { notice: term ? 'Đã lưu kỳ thực tập.' : 'Đã tạo kỳ thực tập. Trạng thái: Đang mở.' } })
    } catch (failure) {
      if (failure instanceof ApiError && failure.fieldErrors.length) setErrors(Object.fromEntries(failure.fieldErrors.map((e) => [e.field, e.message])))
      else setMessage(failure instanceof ApiError ? failure.message : vi.errors.network)
    } finally { setBusy(false) }
  }
  const errorList = [...Object.entries(errors).map(([key, value]) => ({ fieldId: fieldId(key), message: value })), ...(message ? [{ message }] : [])]
  return <div className={styles.page}>
    <Breadcrumb items={[{ to: '/dpv/ky', label: 'Quản lý kỳ thực tập' }]} current={term ? 'Sửa kỳ thực tập' : 'Tạo kỳ thực tập'} />
    <PageHeader title={term ? 'Sửa kỳ thực tập' : 'Tạo kỳ thực tập'} />
    <div className={styles.formLayout}>
      <form noValidate onSubmit={submit} className={styles.form}>
        {errorList.length > 0 && <ErrorSummary ref={summary} title={`Chưa lưu được. Vui lòng sửa ${errorList.length} lỗi:`} errors={errorList} />}
        <section className={styles.section} aria-labelledby="thong-tin-ky">
          <h2 id="thong-tin-ky" className={styles.sectionTitle}>Thông tin kỳ thực tập</h2>
          <TextField label="Tên kỳ thực tập" id={fieldId('name')} required value={values.name} maxLength={60} error={errors.name} disabled={busy} onChange={(e) => set('name', e.target.value)} />
          <div className={styles.grid}>
            {Object.entries(DATE_LABELS).map(([key, label]) => <DateField key={key} id={fieldId(key)} label={label} required value={values[key]} onChange={(value) => set(key, value)} error={errors[key]} disabled={busy} />)}
          </div>
        </section>
        <div className={styles.formActions}>
          <ButtonLink to="/dpv/ky">Về danh sách</ButtonLink>
          <Button type="submit" variant="primary" busy={busy} busyLabel="Đang lưu…">{term ? 'Lưu kỳ thực tập' : 'Tạo kỳ thực tập'}</Button>
        </div>
      </form>
      <aside className={styles.rules}>
        <h2 className={styles.panelTitle}>Lưu ý</h2>
        <p>Kỳ mới ở trạng thái Đang mở. Bạn có thể đóng kỳ từ danh sách.</p>
        <p>Ngày bắt đầu phải trước ngày kết thúc. Ngày đóng nhận đơn có thể trùng ngày mở nhận đơn.</p>
        <p>Đóng kỳ không xóa dữ liệu hoặc thay đổi trạng thái thực tập hiện có.</p>
      </aside>
    </div>
    {leave}
  </div>
}
