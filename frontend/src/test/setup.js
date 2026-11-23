import '@testing-library/jest-dom/vitest'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { cleanup, configure } from '@testing-library/react'
import { LECTURERS, PROFILE, server, state } from './server.js'
import { seedPostings } from './postingsFixture.js'
import { seedApplications } from './applicationsFixture.js'
import { seedPlacements } from './placementsFixture.js'
import { seedTerms } from './termsFixture.js'
import { seedDocuments } from './documentsFixture.js'
import { seedMilestones, seedTemplate } from './milestonesFixture.js'
import { seedProgress } from './progressFixture.js'

// findBy* waits 1 s by default; a full parallel run on a slower machine needs a little longer.
configure({ asyncUtilTimeout: 3000 })

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  cleanup()
  server.resetHandlers()
  state.session = null
  state.failLogout = false
  state.profile = { ...PROFILE }
  state.profileSaves = 0
  state.postings = seedPostings()
  state.applications = seedApplications()
  state.lecturers = LECTURERS
  state.supervised = [1]
  state.lastDecision = null
  state.placements = seedPlacements()
  state.placementHistory = {}
  state.terms = seedTerms()
  state.documents = seedDocuments()
  state.finalReports = []
  state.uploads = 0
  state.serverRefusesType = false
  state.milestones = seedMilestones()
  state.template = seedTemplate()
  state.completions = 0
  state.progress = seedProgress()
  state.cancellations = []
  state.evaluations = {}
  document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
})
afterAll(() => server.close())
