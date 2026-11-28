-- db/test-data-step12.sql  (TEST DATA for Step 12, run in the Neon SQL Editor as neondb_owner)
-- Safe to re-run: it deletes ONLY its own test claims (IDs 20000000-...-0000000001xx) and inserts them again.

-- 1. Reset the Step 12 test claims
DELETE FROM decisions   WHERE claim_id::text LIKE '20000000-0000-4000-8000-0000000001%';
DELETE FROM claim_items WHERE claim_id::text LIKE '20000000-0000-4000-8000-0000000001%';
DELETE FROM claims      WHERE id::text       LIKE '20000000-0000-4000-8000-0000000001%';

-- 2. Teams and users (the first 3 users already exist from Step 11.3)
INSERT INTO teams (id, name) VALUES
 ('10000000-0000-4000-8000-000000000001', 'Test team'),
 ('10000000-0000-4000-8000-000000000010', 'Test team B')
ON CONFLICT DO NOTHING;
INSERT INTO users (id, email, name, password_hash, role, team_id, line_manager_id) VALUES
 ('10000000-0000-4000-8000-000000000006', 'senior@test.g27',     'Test Senior Manager', 'not-a-login', 'manager',  '10000000-0000-4000-8000-000000000001', NULL),
 ('10000000-0000-4000-8000-000000000002', 'finance@test.g27',    'Test Finance',        'not-a-login', 'finance',  '10000000-0000-4000-8000-000000000001', NULL),
 ('10000000-0000-4000-8000-000000000003', 'manager@test.g27',    'Test Manager',        'not-a-login', 'manager',  '10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006'),
 ('10000000-0000-4000-8000-000000000004', 'employee@test.g27',   'Test Employee',       'not-a-login', 'employee', '10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003'),
 ('10000000-0000-4000-8000-000000000005', 'managerb@test.g27',   'Test Manager B',      'not-a-login', 'manager',  '10000000-0000-4000-8000-000000000010', NULL),
 ('10000000-0000-4000-8000-000000000007', 'employeeb@test.g27',  'Test Employee B',     'not-a-login', 'employee', '10000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000005')
ON CONFLICT DO NOTHING;
-- Test Manager reports to Test Senior Manager (used by AP-07)
UPDATE users SET line_manager_id = '10000000-0000-4000-8000-000000000006'
 WHERE id = '10000000-0000-4000-8000-000000000003';

-- 3. One claim per test
INSERT INTO claims (id, employee_id, title, total_amount, amount_egp, policy_flag, status, routing, current_approver_id, round, submitted_at) VALUES
 -- C101: AP-01, AP-02, AP-04, AP-06, AP-11b, AP-15, AP-20, AP-21
 ('20000000-0000-4000-8000-000000000101', '10000000-0000-4000-8000-000000000004', 'AP Hotel night',        800,  800, 'ok',         'submitted', 'standard',     '10000000-0000-4000-8000-000000000003', 1, now()),
 -- C102: AP-05, AP-07 (the manager's own claim, routed to their line manager)
 ('20000000-0000-4000-8000-000000000102', '10000000-0000-4000-8000-000000000003', 'AP Manager conference', 900,  900, 'ok',         'submitted', 'standard',     '10000000-0000-4000-8000-000000000006', 1, now()),
 -- C103: AP-08 (claimant has no line manager, so finance_only)
 ('20000000-0000-4000-8000-000000000103', '10000000-0000-4000-8000-000000000006', 'AP Senior flight',      700,  700, 'ok',         'submitted', 'finance_only', NULL,                                   1, now()),
 -- C104: AP-09, AP-10 (over the limit)
 ('20000000-0000-4000-8000-000000000104', '10000000-0000-4000-8000-000000000004', 'AP Long taxi',          2500, 2500,'over_limit', 'submitted', 'standard',     '10000000-0000-4000-8000-000000000003', 1, now()),
 -- C105: AP-11a (still a draft)
 ('20000000-0000-4000-8000-000000000105', '10000000-0000-4000-8000-000000000004', 'AP Draft claim',        100,  100, 'ok',         'draft',     'standard',     NULL,                                   1, NULL),
 -- C106: AP-19, AP-12 (return, then resubmit)
 ('20000000-0000-4000-8000-000000000106', '10000000-0000-4000-8000-000000000004', 'AP Missing receipt',    300,  300, 'ok',         'submitted', 'standard',     '10000000-0000-4000-8000-000000000003', 1, now()),
 -- C107: AP-13 (already in round 3)
 ('20000000-0000-4000-8000-000000000107', '10000000-0000-4000-8000-000000000004', 'AP Third round',        300,  300, 'ok',         'submitted', 'standard',     '10000000-0000-4000-8000-000000000003', 3, now()),
 -- C108: AP-14 (finance approved, but a holiday item is not reviewed yet)
 ('20000000-0000-4000-8000-000000000108', '10000000-0000-4000-8000-000000000004', 'AP Holiday dinner',     500,  500, 'ok',         'finance_approved', 'standard', NULL,                                1, now());

INSERT INTO claim_items (claim_id, category_id, description, expense_date, amount, amount_egp, date_flag)
SELECT '20000000-0000-4000-8000-000000000108', id, 'Dinner on a public holiday', '2026-10-06', 500, 500, 'holiday'
  FROM categories WHERE name = 'Travel';

-- 4. Check: 8 rows
SELECT right(id::text, 3) AS c, title, status, routing, round, policy_flag FROM claims
 WHERE id::text LIKE '20000000-0000-4000-8000-0000000001%' ORDER BY id;
