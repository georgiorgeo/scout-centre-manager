-- How groups reach the centre; printed on the approval letter (T19 Annex 4).
alter table centre add column contact_phone text;
alter table centre add column contact_email text;

-- Charges per day of stay for the whole group, such as fuel for the generator.
alter table fee drop constraint fee_basis_check;
alter table fee add constraint fee_basis_check check (basis in ('PER_PERSON_NIGHT', 'PER_NIGHT', 'PER_DAY', 'FLAT'));
