import { today } from '../api'
import type { Booking, BookingInput, Branch, Fee, FeeBasis } from '../types'

export const bookingUrls = (base: string) => ({
  list: (year: number) => `${base}/bookings?year=${year}`,
  one: (id: string) => `${base}/bookings/${id}`,
  spaces: `${base}/spaces`,
  fees: `${base}/fees`,
  statistics: (year: number) => `${base}/statistics?year=${year}`,
})

export const BRANCHES: Branch[] = ['ADULT_LEADERS', 'VENTURERS', 'SCOUTS', 'CUBS', 'EKS', 'OTHER']

const DAY = 24 * 60 * 60 * 1000

/** Nights between two ISO dates; a day visit is 0. */
export const nightsOf = (arrival: string, departure: string) =>
  Math.max(0, Math.round((Date.parse(departure) - Date.parse(arrival)) / DAY))

/** Days of the stay, counting both ends, as the application form asks. */
export const daysOf = (arrival: string, departure: string) => nightsOf(arrival, departure) + 1

export const peopleOf = (b: Pick<BookingInput, 'minors' | 'adults'>) => b.minors + b.adults

/** What the centre's active fees come to for a stay. Fees not per person are charged to the whole group. */
export function feeTotal(fees: Fee[], b: Pick<BookingInput, 'arrival' | 'departure' | 'minors' | 'adults'>) {
  const nights = nightsOf(b.arrival, b.departure)
  const units: Record<FeeBasis, number> = {
    PER_PERSON_NIGHT: peopleOf(b) * nights,
    PER_NIGHT: nights,
    PER_DAY: daysOf(b.arrival, b.departure),
    FLAT: 1,
  }
  const cents = fees.filter((f) => f.active).reduce((t, f) => t + Math.round(f.amount * 100) * units[f.basis], 0)
  return cents / 100
}

export function emptyBooking(): BookingInput {
  return {
    priority: false,
    applicantName: '',
    applicantRole: null,
    unitName: '',
    regionalOffice: null,
    purpose: null,
    stayType: 'REFUGE',
    arrival: today(),
    departure: today(),
    minors: 0,
    adults: 0,
    wantsPlateau: false,
    wantsDorm: false,
    wantsKitchen: false,
    wantsTents: false,
    otherMaterial: null,
    rulesAccepted: false,
    leaderName: '',
    leaderPhone: null,
    leaderEmail: null,
    expectedTotal: null,
    requestedOn: today(),
    fireDrillOn: null,
    spaceIds: [],
    headcounts: [],
  }
}

/** The fields the server accepts, taken from a booking it sent. */
export function toInput(b: Booking): BookingInput {
  return {
    priority: b.priority,
    applicantName: b.applicantName,
    applicantRole: b.applicantRole,
    unitName: b.unitName,
    regionalOffice: b.regionalOffice,
    purpose: b.purpose,
    stayType: b.stayType,
    arrival: b.arrival,
    departure: b.departure,
    minors: b.minors,
    adults: b.adults,
    wantsPlateau: b.wantsPlateau,
    wantsDorm: b.wantsDorm,
    wantsKitchen: b.wantsKitchen,
    wantsTents: b.wantsTents,
    otherMaterial: b.otherMaterial,
    rulesAccepted: b.rulesAccepted,
    leaderName: b.leaderName,
    leaderPhone: b.leaderPhone,
    leaderEmail: b.leaderEmail,
    expectedTotal: b.expectedTotal,
    requestedOn: b.requestedOn,
    fireDrillOn: b.fireDrillOn,
    spaceIds: b.spaceIds,
    headcounts: b.headcounts,
  }
}

export const isEditable = (b: Booking) => b.status === 'REQUESTED' || b.status === 'APPROVED'
