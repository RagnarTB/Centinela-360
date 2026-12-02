-- Datos base mínimos para operación inmediata (idempotente)
INSERT INTO users (id, full_name, email, phone, role, created_at) VALUES
('e2c440a8-6d2c-4157-a10c-500876af520a', 'Leonardo Tello Bustamante', 'leonardo.tello@centinela360.pe', '974123456', 'CITIZEN', now()),
('a1b2c3d4-e5f6-4a5b-8c9d-0123456789ab', 'Fabian Arroyo Cusman', 'fabian.arroyo@centinela360.pe', '974234567', 'OPERATOR', now()),
('b2c3d4e5-f6a7-4b6c-9d0e-1234567890bc', 'Oscar Pacherrez Piscoya', 'oscar.pacherrez@centinela360.pe', '974345678', 'PATROL', now()),
('c3d4e5f6-a7b8-4c7d-0e1f-2345678901cd', 'Santiago Otero Brenis', 'santiago.otero@centinela360.pe', '974456789', 'ADMIN', now()),
('00000000-0000-0000-0000-000000000001', 'Ciudadano Chiclayo', 'ciudadano@centinela360.pe', '974000360', 'CITIZEN', now())
ON CONFLICT (id) DO NOTHING;

INSERT INTO patrol_units (id, code, status, created_at) VALUES
('08272a1f-1286-490b-bfea-10bcfcf43862', 'U-01', 'DISPONIBLE', now()),
('067c31fb-3c46-4917-a2ec-35cbd54e1878', 'U-02', 'DISPONIBLE', now()),
('bdc91b66-9bb3-4de0-aa0f-f728e2db0b02', 'U-03', 'DISPONIBLE', now()),
('e5a19001-3321-4f11-9a00-728e2db0b044', 'U-04', 'DISPONIBLE', now())
ON CONFLICT (id) DO NOTHING;

INSERT INTO unit_locations (unit_id, location, recorded_at)
SELECT u.id, v.loc, now()
FROM (VALUES
    ('08272a1f-1286-490b-bfea-10bcfcf43862'::uuid, ST_SetSRID(ST_MakePoint(-79.8409, -6.7714), 4326)),
    ('067c31fb-3c46-4917-a2ec-35cbd54e1878'::uuid, ST_SetSRID(ST_MakePoint(-79.8425, -6.7675), 4326)),
    ('bdc91b66-9bb3-4de0-aa0f-f728e2db0b02'::uuid, ST_SetSRID(ST_MakePoint(-79.8395, -6.7760), 4326)),
    ('e5a19001-3321-4f11-9a00-728e2db0b044'::uuid, ST_SetSRID(ST_MakePoint(-79.8520, -6.7580), 4326))
) AS v(id, loc)
JOIN patrol_units u ON u.id = v.id
WHERE NOT EXISTS (SELECT 1 FROM unit_locations ul WHERE ul.unit_id = u.id);
