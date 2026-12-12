-- ============================================================================
-- ตาราง Supabase แบบปลอดภัยสำหรับเกม "มิงกะลาบา Quiz! (คำศัพท์พม่า 2,000 คำ)"
-- วิธีใช้: เปิด Supabase Dashboard -> SQL Editor -> วางโค้ดนี้แล้วกด Run
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.burmese_game_players (
  player_id TEXT PRIMARY KEY CHECK (char_length(player_id) BETWEEN 6 AND 60),
  player_name TEXT NOT NULL CHECK (char_length(trim(player_name)) BETWEEN 1 AND 30),
  avatar TEXT NOT NULL DEFAULT '🐘' CHECK (char_length(avatar) <= 8),
  unlocked_level INTEGER NOT NULL DEFAULT 1 CHECK (unlocked_level BETWEEN 1 AND 200),
  passed_levels INTEGER[] NOT NULL DEFAULT '{}',
  total_correct INTEGER NOT NULL DEFAULT 0 CHECK (total_correct >= 0),
  total_answered INTEGER NOT NULL DEFAULT 0 CHECK (total_answered >= total_correct),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- เปิด Row Level Security (ไม่อนุญาตให้ลบแถวข้อมูลจากฝั่ง API สาธารณะ)
ALTER TABLE public.burmese_game_players ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read leaderboard" ON public.burmese_game_players;
CREATE POLICY "Allow public read leaderboard"
  ON public.burmese_game_players
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow public insert player" ON public.burmese_game_players;
CREATE POLICY "Allow public insert player"
  ON public.burmese_game_players
  FOR INSERT
  WITH CHECK (
    unlocked_level BETWEEN 1 AND 200
    AND total_correct >= 0
    AND total_answered >= total_correct
  );

DROP POLICY IF EXISTS "Allow public update player" ON public.burmese_game_players;
CREATE POLICY "Allow public update player"
  ON public.burmese_game_players
  FOR UPDATE
  USING (true)
  WITH CHECK (
    unlocked_level BETWEEN 1 AND 200
    AND total_correct >= 0
    AND total_answered >= total_correct
  );

-- ไม่อนุญาตให้ลบข้อมูล (NO DELETE POLICY)
DROP POLICY IF EXISTS "Allow public delete player" ON public.burmese_game_players;

CREATE INDEX IF NOT EXISTS idx_burmese_players_rank
  ON public.burmese_game_players (unlocked_level DESC, total_correct DESC);
