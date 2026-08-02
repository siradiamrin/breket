-- ==========================================================
-- Indari Cup I 2026 — Supabase Schema & Seed Data
-- Jalankan SELURUH file ini sekali di Supabase SQL Editor
-- ==========================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==========================================================
-- DROP TABLES (untuk re-run bersih jika perlu)
-- ==========================================================
DROP TABLE IF EXISTS gallery_photos CASCADE;
DROP TABLE IF EXISTS tournament_history CASCADE;
DROP TABLE IF EXISTS bracket_matches CASCADE;
DROP TABLE IF EXISTS pool_matches CASCADE;
DROP TABLE IF EXISTS teams CASCADE;
DROP TABLE IF EXISTS pools CASCADE;
DROP TABLE IF EXISTS tournament_settings CASCADE;

-- ==========================================================
-- CREATE TABLES
-- ==========================================================

-- Pengaturan turnamen (nama, logo)
CREATE TABLE tournament_settings (
  id         INTEGER PRIMARY KEY DEFAULT 1,
  tournament_name TEXT NOT NULL DEFAULT 'Indari Cup I 2026',
  logo_url   TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT single_row CHECK (id = 1)
);

-- Pool / Grup
CREATE TABLE pools (
  id   SERIAL PRIMARY KEY,
  name TEXT NOT NULL  -- 'A', 'B', ..., 'H'
);

-- Tim
CREATE TABLE teams (
  id      SERIAL PRIMARY KEY,
  name    TEXT    NOT NULL,
  pool_id INTEGER NOT NULL REFERENCES pools(id)
);

-- Pertandingan pool (round-robin)
CREATE TABLE pool_matches (
  id         SERIAL PRIMARY KEY,
  pool_id    INTEGER NOT NULL REFERENCES pools(id),
  team1_id   INTEGER NOT NULL REFERENCES teams(id),
  team2_id   INTEGER NOT NULL REFERENCES teams(id),
  score1     INTEGER,                      -- skor tim 1
  score2     INTEGER,                      -- skor tim 2
  match_date TIMESTAMPTZ,                  -- opsional, bisa NULL
  venue      TEXT,                         -- opsional
  status     TEXT NOT NULL DEFAULT 'scheduled'
             CHECK (status IN ('scheduled','live','finished'))
);

-- Pertandingan babak gugur (bracket)
CREATE TABLE bracket_matches (
  id                  SERIAL PRIMARY KEY,
  round               TEXT NOT NULL
                      CHECK (round IN ('r16','qf','sf','final','3rd')),
  position            INTEGER NOT NULL,    -- urutan slot dalam bracket (1-16)
  team1_id            INTEGER REFERENCES teams(id),
  team2_id            INTEGER REFERENCES teams(id),
  score1              INTEGER,
  score2              INTEGER,
  winner_id           INTEGER REFERENCES teams(id),
  loser_id            INTEGER REFERENCES teams(id),
  next_match_id       INTEGER REFERENCES bracket_matches(id),
  next_slot           TEXT CHECK (next_slot IN ('home','away')),   -- posisi pemenang di match berikutnya
  loser_next_match_id INTEGER REFERENCES bracket_matches(id),      -- untuk SF → laga 3rd
  loser_next_slot     TEXT CHECK (loser_next_slot IN ('home','away')),
  match_date          TIMESTAMPTZ,
  venue               TEXT,
  status              TEXT NOT NULL DEFAULT 'scheduled'
                      CHECK (status IN ('scheduled','live','finished'))
);

-- Riwayat juara
CREATE TABLE tournament_history (
  id              SERIAL PRIMARY KEY,
  edition         TEXT  NOT NULL,   -- 'Indari Cup I', 'Indari Cup II', dst.
  year            INTEGER NOT NULL,
  final_date      DATE,
  champion_name   TEXT,
  runner_up_name  TEXT,
  third_place_name TEXT,
  photo_url       TEXT,             -- foto utama (dari Storage)
  note            TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Galeri foto per edisi (opsional, lebih dari 1 foto)
CREATE TABLE gallery_photos (
  id         SERIAL PRIMARY KEY,
  history_id INTEGER NOT NULL REFERENCES tournament_history(id) ON DELETE CASCADE,
  photo_url  TEXT NOT NULL,
  caption    TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================================
-- ROW LEVEL SECURITY
-- ==========================================================

ALTER TABLE tournament_settings  ENABLE ROW LEVEL SECURITY;
ALTER TABLE pools                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE pool_matches          ENABLE ROW LEVEL SECURITY;
ALTER TABLE bracket_matches       ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_history    ENABLE ROW LEVEL SECURITY;
ALTER TABLE gallery_photos        ENABLE ROW LEVEL SECURITY;

-- Publik bisa baca semua tabel
CREATE POLICY "public_read_settings"       ON tournament_settings  FOR SELECT USING (true);
CREATE POLICY "public_read_pools"          ON pools                FOR SELECT USING (true);
CREATE POLICY "public_read_teams"          ON teams                FOR SELECT USING (true);
CREATE POLICY "public_read_pool_matches"   ON pool_matches         FOR SELECT USING (true);
CREATE POLICY "public_read_bracket"        ON bracket_matches      FOR SELECT USING (true);
CREATE POLICY "public_read_history"        ON tournament_history   FOR SELECT USING (true);
CREATE POLICY "public_read_gallery"        ON gallery_photos       FOR SELECT USING (true);

-- Admin (authenticated) bisa INSERT/UPDATE/DELETE
CREATE POLICY "admin_all_settings"         ON tournament_settings  FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "admin_all_pools"            ON pools                FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "admin_all_teams"            ON teams                FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "admin_all_pool_matches"     ON pool_matches         FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "admin_all_bracket"          ON bracket_matches      FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "admin_all_history"          ON tournament_history   FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "admin_all_gallery"          ON gallery_photos       FOR ALL USING (auth.role() = 'authenticated');

-- ==========================================================
-- SEED DATA
-- ==========================================================

-- Pengaturan turnamen
INSERT INTO tournament_settings (id, tournament_name)
VALUES (1, 'Indari Cup I 2026')
ON CONFLICT (id) DO NOTHING;

-- Pools A-H
INSERT INTO pools (name) VALUES ('A'),('B'),('C'),('D'),('E'),('F'),('G'),('H');

-- Tim (pool_id 1=A, 2=B, ..., 8=H)
INSERT INTO teams (name, pool_id) VALUES
  -- Pool A (id 1-3)
  ('Marasai',        1),
  ('Tromol 55',      1),
  ('2K22 Tacecer',   1),
  -- Pool B (id 4-6)
  ('White Coffi',    2),
  ('GLBJ',           2),
  ('Ngofa Dano',     2),
  -- Pool C (id 7-9)
  ('Indari Muda',    3),
  ('Pomakomote',     3),
  ('Wetmar',         3),
  -- Pool D (id 10-12)
  ('Marfin',         4),
  ('B A M',          4),
  ('Tunas Muda',     4),
  -- Pool E (id 13-15)
  ('G D K',          5),
  ('RT.03',          5),
  ('Pemdes Nondang', 5),
  -- Pool F (id 16-18)
  ('Ojek Star',      6),
  ('Cakapus',        6),
  ('Cokkata',        6),
  -- Pool G (id 19-21)
  ('Nondang',        7),
  ('Sederhana',      7),
  ('Kokotu',         7),
  -- Pool H (id 22-24)
  ('Polsek',         8),
  ('Kelapa Tiga',    8),
  ('Tiga Putra',     8);

-- Pertandingan pool (round-robin: Tim1 vs Tim2, Tim2 vs Tim3, Tim1 vs Tim3)
INSERT INTO pool_matches (pool_id, team1_id, team2_id) VALUES
  -- Pool A (tim 1,2,3)
  (1, 1, 2), (1, 2, 3), (1, 1, 3),
  -- Pool B (tim 4,5,6)
  (2, 4, 5), (2, 5, 6), (2, 4, 6),
  -- Pool C (tim 7,8,9)
  (3, 7, 8), (3, 8, 9), (3, 7, 9),
  -- Pool D (tim 10,11,12)
  (4, 10, 11), (4, 11, 12), (4, 10, 12),
  -- Pool E (tim 13,14,15)
  (5, 13, 14), (5, 14, 15), (5, 13, 15),
  -- Pool F (tim 16,17,18)
  (6, 16, 17), (6, 17, 18), (6, 16, 18),
  -- Pool G (tim 19,20,21)
  (7, 19, 20), (7, 20, 21), (7, 19, 21),
  -- Pool H (tim 22,23,24)
  (8, 22, 23), (8, 23, 24), (8, 22, 24);

-- ==========================================================
-- BRACKET MATCHES (16 slot)
-- Posisi 1-8: R16, 9-12: QF, 13-14: SF, 15: Final, 16: 3rd
-- ==========================================================

-- Insert semua slot dulu (team1_id/team2_id NULL = TBD dari klasemen pool)
INSERT INTO bracket_matches (round, position) VALUES
  ('r16',   1), ('r16',   2), ('r16',   3), ('r16',   4),
  ('r16',   5), ('r16',   6), ('r16',   7), ('r16',   8),
  ('qf',    9), ('qf',   10), ('qf',   11), ('qf',   12),
  ('sf',   13), ('sf',   14),
  ('final',15),
  ('3rd',  16);

-- Update next_match_id (winner advance linkage)
-- R16 sisi kiri: pos 1-4
UPDATE bracket_matches SET next_match_id=(SELECT id FROM bracket_matches WHERE position=9),  next_slot='home' WHERE position=1;
UPDATE bracket_matches SET next_match_id=(SELECT id FROM bracket_matches WHERE position=9),  next_slot='away' WHERE position=2;
UPDATE bracket_matches SET next_match_id=(SELECT id FROM bracket_matches WHERE position=10), next_slot='home' WHERE position=3;
UPDATE bracket_matches SET next_match_id=(SELECT id FROM bracket_matches WHERE position=10), next_slot='away' WHERE position=4;
-- R16 sisi kanan: pos 5-8
UPDATE bracket_matches SET next_match_id=(SELECT id FROM bracket_matches WHERE position=11), next_slot='home' WHERE position=5;
UPDATE bracket_matches SET next_match_id=(SELECT id FROM bracket_matches WHERE position=11), next_slot='away' WHERE position=6;
UPDATE bracket_matches SET next_match_id=(SELECT id FROM bracket_matches WHERE position=12), next_slot='home' WHERE position=7;
UPDATE bracket_matches SET next_match_id=(SELECT id FROM bracket_matches WHERE position=12), next_slot='away' WHERE position=8;
-- QF → SF
UPDATE bracket_matches SET next_match_id=(SELECT id FROM bracket_matches WHERE position=13), next_slot='home' WHERE position=9;
UPDATE bracket_matches SET next_match_id=(SELECT id FROM bracket_matches WHERE position=13), next_slot='away' WHERE position=10;
UPDATE bracket_matches SET next_match_id=(SELECT id FROM bracket_matches WHERE position=14), next_slot='home' WHERE position=11;
UPDATE bracket_matches SET next_match_id=(SELECT id FROM bracket_matches WHERE position=14), next_slot='away' WHERE position=12;
-- SF → Final (pemenang) & 3rd place (yang kalah)
UPDATE bracket_matches SET
  next_match_id       = (SELECT id FROM bracket_matches WHERE position=15), next_slot='home',
  loser_next_match_id = (SELECT id FROM bracket_matches WHERE position=16), loser_next_slot='home'
WHERE position=13;
UPDATE bracket_matches SET
  next_match_id       = (SELECT id FROM bracket_matches WHERE position=15), next_slot='away',
  loser_next_match_id = (SELECT id FROM bracket_matches WHERE position=16), loser_next_slot='away'
WHERE position=14;

-- ==========================================================
-- STORAGE BUCKET (jalankan via Supabase dashboard atau API)
-- Buat bucket "tournament-photos" dengan setting:
--   Public bucket: true
--   Allowed MIME types: image/jpeg, image/png, image/webp
-- Atau jalankan via SQL:
-- INSERT INTO storage.buckets (id, name, public)
--   VALUES ('tournament-photos', 'tournament-photos', true)
--   ON CONFLICT DO NOTHING;
-- ==========================================================
