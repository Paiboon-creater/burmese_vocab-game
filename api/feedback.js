// Secure Server-Side Vercel API Proxy for Player Feedback / Bug & Vocabulary Reports
// Uses SUPABASE_URL and SUPABASE_KEY from Vercel Environment Variables only (never exposed to browsers)

const ALLOWED_CATEGORIES = new Set([
  "คำศัพท์/คำแปลผิด",
  "คำอ่านไม่ตรง",
  "ปัญหาการใช้งาน/บั๊ก",
  "เสนอแนะเพิ่มเติม",
]);

function getServerSupabaseConfig() {
  const url = String(process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = String(process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY || "").trim();
  return { url, key, enabled: Boolean(url && key && url.startsWith("https://")) };
}

module.exports = async function handler(req, res) {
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
        `${cfg.url}/rest/v1/burmese_game_feedback?select=id,player_name,category,level_no,word_mm,word_th,word_pron,message,created_at&order=created_at.desc&limit=30`,
        { method: "GET", headers }
      );
      if (!supaRes.ok) {
        return res.status(200).json({ source: "local", rows: [] });
      }
      const rows = await supaRes.json();
      return res.status(200).json({
        source: "cloud",
        rows: Array.isArray(rows) ? rows : [],
      });
    }

    if (req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      const playerName = String(body.player_name || "ผู้เล่น").trim().slice(0, 30) || "ผู้เล่น";
      const category = ALLOWED_CATEGORIES.has(body.category)
        ? body.category
        : "เสนอแนะเพิ่มเติม";
      const rawLevel = Number(body.level_no);
      const levelNo =
        Number.isInteger(rawLevel) && rawLevel >= 1 && rawLevel <= 200 ? rawLevel : null;
      const wordMm = String(body.word_mm || "").trim().slice(0, 120);
      const wordTh = String(body.word_th || "").trim().slice(0, 120);
      const wordPron = String(body.word_pron || "").trim().slice(0, 120);
      const message = String(body.message || "").trim().slice(0, 500);

      if (!message) {
        return res.status(400).json({ ok: false, error: "กรุณาพิมพ์ข้อความแจ้งปัญหาหรือข้อเสนอแนะ" });
      }

      const payload = {
        player_name: playerName,
        category,
        level_no: levelNo,
        word_mm: wordMm || null,
        word_th: wordTh || null,
        word_pron: wordPron || null,
        message,
        created_at: new Date().toISOString(),
      };

      const supaRes = await fetch(`${cfg.url}/rest/v1/burmese_game_feedback`, {
        method: "POST",
        headers: {
          ...headers,
          Prefer: "return=minimal",
        },
        body: JSON.stringify(payload),
      });

      return res.status(supaRes.ok ? 200 : 502).json({ ok: supaRes.ok });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  } catch {
    return res.status(200).json(req.method === "GET" ? { source: "local", rows: [] } : { ok: false });
  }
};
