// Secure Server-Side Vercel API Proxy for Burmese Vocab Game Leaderboard
// Reads SUPABASE_URL and SUPABASE_KEY strictly from Vercel Environment Variables
// Never exposes database credentials to the browser and strictly restricts access to burmese_game_players only.

const ALLOWED_AVATARS = new Set(["🐘", "🐱", "🐼", "🐰", "🦊", "🐥", "🐸", "🐻"]);
const PLAYER_ID_REGEX = /^pl_[a-z0-9_]{6,40}$/i;

function getServerSupabaseConfig() {
  const url = String(process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = String(process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY || "").trim();
  return { url, key, enabled: Boolean(url && key && url.startsWith("https://")) };
}

function sanitizePassedLevels(arr) {
  if (!Array.isArray(arr)) return [];
  const valid = new Set();
  for (const v of arr) {
    const n = Number(v);
    if (Number.isInteger(n) && n >= 1 && n <= 200) {
      valid.add(n);
    }
  }
  return Array.from(valid).sort((a, b) => a - b);
}

module.exports = async function handler(req, res) {
  // Basic security headers
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");

  const cfg = getServerSupabaseConfig();
  if (!cfg.enabled) {
    if (req.method === "GET") {
      return res.status(200).json({ source: "local", rows: [] });
    }
    return res.status(200).json({ ok: false, mode: "local" });
  }

  const headers = {
    apikey: cfg.key,
    Authorization: `Bearer ${cfg.key}`,
    "Content-Type": "application/json",
  };

  try {
    if (req.method === "GET") {
      const supaRes = await fetch(
        `${cfg.url}/rest/v1/burmese_game_players?select=player_id,player_name,avatar,unlocked_level,passed_levels,total_correct,total_answered,updated_at&order=unlocked_level.desc,total_correct.desc&limit=50`,
        { method: "GET", headers }
      );
      if (!supaRes.ok) {
        return res.status(200).json({ source: "local", rows: [] });
      }
      const rows = await supaRes.json();
      const safeRows = Array.isArray(rows)
        ? rows.map((r) => ({
            id: String(r.player_id || ""),
            name: String(r.player_name || "ผู้เล่น").slice(0, 24),
            avatar: ALLOWED_AVATARS.has(r.avatar) ? r.avatar : "🐘",
            unlockedLevel: Math.min(200, Math.max(1, Number(r.unlocked_level) || 1)),
            passedCount: Array.isArray(r.passed_levels) ? r.passed_levels.length : 0,
            totalCorrect: Math.max(0, Number(r.total_correct) || 0),
            totalAnswered: Math.max(0, Number(r.total_answered) || 0),
          }))
        : [];
      return res.status(200).json({ source: "cloud", rows: safeRows });
    }

    if (req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      const playerId = String(body.player_id || "").trim();
      const playerName = String(body.player_name || "").trim().slice(0, 24);
      const avatar = ALLOWED_AVATARS.has(body.avatar) ? body.avatar : "🐘";
      const passedLevels = sanitizePassedLevels(body.passed_levels);
      const unlockedLevel = Math.min(200, Math.max(1, Math.min(Number(body.unlocked_level) || 1, passedLevels.length + 1)));
      const totalAnswered = Math.min(1000000, Math.max(0, Math.floor(Number(body.total_answered) || 0)));
      const totalCorrect = Math.min(totalAnswered, Math.max(0, Math.floor(Number(body.total_correct) || 0)));

      if (!PLAYER_ID_REGEX.test(playerId) || !playerName) {
        return res.status(400).json({ ok: false, error: "Invalid player data" });
      }

      const payload = {
        player_id: playerId,
        player_name: playerName,
        avatar,
        unlocked_level: unlockedLevel,
        passed_levels: passedLevels,
        total_correct: totalCorrect,
        total_answered: totalAnswered,
        updated_at: new Date().toISOString(),
      };

      const supaRes = await fetch(
        `${cfg.url}/rest/v1/burmese_game_players?on_conflict=player_id`,
        {
          method: "POST",
          headers: {
            ...headers,
            Prefer: "resolution=merge-duplicates,return=minimal",
          },
          body: JSON.stringify(payload),
        }
      );

      return res.status(supaRes.ok ? 200 : 502).json({ ok: supaRes.ok });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  } catch {
    return res.status(200).json(req.method === "GET" ? { source: "local", rows: [] } : { ok: false });
  }
};
