// CME (Centre for Multidisciplinary Education) B.S. programme rules,
// taken from "CME Structure 2026" (IDPC). Kept in one place so the
// CME page, the course filter and the course cards agree.

export const CME_TOTAL = 260
export const FIRST_YEAR_CREDITS = 64
export const BASKET_CREDITS = 6
export const MAX_DEPT_CREDITS = 30
export const LAB_CREDITS = 18

export const BASKETS = [
  { id: 'hss', name: 'Humanities & Social Sciences', short: 'HSS', codes: ['HS213'], match: (c) => /^HS1\d\d$/.test(c), note: 'Any HS1xx other than your first-year HSS course, or HS213' },
  { id: 'design', name: 'Design', short: 'Design', codes: ['DE250', 'DE344', 'DE346', 'DE6103'] },
  { id: 'mgmt', name: 'Management', short: 'Mgmt', codes: ['SOM101', 'MG401', 'MG403', 'MG405', 'ENT101', 'ENT613'] },
  { id: 'econ', name: 'Economics', short: 'Econ', codes: ['EC101', 'EC403', 'EC411', 'EC416', 'EC457'] },
  { id: 'env', name: 'Environmental & Rural Studies', short: 'Env & Rural', codes: ['ES203', 'ES317', 'ES321', 'TD602', 'TD626', 'TD638'] },
  {
    id: 'engg',
    name: 'Engineering',
    short: 'Engg',
    codes: ['AE152', 'BB101', 'CE103', 'CL102', 'CS101', 'CS105', 'EE103', 'EE114', 'EN110', 'ME103', 'ME104', 'MM105'],
    note: 'Any DIC other than the one you did in first year',
  },
]

export const ENV_STUDIES = ['ES250', 'HS250']

const norm = (c) => String(c || '').replace(/\s+/g, '').toUpperCase()

export const basketOf = (code) => {
  const c = norm(code)
  return BASKETS.find((b) => b.codes.includes(c) || (b.match && b.match(c))) || null
}

// Concentrations: department lists follow the slide; "select" courses from other
// departments are decided by the IDPC, so this mapping is a guide, not a ruling.
export const CONCENTRATIONS = [
  { id: 'ns', name: 'Natural Sciences', depts: ['PH', 'CH', 'MA', 'BS', 'BB'], blurb: 'Physics, Chemistry, Mathematics, BSBE and select engineering courses' },
  { id: 'es', name: 'Engineering Sciences', depts: ['AE', 'CE', 'CL', 'CS', 'EE', 'EN', 'ES', 'ME', 'MM', 'MMM', 'IE', 'SC', 'GNR', 'DS', 'GS', 'GP'], blurb: 'Engineering departments and select science courses' },
  { id: 'ss', name: 'Social Sciences', depts: ['HS', 'EC', 'MG', 'PS', 'TD'], blurb: 'HSS, SOM, CPS, CTARA, CUSE and select courses' },
  { id: 'ad', name: 'Art & Design', depts: ['ID', 'DE'], blurb: 'IDC School of Design and select courses' },
]
export const concOf = (dept) => CONCENTRATIONS.find((c) => c.depts.includes(dept)) || null

// Sem 3–8 per the structure table. electives = elective slots in that semester.
export const SEMS = [
  { n: 3, target: 34, foundation: 3, electives: 1, seminar: 4, env: true },
  { n: 4, target: 34, foundation: 3, electives: 2, seminar: 4 },
  { n: 5, target: 34, electives: 5, seminar: 4 },
  { n: 6, target: 34, electives: 5, seminar: 4 },
  { n: 7, target: 30, electives: 4, project: 6 },
  { n: 8, target: 30, electives: 4, project: 6 },
]

export const semLabel = (n, startYear = 2025) => {
  const y = startYear + Math.floor((n - 1) / 2)
  return n % 2 ? `Autumn ${y}` : `Spring ${y + 1}`
}

export const IDPC = [
  ['Archak Mittal', 'CE'], ['Ashutosh Gandhi', 'MEMS'], ['Girish Dalvi', 'IDC'], ['Rohan Chinwadkar', 'SOM'],
  ['Suyash Awate', 'CSE'], ['Prasad Bokil', 'IDC'], ['Prasanna Gandhi', 'ME'], ['Arindam Chowdhry', 'CHEM'],
  ['Swati Patankar', 'BSBE'], ['Malhar Kulkarni', 'HSS'], ['Neeta Kanekar', 'BSBE'], ['Amber Shrivatsva', 'ME'],
]

// kinds of entries in "My courses"
export const KINDS = {
  foundation: 'Foundation',
  env: 'Env. studies',
  elective: 'Elective',
  seminar: 'Seminar',
  project: 'Project',
  lab: 'Lab / SLP / PT',
  other: 'Other',
}

export const kindOf = (code) => {
  const c = norm(code)
  if (ENV_STUDIES.includes(c)) return 'env'
  if (basketOf(c)) return 'foundation'
  return 'elective'
}

export const CME_KEY = 'cf-cme-v1'
export const CME_DEFAULT = { startYear: 2025, firstYearDone: true, currentSem: 4, conc: null, minor: null, courses: [] }
// course entry: { id, code, title, cr, dept, sem, done, kind, basket? }
