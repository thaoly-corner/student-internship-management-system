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
        ],
      },
      { path: '/gv', element: <RequireRole role="LECTURER" />, children: [{ index: true, element: <RoleHome /> }] },
      {
        path: '/dpv',
        element: <RequireRole role="COORDINATOR" />,
        children: [
          { index: true, element: <RoleHome /> },
          { path: 'tin', element: <ReviewListPage /> },
          { path: 'tin/:id', element: <ReviewPage /> },
        ],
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
