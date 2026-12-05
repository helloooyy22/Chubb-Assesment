INSERT INTO market (code, name, currency) VALUES
    ('SG', 'Singapore', 'SGD'),
    ('HK', 'Hong Kong', 'HKD'),
    ('AU', 'Australia', 'AUD'),
    ('MY', 'Malaysia', 'MYR'),
    ('TH', 'Thailand', 'THB'),
    ('ID', 'Indonesia', 'IDR');

INSERT INTO team (id, name, market_code) VALUES
    ('10000000-0000-0000-0000-000000000001', 'SG Claims', 'SG'),
    ('10000000-0000-0000-0000-000000000002', 'HK Claims', 'HK'),
    ('10000000-0000-0000-0000-000000000003', 'AU Claims', 'AU'),
    ('10000000-0000-0000-0000-000000000004', 'MY Claims', 'MY'),
    ('10000000-0000-0000-0000-000000000005', 'TH Claims', 'TH'),
    ('10000000-0000-0000-0000-000000000006', 'ID Claims', 'ID');

-- Password for every seeded user is 'password' (bcrypt, dev only).
INSERT INTO app_user (id, name, email, password_hash, role, team_id, market_code) VALUES
    ('20000000-0000-0000-0000-0000000000a1', 'Alex Tan', 'alex.claimant@example.com', '$2a$10$Yc.Wo6G2C1AfRnNRC6xAq.iRfmpP1nDyr7V8kNPuPqIyaEId4YTiC', 'CLAIMANT', NULL, NULL),
    ('20000000-0000-0000-0000-0000000000b1', 'Priya Nair', 'priya.sg@example.com', '$2a$10$Yc.Wo6G2C1AfRnNRC6xAq.iRfmpP1nDyr7V8kNPuPqIyaEId4YTiC', 'OFFICER', '10000000-0000-0000-0000-000000000001', 'SG'),
    ('20000000-0000-0000-0000-0000000000b2', 'Daniel Lim', 'daniel.sg@example.com', '$2a$10$Yc.Wo6G2C1AfRnNRC6xAq.iRfmpP1nDyr7V8kNPuPqIyaEId4YTiC', 'OFFICER', '10000000-0000-0000-0000-000000000001', 'SG'),
    ('20000000-0000-0000-0000-0000000000b3', 'Grace Wong', 'grace.hk@example.com', '$2a$10$Yc.Wo6G2C1AfRnNRC6xAq.iRfmpP1nDyr7V8kNPuPqIyaEId4YTiC', 'OFFICER', '10000000-0000-0000-0000-000000000002', 'HK'),
    ('20000000-0000-0000-0000-0000000000b4', 'Kenneth Cheung', 'kenneth.hk@example.com', '$2a$10$Yc.Wo6G2C1AfRnNRC6xAq.iRfmpP1nDyr7V8kNPuPqIyaEId4YTiC', 'OFFICER', '10000000-0000-0000-0000-000000000002', 'HK'),
    ('20000000-0000-0000-0000-0000000000c1', 'Maria Santos', 'maria.manager@example.com', '$2a$10$Yc.Wo6G2C1AfRnNRC6xAq.iRfmpP1nDyr7V8kNPuPqIyaEId4YTiC', 'MANAGER', NULL, NULL);

INSERT INTO policy (policy_number, holder_id, market_code, product_type, currency, sum_insured, valid_from, valid_to) VALUES
    ('POL-SG-M-1001', '20000000-0000-0000-0000-0000000000a1', 'SG', 'MOTOR',    'SGD', 100000.00,  '2026-01-01', '2030-12-31'),
    ('POL-SG-P-1002', '20000000-0000-0000-0000-0000000000a1', 'SG', 'PROPERTY', 'SGD', 500000.00,  '2026-01-01', '2030-12-31'),
    ('POL-HK-M-2001', '20000000-0000-0000-0000-0000000000a1', 'HK', 'MOTOR',    'HKD', 800000.00,  '2026-01-01', '2030-12-31'),
    ('POL-HK-P-2002', '20000000-0000-0000-0000-0000000000a1', 'HK', 'PROPERTY', 'HKD', 3000000.00, '2024-01-01', '2025-06-30');

-- Four example claims; claim 2 has been idle for more than 48 hours.
INSERT INTO claim (id, reference, policy_number, claimant_id, market_code, currency, type, incident_date, incident_location,
                   description, claimed_amount, reserve_amount, settled_amount, status, assigned_officer_id, team_id,
                   created_at, last_activity_at, version) VALUES
    ('30000000-0000-0000-0000-000000000001', 'CLM-SG-' || lpad(nextval('claim_reference_seq')::text, 6, '0'),
     'POL-SG-M-1001', '20000000-0000-0000-0000-0000000000a1', 'SG', 'SGD', 'MOTOR', CURRENT_DATE - 2,
     'PIE expressway near Tuas exit', 'Rear-ended while stopped in traffic; bumper and boot damaged.',
     4200.00, NULL, NULL, 'SUBMITTED', NULL, '10000000-0000-0000-0000-000000000001',
     now() - interval '3 hours', now() - interval '3 hours', 0),
    ('30000000-0000-0000-0000-000000000002', 'CLM-SG-' || lpad(nextval('claim_reference_seq')::text, 6, '0'),
     'POL-SG-P-1002', '20000000-0000-0000-0000-0000000000a1', 'SG', 'SGD', 'PROPERTY', CURRENT_DATE - 9,
     'Tampines Street 81, Singapore', 'Burst water pipe flooded the living room and damaged flooring and furniture.',
     18500.00, 15000.00, NULL, 'UNDER_REVIEW', '20000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-000000000001',
     now() - interval '6 days', now() - interval '5 days', 1),
    ('30000000-0000-0000-0000-000000000003', 'CLM-HK-' || lpad(nextval('claim_reference_seq')::text, 6, '0'),
     'POL-HK-M-2001', '20000000-0000-0000-0000-0000000000a1', 'HK', 'HKD', 'MOTOR', CURRENT_DATE - 5,
     'Nathan Road, Kowloon', 'Side collision at a junction; driver door and wing mirror damaged.',
     32000.00, 28000.00, NULL, 'AWAITING_INFO', '20000000-0000-0000-0000-0000000000b3', '10000000-0000-0000-0000-000000000002',
     now() - interval '4 days', now() - interval '1 day', 2),
    ('30000000-0000-0000-0000-000000000004', 'CLM-HK-' || lpad(nextval('claim_reference_seq')::text, 6, '0'),
     'POL-HK-P-2002', '20000000-0000-0000-0000-0000000000a1', 'HK', 'HKD', 'PROPERTY', DATE '2025-03-14',
     'Tsim Sha Tsui, Kowloon', 'Typhoon damage to balcony windows and interior water ingress.',
     80000.00, 75000.00, 72000.00, 'SETTLED', '20000000-0000-0000-0000-0000000000b3', '10000000-0000-0000-0000-000000000002',
     now() - interval '30 days', now() - interval '20 days', 4);

INSERT INTO info_request (id, claim_id, requested_by, question, requested_at, response, responded_at) VALUES
    ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-0000000000b3',
     'Please provide the other driver''s plate number and a short description of how the collision happened.',
     now() - interval '1 day', NULL, NULL);

INSERT INTO claim_history (id, claim_id, from_status, to_status, actor_id, reason, at) VALUES
    ('50000000-0000-0000-0000-000000000101', '30000000-0000-0000-0000-000000000001', NULL, 'SUBMITTED', '20000000-0000-0000-0000-0000000000a1', NULL, now() - interval '3 hours'),
    ('50000000-0000-0000-0000-000000000201', '30000000-0000-0000-0000-000000000002', NULL, 'SUBMITTED', '20000000-0000-0000-0000-0000000000a1', NULL, now() - interval '6 days'),
    ('50000000-0000-0000-0000-000000000202', '30000000-0000-0000-0000-000000000002', 'SUBMITTED', 'UNDER_REVIEW', '20000000-0000-0000-0000-0000000000b1', NULL, now() - interval '5 days'),
    ('50000000-0000-0000-0000-000000000301', '30000000-0000-0000-0000-000000000003', NULL, 'SUBMITTED', '20000000-0000-0000-0000-0000000000a1', NULL, now() - interval '4 days'),
    ('50000000-0000-0000-0000-000000000302', '30000000-0000-0000-0000-000000000003', 'SUBMITTED', 'UNDER_REVIEW', '20000000-0000-0000-0000-0000000000b3', NULL, now() - interval '3 days'),
    ('50000000-0000-0000-0000-000000000303', '30000000-0000-0000-0000-000000000003', 'UNDER_REVIEW', 'AWAITING_INFO', '20000000-0000-0000-0000-0000000000b3', 'Please provide the other driver''s plate number and a short description of how the collision happened.', now() - interval '1 day'),
    ('50000000-0000-0000-0000-000000000401', '30000000-0000-0000-0000-000000000004', NULL, 'SUBMITTED', '20000000-0000-0000-0000-0000000000a1', NULL, now() - interval '30 days'),
    ('50000000-0000-0000-0000-000000000402', '30000000-0000-0000-0000-000000000004', 'SUBMITTED', 'UNDER_REVIEW', '20000000-0000-0000-0000-0000000000b3', NULL, now() - interval '28 days'),
    ('50000000-0000-0000-0000-000000000403', '30000000-0000-0000-0000-000000000004', 'UNDER_REVIEW', 'APPROVED', '20000000-0000-0000-0000-0000000000b3', NULL, now() - interval '22 days'),
    ('50000000-0000-0000-0000-000000000404', '30000000-0000-0000-0000-000000000004', 'APPROVED', 'SETTLED', '20000000-0000-0000-0000-0000000000b3', NULL, now() - interval '20 days');
