create table space (
    id        uuid primary key,
    centre_id uuid    not null references centre,
    name      text    not null,
    kind      text    not null check (kind in ('PLATEAU', 'DORM', 'KITCHEN', 'HYGIENE', 'BUILDING', 'OTHER')),
    capacity  int,
    active    boolean not null default true,
    unique (centre_id, name)
);

-- Fee table of the centre, set by its Εκτελεστική Επιτροπή.
create table fee (
    id        uuid primary key,
    centre_id uuid           not null references centre,
    name      text           not null,
    basis     text           not null check (basis in ('PER_PERSON_NIGHT', 'PER_NIGHT', 'FLAT')),
    amount    numeric(10, 2) not null check (amount >= 0),
    active    boolean        not null default true
);

-- T19 Annex 3 (application) and Annex 4 (approval) in one row.
create table booking (
    id              uuid primary key,
    centre_id       uuid        not null references centre,
    status          text        not null check (status in ('REQUESTED', 'APPROVED', 'REJECTED', 'CANCELLED', 'COMPLETED')),
    priority        boolean     not null default false,
    applicant_name  text        not null,
    applicant_role  text,
    unit_name       text        not null,
    regional_office text,
    purpose         text,
    stay_type       text        not null check (stay_type in ('REFUGE', 'HOSTEL', 'OUTDOOR')),
    arrival         date        not null,
    departure       date        not null,
    minors          int         not null check (minors >= 0),
    adults          int         not null check (adults >= 0),
    wants_plateau   boolean     not null default false,
    wants_dorm      boolean     not null default false,
    wants_kitchen   boolean     not null default false,
    wants_tents     boolean     not null default false,
    other_material  text,
    rules_accepted  boolean     not null default false,
    leader_name     text        not null,
    leader_phone    text,
    leader_email    text,
    expected_total  numeric(10, 2) check (expected_total >= 0),
    requested_on    date        not null,
    decided_at      timestamptz,
    decided_by      uuid references app_user,
    decision_note   text,
    approval_no     text,
    fire_drill_on   date,
    updated_at      timestamptz not null default now(),
    check (departure >= arrival)
);
create index booking_centre_arrival_idx on booking (centre_id, arrival);

create table booking_space (
    booking_id uuid not null references booking on delete cascade,
    space_id   uuid not null references space,
    primary key (booking_id, space_id)
);

-- T19 Annex 5 head counts.
create table booking_headcount (
    booking_id uuid not null references booking on delete cascade,
    branch     text not null check (branch in ('ADULT_LEADERS', 'VENTURERS', 'SCOUTS', 'CUBS', 'EKS', 'OTHER')),
    men        int  not null check (men >= 0),
    women      int  not null check (women >= 0),
    primary key (booking_id, branch)
);

-- Arrival roster. Holds personal data of minors: fake data only until the
-- data-protection paperwork is in place.
create table participant (
    id             uuid primary key,
    booking_id     uuid    not null references booking on delete cascade,
    full_name      text    not null,
    sep_member_no  text,
    minor          boolean not null,
    guardian_names text,
    guardian_phone text,
    arrived_on     date,
    departed_on    date
);
create index participant_booking_idx on participant (booking_id);

-- Money is recorded here, never processed.
create table payment (
    id         uuid primary key,
    booking_id uuid           not null references booking on delete cascade,
    kind       text           not null check (kind in ('DEPOSIT', 'BALANCE', 'DAMAGE', 'REFUND')),
    method     text           not null check (method in ('EBANKING', 'CASH')),
    amount     numeric(10, 2) not null check (amount > 0),
    receipt_no text,
    paid_on    date           not null,
    note       text
);
create index payment_booking_idx on payment (booking_id);

-- Equipment lent to a group and checked on return.
create table loan (
    id                uuid primary key,
    booking_id        uuid           not null references booking on delete cascade,
    item_id           uuid           not null references item,
    quantity_out      numeric(12, 3) not null check (quantity_out > 0),
    quantity_returned numeric(12, 3) check (quantity_returned >= 0),
    lent_on           date           not null,
    returned_on       date,
    note              text
);
create index loan_booking_idx on loan (booking_id);

-- Once-a-season duties from T19.
create table season_check (
    centre_id                   uuid not null references centre,
    year                        int  not null,
    police_notified_on          date,
    evacuation_plan_reviewed_on date,
    primary key (centre_id, year)
);
