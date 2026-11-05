import { FactsGrid } from '../../components/FactsGrid.jsx'

/**
 * X-04 Hồ sơ sinh viên as facts (FR-08): the page body of /sinh-vien/:id and the left column of K-04.
 * Read-only; missing optional values print "—".
 */
export function StudentFacts({ student }) {
  return (
    <FactsGrid items={[
      { label: 'Họ và tên', value: student.fullName },
      { label: 'Mã số sinh viên', value: student.studentCode, numeric: true },
      { label: 'Lớp', value: student.className },
      { label: 'Ngành', value: student.major },
      { label: 'Số điện thoại', value: student.phone, numeric: true },
      // Full row: an email address must not break mid-word in a one-third column.
      { label: 'Email trường', value: student.email, wide: true },
      { label: 'Kỹ năng', value: student.skills, wide: true },
    ]} />
  )
}

/** "2212345 · MT22KH03 · Khoa học Máy tính", skipping what is missing. */
export function studentSubline(student) {
  return [student.studentCode, student.className, student.major].filter(Boolean).join(' · ')
}
