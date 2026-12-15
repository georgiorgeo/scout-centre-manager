// Shapes of the server's JSON. Kept by hand to match the Java records;
// the full description is served at /v3/api-docs.

export type Role = 'LEADER' | 'CO_MANAGER'

export interface Membership {
  centreId: string
  centreName: string
  category: string
  role: Role
  contactPhone: string | null
  contactEmail: string | null
}

export interface Member {
  userId: string
  email: string
  displayName: string
  role: Role
}

export interface Me {
  id: string
  email: string
  displayName: string
  memberships: Membership[]
}

// ---- inventory ----

export interface Category {
  id: string
  name: string
  sortOrder: number
}

export interface Item {
  id: string
  categoryId: string
  name: string
  unit: string
  location: string | null
  notes: string | null
  lendable: boolean
  archived: boolean
  lastQuantity: number | null
  lastCountLabel: string | null
  updatedAt?: string
}

export type UnitState = 'OK' | 'EMPTY' | 'BROKEN' | 'MISSING'

/** A piece of an item: one thing that looks different, or several identical ones (copies). */
export interface Unit {
  id: string
  itemId: string
  label: string | null
  state: UnitState
  serviceDue: string | null
  expiresOn: string | null
  notes: string | null
  copies: number
  position: number
  photoId: string | null
}

export interface Alert {
  unit: Unit
  itemName: string
  reasons: string[]
}

export interface CountLine {
  id: string
  itemId: string
  /** The piece counted, or null for the whole item (or what has no row of its own). */
  unitId: string | null
  quantity: number
  note: string | null
  countedAt: string
  countedBy?: string
}

export interface Count {
  id: string
  label: string
  startedOn: string
  closedAt: string | null
  lines: CountLine[]
}

// ---- bookings ----

export type SpaceKind = 'PLATEAU' | 'DORM' | 'KITCHEN' | 'HYGIENE' | 'BUILDING' | 'OTHER'

export interface Space {
  id: string
  name: string
  kind: SpaceKind
  capacity: number | null
  active: boolean
}

export type FeeBasis = 'PER_PERSON_NIGHT' | 'PER_NIGHT' | 'PER_DAY' | 'FLAT'

export interface Fee {
  id: string
  name: string
  basis: FeeBasis
  amount: number
  active: boolean
}

export type BookingStatus = 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED'
export type StayType = 'REFUGE' | 'HOSTEL' | 'OUTDOOR'
export type Branch = 'ADULT_LEADERS' | 'VENTURERS' | 'SCOUTS' | 'CUBS' | 'EKS' | 'OTHER'

export interface Headcount {
  branch: Branch
  men: number
  women: number
}

export interface Payment {
  id: string
  kind: 'DEPOSIT' | 'BALANCE' | 'DAMAGE' | 'REFUND'
  method: 'EBANKING' | 'CASH'
  amount: number
  receiptNo: string | null
  paidOn: string
  note: string | null
}

export interface Loan {
  id: string
  itemId: string
  itemName: string
  quantityOut: number
  quantityReturned: number | null
  lentOn: string
  returnedOn: string | null
  note: string | null
}

export interface Participant {
  id: string
  fullName: string
  sepMemberNo: string | null
  minor: boolean
  guardianNames: string | null
  guardianPhone: string | null
  arrivedOn: string | null
  departedOn: string | null
}

/** What staff fill in from the group's application (T19 Annex 3). */
export interface BookingInput {
  priority: boolean
  applicantName: string
  applicantRole: string | null
  unitName: string
  regionalOffice: string | null
  purpose: string | null
  stayType: StayType
  arrival: string
  departure: string
  minors: number
  adults: number
  wantsPlateau: boolean
  wantsDorm: boolean
  wantsKitchen: boolean
  wantsTents: boolean
  otherMaterial: string | null
  rulesAccepted: boolean
  leaderName: string
  leaderPhone: string | null
  leaderEmail: string | null
  expectedTotal: number | null
  requestedOn: string
  fireDrillOn: string | null
  spaceIds: string[]
  headcounts: Headcount[]
}

export interface Booking extends BookingInput {
  id: string
  status: BookingStatus
  depositDue: number | null
  paidTotal: number
  decidedAt: string | null
  decisionNote: string | null
  approvalNo: string | null
  payments: Payment[]
  loans: Loan[]
}

export interface Season {
  year: number
  policeNotifiedOn: string | null
  evacuationPlanReviewedOn: string | null
}

export interface YearStatistics {
  year: number
  stays: number
  people: number
  personNights: number
  byBranch: { branch: Branch; men: number; women: number }[]
  byStayType: { stayType: StayType; stays: number; people: number; personNights: number }[]
}

// ---- yearly plan ----

export type LineKind = 'INCOME' | 'EXPENSE'
export type LineCategory = 'BOOKINGS' | 'GRANT' | 'MAINTENANCE' | 'EQUIPMENT' | 'OPERATING' | 'OTHER'

export interface PlanLine {
  id: string
  kind: LineKind
  category: LineCategory
  description: string
  planned: number
  actual: number | null
  sortOrder: number
}

export interface Plan {
  year: number
  status: 'DRAFT' | 'APPROVED'
  notes: string | null
  approvedAt: string | null
  plannedIncome: number
  plannedExpense: number
  actualIncome: number
  actualExpense: number
  recordedBookingIncome: number
  lines: PlanLine[]
}
