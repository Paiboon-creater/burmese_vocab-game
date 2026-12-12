// LocalStorage Multi-Player Manager + Secure Same-Origin API Leaderboard Sync
// Zero database URLs or API keys in client-side code!
(function (global) {
  const PLAYERS_KEY = "mm_quiz_players_v1";
  const ACTIVE_KEY = "mm_quiz_active_player_v1";
  const FEEDBACK_KEY = "mm_quiz_feedback_local_v1";
  const OLD_SUPA_OVERRIDE_KEY = "mm_quiz_supabase_override_v1";

  const AVATARS = ["🐘", "🐱", "🐼", "🐰", "🦊", "🐥", "🐸", "🐻"];

  // Clean up any legacy client-side Supabase key that might have been cached in localStorage
  try {
    localStorage.removeItem(OLD_SUPA_OVERRIDE_KEY);
  } catch {}

  function canUseCloudApi() {
    try {
      return window.location.protocol === "http:" || window.location.protocol === "https:";
    } catch {
      return false;
    }
  }

  function createPlayerObj(name, avatar = "🐘", hasNamed = false) {
    return {
      id: "pl_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7),
      name: (name || "ผู้เล่น 1").trim(),
      avatar: avatar || "🐘",
      hasNamed: Boolean(hasNamed),
      unlockedLevel: 1,
      passedLevels: [],
      bestScores: {},
      mistakes: [],
      totalCorrect: 0,
      totalAnswered: 0,
      updatedAt: new Date().toISOString(),
    };
  }

  function hasAnyNamedPlayer() {
    try {
      const raw = localStorage.getItem(PLAYERS_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.some((p) => p && p.hasNamed);
    } catch {
      return false;
    }
  }

  function loadPlayers() {
    try {
      const raw = localStorage.getItem(PLAYERS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((p) => ({
            ...createPlayerObj(p.name, p.avatar, p.hasNamed),
            ...p,
            passedLevels: Array.isArray(p.passedLevels) ? p.passedLevels : [],
            bestScores: p.bestScores && typeof p.bestScores === "object" ? p.bestScores : {},
            mistakes: Array.isArray(p.mistakes) ? p.mistakes : [],
          }));
        }
      }
    } catch {}
    const starter = [createPlayerObj("ผู้เล่น 1", "🐘", false)];
    savePlayers(starter);
    setActivePlayerId(starter[0].id);
    return starter;
  }

  function savePlayers(players) {
    try {
      localStorage.setItem(PLAYERS_KEY, JSON.stringify(players));
    } catch {}
  }

  function getActivePlayerId() {
    try {
      return localStorage.getItem(ACTIVE_KEY);
    } catch {
      return null;
    }
  }

  function setActivePlayerId(id) {
    try {
      localStorage.setItem(ACTIVE_KEY, id);
    } catch {}
  }

  function getActivePlayer() {
    const players = loadPlayers();
    const activeId = getActivePlayerId();
    const found = players.find((p) => p.id === activeId) || players[0];
    if (found && found.id !== activeId) setActivePlayerId(found.id);
    return found;
  }

  function updatePlayer(updated) {
    const players = loadPlayers();
    const idx = players.findIndex((p) => p.id === updated.id);
    const nextObj = { ...updated, updatedAt: new Date().toISOString() };
    if (idx >= 0) {
      players[idx] = nextObj;
    } else {
      players.push(nextObj);
    }
    savePlayers(players);
    syncPlayerToCloud(nextObj).catch(() => {});
    return nextObj;
  }

  function addPlayer(name, avatar) {
    const players = loadPlayers().filter((p) => p.hasNamed || p.totalAnswered > 0);
    const newPl = createPlayerObj(name, avatar, true);
    players.push(newPl);
    savePlayers(players);
    setActivePlayerId(newPl.id);
    syncPlayerToCloud(newPl).catch(() => {});
    return newPl;
  }

  function deletePlayer(id) {
    let players = loadPlayers().filter((p) => p.id !== id);
    if (players.length === 0) {
      players = [createPlayerObj("ผู้เล่น 1", "🐘", false)];
    }
    savePlayers(players);
    if (getActivePlayerId() === id) {
      setActivePlayerId(players[0].id);
    }
    return players[0];
  }

  async function syncPlayerToCloud(player) {
    if (!canUseCloudApi() || !player || !player.hasNamed) return false;
    try {
      const res = await fetch("/api/leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          player_id: player.id,
          player_name: player.name,
          avatar: player.avatar,
          unlocked_level: player.unlockedLevel,
          passed_levels: player.passedLevels,
          total_correct: player.totalCorrect,
          total_answered: player.totalAnswered,
        }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      return Boolean(data && data.ok);
    } catch {
      return false;
    }
  }

  async function fetchLeaderboard() {
    if (canUseCloudApi()) {
      try {
        const res = await fetch("/api/leaderboard", { method: "GET" });
        if (res.ok) {
          const data = await res.json();
          if (data && data.source === "cloud" && Array.isArray(data.rows)) {
            return { source: "cloud", rows: data.rows };
          }
        }
      } catch {}
    }

    const localRows = loadPlayers()
      .filter((p) => p.hasNamed || p.totalAnswered > 0)
      .map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar || "🐘",
        unlockedLevel: p.unlockedLevel || 1,
        passedCount: (p.passedLevels || []).length,
        totalCorrect: p.totalCorrect || 0,
        totalAnswered: p.totalAnswered || 0,
      }))
      .sort(
        (a, b) =>
          b.passedCount - a.passedCount ||
          b.unlockedLevel - a.unlockedLevel ||
          b.totalCorrect - a.totalCorrect
      );

    return { source: "local", rows: localRows };
  }

  function loadLocalFeedback() {
    try {
      const raw = localStorage.getItem(FEEDBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  }

  function saveLocalFeedback(item) {
    try {
      const list = [item, ...loadLocalFeedback()].slice(0, 50);
      localStorage.setItem(FEEDBACK_KEY, JSON.stringify(list));
    } catch {}
  }

  async function submitFeedback(entry) {
    const cleanItem = {
      id: Date.now(),
      player_name: String(entry.player_name || "ผู้เล่น").trim().slice(0, 30),
      category: String(entry.category || "เสนอแนะเพิ่มเติม"),
      level_no: entry.level_no || null,
      word_mm: entry.word_mm || "",
      word_th: entry.word_th || "",
      word_pron: entry.word_pron || "",
      message: String(entry.message || "").trim().slice(0, 500),
      created_at: new Date().toISOString(),
    };
    saveLocalFeedback(cleanItem);

    if (canUseCloudApi()) {
      try {
        const res = await fetch("/api/feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(cleanItem),
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.ok) return { ok: true, source: "cloud" };
        }
      } catch {}
    }
    return { ok: true, source: "local" };
  }

  async function fetchFeedbackList() {
    if (canUseCloudApi()) {
      try {
        const res = await fetch("/api/feedback", { method: "GET" });
        if (res.ok) {
          const data = await res.json();
          if (data && data.source === "cloud" && Array.isArray(data.rows)) {
            return { source: "cloud", rows: data.rows };
          }
        }
      } catch {}
    }
    return { source: "local", rows: loadLocalFeedback() };
  }

  global.PlayerStorage = {
    AVATARS,
    loadPlayers,
    hasAnyNamedPlayer,
    getActivePlayer,
    setActivePlayerId,
    updatePlayer,
    addPlayer,
    deletePlayer,
    syncPlayerToCloud,
    fetchLeaderboard,
    submitFeedback,
    fetchFeedbackList,
  };
})(window);
