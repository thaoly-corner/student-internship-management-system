import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '../../api/http.js'
import { listTemplateItems, removeTemplateItem, saveTemplateItem } from '../../api/milestones.js'
import { Button } from '../../components/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { DataTable } from '../../components/DataTable.jsx'
import { Notice } from '../../components/Notice.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { TextArea } from '../../components/TextArea.jsx'
import { TextField } from '../../components/TextField.jsx'
import { vi } from '../../strings/vi.js'
import { checkMilestone } from './milestoneRules.js'
import styles from './milestones.module.css'

const RULE = 'Thay đổi áp dụng cho thực tập được duyệt sau thời điểm lưu; không thay đổi mốc của thực tập đã có.'

/** K-07 Mẫu mốc công việc (FR-36, Should). PA-33 (pending team review): edits reach only later placements. */
export function TemplatePage() {
  const client = useQueryClient()
  const items = useQuery({ queryKey: ['milestone-template'], queryFn: listTemplateItems })
  const [editing, setEditing] = useState(null) // 'new' or an item id
  const [removing, setRemoving] = useState(null)
  const [notice, setNotice] = useState('')

  async function saved(message) {
    setEditing(null)
    await client.invalidateQueries({ queryKey: ['milestone-template'] })
    setNotice(message)
  }
  async function confirmRemove() {
    try {
      await removeTemplateItem(removing)
    } catch (error) {
      await items.refetch()
      throw error
    }
    const title = removing.title
    setRemoving(null)
    await saved(`Đã xóa mốc “${title}” khỏi mẫu.`)
  }

  const columns = [
    { key: 'title', header: 'Tiêu đề', render: (t) => <span className={styles.title}>{t.title}</span> },
    { key: 'description', header: 'Mô tả', render: (t) => <span className={styles.description}>{t.description ?? '—'}</span> },
    { key: 'offset', header: 'Hạn (số ngày sau ngày bắt đầu)', numeric: true, render: (t) => t.dueOffsetDays },
    {
      key: 'actions', header: 'Thao tác', align: 'end', render: (t) => (
        <span className={styles.actions}>
          <Button variant="tertiary" onClick={() => { setNotice(''); setEditing(t.id) }} aria-label={`Sửa ${t.title}`}
            aria-expanded={editing === t.id} aria-controls="mau-moc-form">Sửa</Button>
          <Button variant="tertiary" onClick={() => { setNotice(''); setRemoving(t) }} aria-label={`Xóa ${t.title}`}>Xóa</Button>
        </span>
      ),
    },
  ]
  const current = editing && editing !== 'new' ? items.data?.find((t) => t.id === editing) : null

  return (
    <div className={styles.page}>
      <PageHeader title="Mẫu mốc công việc" subline={<span className={styles.rules}>{RULE}</span>}
        actions={!editing ? <Button variant="primary" onClick={() => { setNotice(''); setEditing('new') }}
          aria-expanded={false} aria-controls="mau-moc-form">Thêm mốc</Button> : undefined} />
      {notice && <Notice tone="success">{notice}</Notice>}
      {editing && (editing === 'new' || current) && (
        <TemplateForm key={editing} item={current} onCancel={() => setEditing(null)} onStale={() => items.refetch()}
          onDone={(item) => saved(current ? `Đã lưu mốc “${item.title}”.` : `Đã thêm mốc “${item.title}” vào mẫu.`)} />
      )}
      <DataTable caption="Mẫu mốc công việc" columns={columns} rows={items.data} rowKey={(t) => t.id}
        loading={items.isPending} error={items.isError ? 'Không tải được mẫu mốc công việc.' : undefined}
        onRetry={() => items.refetch()} emptyMessage="Mẫu chưa có mốc công việc nào." />
      <ConfirmDialog open={Boolean(removing)} title={removing ? `Xóa mốc “${removing.title}” khỏi mẫu?` : ''}
        confirmLabel="Xóa khỏi mẫu" busyLabel="Đang xóa…" danger onConfirm={confirmRemove} onClose={() => setRemoving(null)}>
        Thực tập được duyệt sau đó sẽ không có mốc này. Mốc đã sao chép vào các thực tập hiện có được giữ nguyên.
      </ConfirmDialog>
    </div>
  )
}

function TemplateForm({ item, onCancel, onDone, onStale }) {
  const [values, setValues] = useState({ title: item?.title ?? '', description: item?.description ?? '', offset: item ? String(item.dueOffsetDays) : '' })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (key, field) => (e) => { setValues((v) => ({ ...v, [key]: e.target.value })); setErrors((x) => { const r = { ...x }; delete r[field]; return r }) }

  async function submit(event) {
    event.preventDefault()
    setMessage('')
    const invalid = checkMilestone({ title: values.title, description: values.description })
    const offset = values.offset.trim()
    if (!offset) invalid.dueOffsetDays = 'Vui lòng nhập số ngày sau ngày bắt đầu.'
    else if (!/^\d+$/.test(offset) || Number(offset) > 3650) invalid.dueOffsetDays = 'Số ngày phải từ 0 đến 3.650.'
    setErrors(invalid)
    if (Object.keys(invalid).length) return
    setBusy(true)
    try {
      const result = await saveTemplateItem(item, { title: values.title.trim(), description: values.description.trim() || null, dueOffsetDays: Number(offset) })
      await onDone(result)
    } catch (failure) {
      if (failure instanceof ApiError && failure.fieldErrors.length) setErrors(Object.fromEntries(failure.fieldErrors.map((e) => [e.field, e.message])))
      else {
        setMessage(failure instanceof ApiError ? failure.message : vi.errors.network)
        if (failure instanceof ApiError && failure.status === 409) onStale()
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <form id="mau-moc-form" noValidate onSubmit={submit} className={styles.inlineForm} aria-label={item ? `Sửa ${item.title}` : 'Thêm mốc vào mẫu'}>
      {message && <p role="alert" className={styles.formError}>{message}</p>}
      <TextField id="mau-moc-tieu-de" label="Tiêu đề" required value={values.title} maxLength={200} error={errors.milestoneTitle}
        disabled={busy} onChange={set('title', 'milestoneTitle')} />
      <TextArea id="mau-moc-mo-ta" label="Mô tả" help="Không bắt buộc." value={values.description} maxLength={2000}
        error={errors.milestoneDescription} disabled={busy} onChange={set('description', 'milestoneDescription')} />
      <TextField id="mau-moc-so-ngay" label="Hạn (số ngày sau ngày bắt đầu)" required inputMode="numeric" className={styles.offset}
        value={values.offset} error={errors.dueOffsetDays} disabled={busy} onChange={set('offset', 'dueOffsetDays')} />
      <div className={styles.formActions}>
        <Button onClick={onCancel} disabled={busy}>Hủy bỏ</Button>
        <Button type="submit" variant="primary" busy={busy} busyLabel="Đang lưu…">{item ? 'Lưu mốc' : 'Thêm vào mẫu'}</Button>
      </div>
    </form>
  )
}
