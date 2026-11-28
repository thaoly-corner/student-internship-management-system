import { LegacyTraceRedirect, LifecyclePage, StudentResultsPage } from '../features/placements/LifecyclePage.jsx'
import { EvaluationPage } from '../features/evaluations/EvaluationPage.jsx'
import { ProgressDetailPage, ProgressFormPage } from '../features/progress/ProgressPages.jsx'
import { MyInternshipPage } from '../features/milestones/MyInternshipPage.jsx'
import { TemplatePage } from '../features/milestones/TemplatePage.jsx'
import { DocumentsPage } from '../features/documents/DocumentsPage.jsx'
import { RequireRole, RequireSession, RootRedirect, SharedShell } from './guards.jsx'
import { LoginPage } from '../features/auth/LoginPage.jsx'
import { ErrorPage } from '../features/errors/ErrorPage.jsx'
import { RoleHome } from '../features/home/RoleHome.jsx'
import { ProfilePage } from '../features/profile/ProfilePage.jsx'
import { CompanyPostingsPage } from '../features/postings/CompanyPostingsPage.jsx'
import { CompanyPostingPage } from '../features/postings/CompanyPostingPage.jsx'
import { PostingFormPage } from '../features/postings/PostingFormPage.jsx'
import { ReviewListPage } from '../features/postings/ReviewListPage.jsx'
import { ReviewPage } from '../features/postings/ReviewPage.jsx'
import { BrowsePostingsPage } from '../features/applications/BrowsePostingsPage.jsx'
import { StudentPostingPage } from '../features/applications/StudentPostingPage.jsx'
import { MyApplicationsPage } from '../features/applications/MyApplicationsPage.jsx'
import { ApplicationsListPage } from '../features/applications/ApplicationsListPage.jsx'
import { DecisionPage } from '../features/applications/DecisionPage.jsx'
import { StudentProfilePage } from '../features/students/StudentProfilePage.jsx'
import { PlacementsListPage } from '../features/placements/PlacementsListPage.jsx'
import { PlacementPage } from '../features/placements/PlacementPage.jsx'
import { CompanyDossierLayout, LecturerDossierLayout, LecturerProgressTab, MilestoneTabRedirect, PlacementOverview, StudentDossierLayout, StudentProgressTab, TraceTabRedirect } from '../features/placements/RoleDossiers.jsx'
import { TermsPage } from '../features/terms/TermsPage.jsx'
import { TermFormPage } from '../features/terms/TermFormPage.jsx'

/** Route map (ARCHITECTURE.md 7.2). Later modules add their screens under each role section. */
export const routes = [
  { path: '/', element: <RootRedirect /> },
  { path: '/dang-nhap', element: <LoginPage /> },
  {
    element: <SharedShell />,
    children: [{ path: '/loi/:code', element: <ErrorPage /> }],
  },
  {
    element: <RequireSession />,
    children: [
      {
        path: '/sv',
        element: <RequireRole role="STUDENT" />,
        children: [
          { index: true, element: <RoleHome /> },
          { path: 'ho-so', element: <ProfilePage /> },
          { path: 'tin', element: <BrowsePostingsPage /> },
          { path: 'tin/:id', element: <StudentPostingPage /> },
          { path: 'don', element: <MyApplicationsPage /> },
          // DEC-16: the placement dossier. Each inventory screen keeps its address and is one tab of it.
          {
            element: <StudentDossierLayout />,
            children: [
              { path: 'thuc-tap', element: <MyInternshipPage /> },
              { path: 'bao-cao', element: <StudentProgressTab /> },
              { path: 'bao-cao/moi', element: <ProgressFormPage /> },
              { path: 'bao-cao/:updateId/sua', element: <ProgressFormPage /> },
              { path: 'tai-lieu', element: <DocumentsPage /> },
              { path: 'truy-vet', element: <TraceTabRedirect /> },
              { path: 'ket-qua', element: <StudentResultsPage /> },
            ],
          },
        ],
      },
      {
        path: '/dn',
        element: <RequireRole role="COMPANY" />,
        children: [
          { index: true, element: <RoleHome /> },
          { path: 'tin', element: <CompanyPostingsPage /> },
          { path: 'tin/moi', element: <PostingFormPage /> },
          { path: 'tin/:id', element: <CompanyPostingPage /> },
          { path: 'tin/:id/sua', element: <PostingFormPage /> },
          { path: 'sinh-vien', element: <PlacementsListPage /> },
          {
            path: 'thuc-tap/:id',
            element: <CompanyDossierLayout />,
            children: [
              { index: true, element: <PlacementOverview /> },
              { path: 'danh-gia', element: <EvaluationPage /> },
              { path: 'truy-vet', element: <TraceTabRedirect /> },
            ],
          },
        ],
      },
      { path: '/gv', element: <RequireRole role="LECTURER" />, children: [
        { index: true, element: <RoleHome /> }, { path: 'sinh-vien', element: <PlacementsListPage /> },
        {
          path: 'thuc-tap/:id',
          element: <LecturerDossierLayout />,
          children: [
            { index: true, element: <PlacementOverview withProfile /> },
            { path: 'bao-cao', element: <LecturerProgressTab /> },
            { path: 'moc', element: <MilestoneTabRedirect /> },
            { path: 'danh-gia', element: <EvaluationPage /> },
            { path: 'truy-vet', element: <TraceTabRedirect /> },
          ],
        },
      ] },
      {
        path: '/dpv',
        element: <RequireRole role="COORDINATOR" />,
        children: [
          { index: true, element: <RoleHome /> },
          { path: 'tin', element: <ReviewListPage /> },
          { path: 'tin/:id', element: <ReviewPage /> },
          { path: 'don', element: <ApplicationsListPage /> },
          { path: 'don/:id', element: <DecisionPage /> },
          { path: 'thuc-tap', element: <PlacementsListPage /> },
          { path: 'thuc-tap/:id', element: <PlacementPage /> },
          { path: 'ky', element: <TermsPage /> },
          { path: 'mau-moc', element: <TemplatePage /> },
          { path: 'ky/moi', element: <TermFormPage /> },
          { path: 'ky/:id/sua', element: <TermFormPage /> },
        ],
      },
      // X-03 (PAGE-LAYOUTS): the Student's full page for any own placement; other roles go to their dossier's Tổng quan (DEC-17).
      // The earlier /lich-su address redirects so old links keep working.
      { path: '/thuc-tap/:id/truy-vet', element: <RequireRole roles={['STUDENT', 'COMPANY', 'LECTURER', 'COORDINATOR']} />, children: [{ index: true, element: <LifecyclePage /> }] },
      { path: '/thuc-tap/:id/lich-su', element: <LegacyTraceRedirect /> },
      // X-04 is shared by two roles; the server further limits a Lecturer to their own students (FR-08).
      // X-05 is shared by three roles; the server limits it to the own / assigned / any placement (FR-42).
      {
        path: '/thuc-tap/:id/bao-cao/:tuan',
        element: <RequireRole roles={['STUDENT', 'LECTURER', 'COORDINATOR']} />,
        children: [{ index: true, element: <ProgressDetailPage /> }],
      },
      {
        path: '/sinh-vien/:id',
        element: <RequireRole roles={['LECTURER', 'COORDINATOR']} />,
        children: [{ index: true, element: <StudentProfilePage /> }],
      },
    ],
  },
  // DEV ONLY: the M01 component gallery. import.meta.env.DEV is false in production builds, so the route and
  // its lazily imported module are dropped from the bundle.
  ...(import.meta.env.DEV
    ? [{ path: '/_thu-vien', lazy: () => import('../features/gallery/Gallery.jsx').then((m) => ({ Component: m.Gallery })) }]
    : []),
  {
    element: <SharedShell />,
    children: [{ path: '*', element: <ErrorPage code="404" /> }],
  },
]
