import { BriefcaseBusiness, ClipboardCheck, FileText, FolderOpen, House, Inbox, ListChecks, NotebookPen, Route, Search, Send, UserRound } from 'lucide-react'
import { vi } from '../strings/vi.js'

// Role sections and their sidebar destinations (PAGE-LAYOUTS §2). Only screens that are built are listed
// (DEC-06: no placeholder destinations). Later modules add their items here.
export const ROLE_HOME = {
  STUDENT: '/sv',
  COMPANY: '/dn',
  LECTURER: '/gv',
  COORDINATOR: '/dpv',
}

export const ROLE_NAV = {
  STUDENT: [
    { to: '/sv', label: vi.nav.home, icon: House, end: true },
    { to: '/sv/tin', label: vi.nav.browsePostings, icon: Search, end: false },
    { to: '/sv/don', label: vi.nav.myApplications, icon: Send, end: true },
    { to: '/sv/thuc-tap', label: vi.nav.myInternship, icon: BriefcaseBusiness, end: true },
    { to: '/sv/truy-vet', label: 'Truy vết quá trình', icon: Route, end: true }, // X-03, PAGE-LAYOUTS §2
    { to: '/sv/ket-qua', label: 'Kết quả thực tập', icon: BriefcaseBusiness, end: true },
    { to: '/sv/bao-cao', label: vi.nav.progress, icon: NotebookPen, end: false },
    { to: '/sv/tai-lieu', label: vi.nav.documents, icon: FolderOpen, end: true },
    { to: '/sv/ho-so', label: vi.nav.profile, icon: UserRound, end: true },
  ],
  COMPANY: [
    { to: '/dn', label: vi.nav.home, icon: House, end: true },
    { to: '/dn/tin', label: vi.nav.companyPostings, icon: FileText, end: false },
    { to: '/dn/sinh-vien', label: vi.nav.companyInterns, icon: UserRound, end: true },
  ],
  LECTURER: [{ to: '/gv', label: vi.nav.home, icon: House, end: true },
    { to: '/gv/sinh-vien', label: vi.nav.myStudents, icon: UserRound, end: true }],
  COORDINATOR: [
    { to: '/dpv', label: vi.nav.overview, icon: House, end: true },
    // count: a queue that needs action shows its size (DESIGN.md Navigation); computed by the server.
    { to: '/dpv/tin', label: vi.nav.reviewPostings, icon: ClipboardCheck, end: false, count: 'pendingPostings', countNoun: 'tin chờ duyệt' },
    { to: '/dpv/don', label: vi.nav.applications, icon: Inbox, end: false, count: 'pendingApplications', countNoun: 'đơn chờ xét duyệt' },
    { to: '/dpv/thuc-tap', label: vi.nav.placements, icon: FileText, end: false },
    { to: '/dpv/ky', label: vi.nav.terms, icon: ClipboardCheck, end: false },
    { to: '/dpv/mau-moc', label: vi.nav.milestoneTemplate, icon: ListChecks, end: true },
  ],
}

/** The role whose section owns a path, or null for shared or public paths. */
export function roleForPath(pathname) {
  const entry = Object.entries(ROLE_HOME).find(([, home]) => pathname === home || pathname.startsWith(`${home}/`))
  return entry ? entry[0] : null
}
