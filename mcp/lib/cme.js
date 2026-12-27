// CME B.S. rules from "CME Structure 2026" (IDPC). Mirrors src/data/cme.js in the website.
export const TOTAL = 260
export const FIRST_YEAR = 64
export const BASKET_CR = 6
export const DEPT_CAP = 30
export const BASKETS = [
  { id: 'hss', name: 'Humanities & Social Sciences', codes: ['HS213'], hs1: true, note: 'Any HS1xx other than the one done in first year, or HS213' },
  { id: 'design', name: 'Design', codes: ['DE250', 'DE344', 'DE346', 'DE6103'] },
  { id: 'mgmt', name: 'Management', codes: ['SOM101', 'MG401', 'MG403', 'MG405', 'ENT101', 'ENT613'] },
  { id: 'econ', name: 'Economics', codes: ['EC101', 'EC403', 'EC411', 'EC416', 'EC457'] },
  { id: 'env', name: 'Environmental & Rural Studies', codes: ['ES203', 'ES317', 'ES321', 'TD602', 'TD626', 'TD638'] },
  { id: 'engg', name: 'Engineering', codes: ['AE152', 'BB101', 'CE103', 'CL102', 'CS101', 'CS105', 'EE103', 'EE114', 'EN110', 'ME103', 'ME104', 'MM105'], note: 'Any DIC other than the one done in first year' },
]
export const ENV_STUDIES = ['ES250', 'HS250']
export const basketOf = (c) => BASKETS.find((b) => b.codes.includes(c) || (b.hs1 && /^HS1\d\d$/.test(c))) || null
export const CONCENTRATIONS = [
  { id: 'natural_sciences', name: 'Natural Sciences', depts: ['PH', 'CH', 'MA', 'BS', 'BB'] },
  { id: 'engineering_sciences', name: 'Engineering Sciences', depts: ['AE', 'CE', 'CL', 'CS', 'EE', 'EN', 'ES', 'ME', 'MM', 'MMM', 'IE', 'SC', 'GNR', 'DS', 'GS', 'GP'] },
  { id: 'social_sciences', name: 'Social Sciences', depts: ['HS', 'EC', 'MG', 'PS', 'TD'] },
  { id: 'art_design', name: 'Art & Design', depts: ['ID'] },
]
export const RULES = {
  source: 'CME Structure 2026 (IDPC orientation slides, 25 March 2026)',
  total_credits: 260,
  first_year_credits: 64,
  semesters: {
    3: '34 cr: 3 foundation courses (18) + ES250 & HS250 (6) + 1 elective (6) + seminar (4)',
    4: '34 cr: 3 foundation courses (18) + 2 electives (12) + seminar (4)',
    5: '34 cr: 5 electives (30) + seminar (4)',
    6: '34 cr: 5 electives (30) + seminar (4)',
    7: '30 cr: 4 electives (24) + project (6)',
    8: '30 cr: 4 electives (24) + project (6)',
  },
  foundation: 'One basket course (6 credits) from each of the 6 baskets; no prerequisites needed',
  baskets: BASKETS.map((b) => ({ id: b.id, name: b.name, courses: b.codes.concat(b.hs1 ? ['HS1xx'] : []), note: b.note })),
  rules: [
    'Max 30 (core) credits from a single department, across the whole degree',
    'Electives are chosen in consultation with the faculty advisor (FacAd)',
    'Lab, SLP, PT & work visits: 18 credits that can replace any three elective slots',
    'A minor from another department is allowed, with no double counting between minor and foundation courses, and it must be outside the chosen concentration',
    'Concentration electives are subject to availability, prerequisites and department approval',
  ],
  concentrations: CONCENTRATIONS.map((c) => ({ id: c.id, name: `BS in ${c.name}`, departments: c.depts })),
  caveat: 'The department-to-concentration mapping is approximate: the IDPC decides which "select" courses count.',
}
