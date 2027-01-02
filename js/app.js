// มิงกะลาบา Quiz! — Main Game Engine (2,000 Words / 200 Levels × 10 Words / 10s Timer / Cartoon BGM)
(function () {
  const WORDS_PER_LEVEL = 10;
  const PASS_SCORE = 6;
  const TOTAL_LEVELS = 200;
  const TIME_LIMIT_MS = 10000; // 10 วินาทีต่อข้อ

  const WORLD_THEMES = [
    { world: 1, title: "ด่านที่ 1: ทักทายและตัวเลขพื้นฐาน", icon: "👋", start: 1, end: 20 },
    { world: 2, title: "ด่านที่ 2: เวลา อากาศ และทิศทาง", icon: "☀️", start: 21, end: 40 },
    { world: 3, title: "ด่านที่ 3: ครอบครัว ผู้คน และอารมณ์", icon: "👨‍👩‍👧‍👦", start: 41, end: 60 },
    { world: 4, title: "ด่านที่ 4: ร่างกาย สุขภาพ และกิจวัตร", icon: "🏥", start: 61, end: 80 },
    { world: 5, title: "ด่านที่ 5: อาหาร ผักผลไม้ และรสชาติ", icon: "🍜", start: 81, end: 100 },
    { world: 6, title: "ด่านที่ 6: บ้าน ของใช้ เสื้อผ้า และสีสัน", icon: "🏠", start: 101, end: 120 },
    { world: 7, title: "ด่านที่ 7: สถานที่ การเดินทาง และซื้อของ", icon: "🚌", start: 121, end: 140 },
    { world: 8, title: "ด่านที่ 8: กริยาที่ใช้บ่อยในชีวิตประจำวัน", icon: "🏃", start: 141, end: 160 },
    { world: 9, title: "ด่านที่ 9: คำคุณศัพท์ สัตว์ และธรรมชาติ", icon: "🐘", start: 161, end: 180 },
    { world: 10, title: "ด่านที่ 10: การทำงาน เทคโนโลยี และวลีฮิต", icon: "🏆", start: 181, end: 200 },
  ];

  const IMPORTED_DIARY_KEY = "mm_imported_diary_v1";

  const state = {
    view: "welcome", // "welcome" | "home" | "quiz" | "result"
    homeTab: "map", // "map" | "diary" | "mistakes" | "leaderboard"
    player: null,
    leaderboard: { source: "local", rows: [] },
    loadingLeaderboard: false,
    quiz: null,
    selectedAvatar: "🐘",
    welcomeAvatar: "🐘",
    worldFilter: 0, // 0 = all worlds
    speakingAllIndex: -1,
    importedEssays: [],
    importNotice: "",
  };

  function thaiPron(mm, pron) {
    if (window.BurmeseThaiPron) return window.BurmeseThaiPron.ensureThaiPron(mm, pron);
    return pron || "";
  }

  function loadImportedEssays() {
    try {
      const raw = localStorage.getItem(IMPORTED_DIARY_KEY);
      const list = raw ? JSON.parse(raw) : [];
      list.forEach((e) => {
        (e.items || []).forEach((it) => { it.pron = thaiPron(it.mm, it.pron); });
        (e.words || []).forEach((w) => { w.pron = thaiPron(w.mm, w.pron); });
      });
      return list;
    } catch {
      return [];
    }
  }

  function saveImportedEssays(list) {
    try {
      localStorage.setItem(IMPORTED_DIARY_KEY, JSON.stringify(list || []));
    } catch {}
  }

  function checkImportDiaryFromHash() {
    try {
      const h = window.location.hash || "";
      const m = h.match(/import_diary=([A-Za-z0-9\-_]+)/);
      if (!m) return false;
      const b64 = m[1].replace(/-/g, "+").replace(/_/g, "/");
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const jsonStr = new TextDecoder().decode(bytes);
      const parsed = JSON.parse(jsonStr);
      if (!parsed || !Array.isArray(parsed.e)) return false;

      const incoming = parsed.e
        .map((e) => ({
          id: String(e.id || "diary_" + Date.now()),
          date: String(e.d || ""),
          title: String(e.t || "เรียงความประจำวัน"),
          words: Array.isArray(e.w)
            ? e.w
                .filter((row) => Array.isArray(row) && row[0] && row[1])
                .map((row, idx) => ({
                  id: `${e.id || "d"}_w${idx + 1}`,
                  th: String(row[0]),
                  mm: String(row[1]),
                  pron: thaiPron(String(row[1]), String(row[2] || "")),
                  cat: `🔤 คำศัพท์: ${String(e.t || "เรียงความประจำวัน")}`,
                }))
            : [],
          items: Array.isArray(e.s)
            ? e.s
                .filter((row) => Array.isArray(row) && row[0] && row[1])
                .map((row, idx) => ({
                  id: `${e.id || "d"}_s${idx + 1}`,
                  th: String(row[0]),
                  mm: String(row[1]),
                  pron: thaiPron(String(row[1]), String(row[2] || "")),
                  cat: `📓 ${String(e.t || "เรียงความประจำวัน")}`,
                }))
            : [],
        }))
        .filter((e) => e.items.length > 0 || e.words.length > 0);

      if (incoming.length === 0) return false;

      const existing = loadImportedEssays();
      const byId = new Map(existing.map((x) => [x.id, x]));
      incoming.forEach((x) => byId.set(x.id, x));
      const merged = Array.from(byId.values());
      saveImportedEssays(merged);
      state.importedEssays = merged;
      const totalNewWords = incoming.reduce((s, e) => s + (e.words ? e.words.length : 0), 0);
      const totalNewSent = incoming.reduce((s, e) => s + (e.items ? e.items.length : 0), 0);
      state.importNotice = `✅ นำเข้าเรียงความสำเร็จ ${incoming.length} เรื่อง (แยกคำศัพท์ได้ ${totalNewWords} คำ • ${totalNewSent} ประโยค) พร้อมคำอ่านไทยครบแล้ว!`;
      state.homeTab = "diary";

      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }
      return true;
    } catch {
      return false;
    }
  }

  function getSpeakingPack() {
    return Array.isArray(window.SPEAKING_LESSONS_PACK) ? window.SPEAKING_LESSONS_PACK : [];
  }

  function getCustomCategories() {
    return Array.isArray(window.CUSTOM_VOCAB_CATEGORIES) ? window.CUSTOM_VOCAB_CATEGORIES : [];
  }

  function buildCategoryShareUrl(catId) {
    const base =
      /^https?:\/\//i.test(window.location.origin)
        ? `${window.location.origin}${window.location.pathname}`
        : "https://burmesevocab-game.vercel.app/";
    return `${base}?cat=${encodeURIComponent(catId)}`;
  }

  function showShareToast(message) {
    let el = document.getElementById("shareCopyToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "shareCopyToast";
      el.style.cssText =
        "position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:9999;background:#0f172a;color:#fef08a;border:2px solid #facc15;border-radius:999px;padding:10px 20px;font-weight:800;font-size:14px;box-shadow:0 8px 24px rgba(0,0,0,0.35);max-width:92vw;text-align:center;transition:opacity 0.25s;";
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.style.opacity = "1";
    clearTimeout(el._hideTimer);
    el._hideTimer = setTimeout(() => {
      el.style.opacity = "0";
    }, 2600);
  }

  function copyCategoryLink(catId) {
    const url = buildCategoryShareUrl(catId);
    const done = () => {
      showShareToast("✅ คัดลอกลิงก์แล้ว! นำไปวางแชร์ใน Facebook ได้เลย");
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(() => fallbackCopyText(url, done));
    } else {
      fallbackCopyText(url, done);
    }
  }

  function fallbackCopyText(text, onSuccess) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      if (ok) {
        onSuccess();
      } else {
        window.prompt("คัดลอกลิงก์นี้ไปวางใน Facebook ได้เลยครับ:", text);
      }
    } catch {
      window.prompt("คัดลอกลิงก์นี้ไปวางใน Facebook ได้เลยครับ:", text);
    }
  }

  function checkAutoStartCategoryFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      let catId = params.get("cat") || "";
      if (!catId && window.location.hash) {
        const hm = window.location.hash.match(/cat=([A-Za-z0-9_\-]+)/);
        if (hm) catId = hm[1];
      }
      if (!catId) return false;
      const found = getCustomCategories().find((c) => c.id === catId);
      if (!found || !Array.isArray(found.items) || found.items.length === 0) return false;
      state.homeTab = "special";
      startCustomQuiz(`${found.icon} ${found.title}`, found.items, found.id);
      return true;
    } catch {
      return false;
    }
  }

  let questionTimerInterval = null;
  let autoNextLevelTimer = null;

  function stopAutoNextLevel() {
    if (autoNextLevelTimer) {
      clearInterval(autoNextLevelTimer);
      autoNextLevelTimer = null;
    }
  }

  function getVocab() {
    return Array.isArray(window.BURMESE_VOCAB_2000) ? window.BURMESE_VOCAB_2000 : [];
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function stopQuestionTimer() {
    if (questionTimerInterval) {
      clearInterval(questionTimerInterval);
      questionTimerInterval = null;
    }
  }

  function startQuestionTimer() {
    stopQuestionTimer();
    const qz = state.quiz;
    if (!qz || qz.answered) return;

    qz.timeLeftMs = TIME_LIMIT_MS;
    qz.lastTickSec = 10;
    const startedAt = Date.now();

    questionTimerInterval = setInterval(() => {
      if (state.view !== "quiz" || !state.quiz || state.quiz.answered) {
        stopQuestionTimer();
        return;
      }

      const elapsed = Date.now() - startedAt;
      const remainMs = Math.max(0, TIME_LIMIT_MS - elapsed);
      state.quiz.timeLeftMs = remainMs;

      const secCeil = Math.ceil(remainMs / 1000);
      const pct = Math.max(0, Math.min(100, (remainMs / TIME_LIMIT_MS) * 100));

      // Gentle tick sound at 3, 2, 1 seconds left
      if (secCeil <= 3 && secCeil >= 1 && secCeil !== state.quiz.lastTickSec) {
        state.quiz.lastTickSec = secCeil;
        window.SoundFX.tick();
      }

      // Direct DOM update so buttons never flicker while ticking
      const badgeEl = document.getElementById("quizTimerBadge");
      const barEl = document.getElementById("quizTimerBar");
      const levelClass = secCeil <= 3 ? "danger" : secCeil <= 5 ? "warn" : "";

      if (badgeEl) {
        badgeEl.textContent = `⏱️ ${(remainMs / 1000).toFixed(1)} วิ`;
        badgeEl.className = `timer-badge ${levelClass}`;
      }
      if (barEl) {
        barEl.style.width = `${pct}%`;
        barEl.className = `timer-bar-fill ${levelClass}`;
      }

      if (remainMs <= 0) {
        stopQuestionTimer();
        handleQuestionTimeout();
      }
    }, 100);
  }

  function handleQuestionTimeout() {
    const qz = state.quiz;
    if (!qz || qz.answered) return;
    const current = qz.questions[qz.currentIndex];

    qz.answered = true;
    qz.selectedIndex = -1;
    qz.lastCorrect = false;
    qz.timedOut = true;
    qz.mascotMood = "oops";
    qz.missedWords.push(current.word);
    qz.answeredLog.push({
      no: qz.currentIndex + 1,
      word: current.word,
      status: "timeout",
    });

    const p = { ...state.player };
    p.totalAnswered = (p.totalAnswered || 0) + 1;
    const mistakeSet = new Set(p.mistakes || []);
    mistakeSet.add(current.word.id);
    p.mistakes = Array.from(mistakeSet);
    state.player = window.PlayerStorage.updatePlayer(p);

    window.SoundFX.timeout();
    render();
    setTimeout(() => {
      if (state.view === "quiz" && state.quiz && state.quiz.answered) {
        window.SoundFX.speakBurmese(current.word.mm);
      }
    }, 320);
  }

  function getLevelWords(levelNum) {
    const all = getVocab();
    const startIdx = (levelNum - 1) * WORDS_PER_LEVEL;
    return all.slice(startIdx, startIdx + WORDS_PER_LEVEL);
  }

  function buildChoicesForWord(targetWord) {
    const all = getVocab();
    const usedThai = new Set([targetWord.th.trim().toLowerCase()]);
    const sameCatPool = shuffle(
      all.filter(
        (w) =>
          w.id !== targetWord.id &&
          w.cat === targetWord.cat &&
          !usedThai.has(w.th.trim().toLowerCase())
      )
    );
    const distractors = [];
    for (const w of sameCatPool) {
      const key = w.th.trim().toLowerCase();
      if (!usedThai.has(key)) {
        usedThai.add(key);
        distractors.push(w);
        if (distractors.length === 3) break;
      }
    }

    if (distractors.length < 3) {
      const fallbackPool = shuffle(all);
      for (const w of fallbackPool) {
        const key = w.th.trim().toLowerCase();
        if (w.id !== targetWord.id && !usedThai.has(key)) {
          usedThai.add(key);
          distractors.push(w);
          if (distractors.length === 3) break;
        }
      }
    }

    return shuffle([targetWord, ...distractors]).map((w) => ({
      wordId: w.id,
      th: w.th,
      mm: w.mm,
      pron: w.pron,
      isCorrect: w.id === targetWord.id,
    }));
  }

  function startLevelQuiz(levelNum) {
    stopAutoNextLevel();
    const levelWords = getLevelWords(levelNum);
    if (levelWords.length === 0) return;
    window.SoundFX.ensureBgm();
    window.SoundFX.pop();
    const questions = shuffle(levelWords).map((word) => ({
      word,
      options: buildChoicesForWord(word),
    }));
    state.quiz = {
      mode: "level",
      levelNum,
      title: `ด่านที่ ${levelNum}`,
      questions,
      currentIndex: 0,
      score: 0,
      answered: false,
      timedOut: false,
      selectedIndex: -1,
      lastCorrect: false,
      missedWords: [],
      answeredLog: [],
      mascotMood: "happy",
      newlyUnlocked: false,
      timeLeftMs: TIME_LIMIT_MS,
      lastTickSec: 10,
    };
    state.view = "quiz";
    render();
    startQuestionTimer();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function buildChoicesFromPool(targetWord, customPool) {
    const fallbackAll = getVocab();
    const usedThai = new Set([targetWord.th.trim().toLowerCase()]);
    const distractors = [];

    const primary = shuffle(
      (customPool || []).filter(
        (w) => w.id !== targetWord.id && !usedThai.has(w.th.trim().toLowerCase())
      )
    );
    for (const w of primary) {
      const key = w.th.trim().toLowerCase();
      if (!usedThai.has(key)) {
        usedThai.add(key);
        distractors.push(w);
        if (distractors.length === 3) break;
      }
    }

    if (distractors.length < 3) {
      for (const w of shuffle(fallbackAll)) {
        const key = w.th.trim().toLowerCase();
        if (w.id !== targetWord.id && !usedThai.has(key)) {
          usedThai.add(key);
          distractors.push(w);
          if (distractors.length === 3) break;
        }
      }
    }

    return shuffle([targetWord, ...distractors]).map((w) => ({
      wordId: w.id,
      th: w.th,
      mm: w.mm,
      pron: w.pron || "",
      isCorrect: w.id === targetWord.id,
    }));
  }

  function startCustomQuiz(title, items, customCatId) {
    if (!Array.isArray(items) || items.length === 0) return;
    stopAutoNextLevel();
    window.SoundFX.ensureBgm();
    window.SoundFX.pop();

    const pool = items.slice();
    const questions = shuffle(pool).map((word) => ({
      word,
      options: buildChoicesFromPool(word, pool),
    }));

    state.quiz = {
      mode: "custom",
      levelNum: null,
      title,
      customCatId: customCatId || "",
      customItems: pool,
      questions,
      currentIndex: 0,
      score: 0,
      answered: false,
      timedOut: false,
      selectedIndex: -1,
      lastCorrect: false,
      missedWords: [],
      answeredLog: [],
      mascotMood: "happy",
      newlyUnlocked: false,
      timeLeftMs: TIME_LIMIT_MS,
      lastTickSec: 10,
    };
    state.view = "quiz";
    render();
    startQuestionTimer();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startMistakeReview() {
    const all = getVocab();
    const byId = new Map(all.map((w) => [w.id, w]));
    const mistakeWords = (state.player.mistakes || [])
      .map((id) => byId.get(id))
      .filter(Boolean);
    if (mistakeWords.length === 0) return;

    window.SoundFX.ensureBgm();
    window.SoundFX.pop();
    const picked = shuffle(mistakeWords).slice(0, WORDS_PER_LEVEL);
    const questions = picked.map((word) => ({
      word,
      options: buildChoicesForWord(word),
    }));
    state.quiz = {
      mode: "review",
      levelNum: null,
      title: `ทบทวนคำผิด (${picked.length} คำ)`,
      questions,
      currentIndex: 0,
      score: 0,
      answered: false,
      timedOut: false,
      selectedIndex: -1,
      lastCorrect: false,
      missedWords: [],
      answeredLog: [],
      mascotMood: "happy",
      newlyUnlocked: false,
      clearedCount: 0,
      timeLeftMs: TIME_LIMIT_MS,
      lastTickSec: 10,
    };
    state.view = "quiz";
    render();
    startQuestionTimer();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function answerQuestion(optIdx) {
    const qz = state.quiz;
    if (!qz || qz.answered) return;
    stopQuestionTimer();

    const current = qz.questions[qz.currentIndex];
    const chosen = current.options[optIdx];
    if (!chosen) return;

    qz.answered = true;
    qz.timedOut = false;
    qz.selectedIndex = optIdx;
    qz.lastCorrect = chosen.isCorrect;

    const p = { ...state.player };
    p.totalAnswered = (p.totalAnswered || 0) + 1;
    const mistakeSet = new Set(p.mistakes || []);

    if (chosen.isCorrect) {
      qz.score += 1;
      qz.mascotMood = "cheer";
      qz.answeredLog.push({
        no: qz.currentIndex + 1,
        word: current.word,
        status: "correct",
      });
      p.totalCorrect = (p.totalCorrect || 0) + 1;
      if (qz.mode === "review" && mistakeSet.has(current.word.id)) {
        mistakeSet.delete(current.word.id);
        qz.clearedCount = (qz.clearedCount || 0) + 1;
      }
      window.SoundFX.correct();
    } else {
      qz.mascotMood = "oops";
      qz.missedWords.push(current.word);
      qz.answeredLog.push({
        no: qz.currentIndex + 1,
        word: current.word,
        status: "wrong",
      });
      mistakeSet.add(current.word.id);
      window.SoundFX.wrong();
    }

    p.mistakes = Array.from(mistakeSet);
    state.player = window.PlayerStorage.updatePlayer(p);
    // อ่านออกเสียงภาษาพม่าทันทีในจังหวะที่กดเลือกคำตอบ (ไม่รอ setTimeout เพื่อไม่ให้มือถือบล็อกเสียง)
    window.SoundFX.speakBurmese(current.word.mm);
    render();
  }

  function nextQuestion() {
    const qz = state.quiz;
    if (!qz || !qz.answered) return;
    stopQuestionTimer();
    window.SoundFX.stopSpeech();
    state.speakingAllIndex = -1;
    window.SoundFX.pop();

    if (qz.currentIndex + 1 < qz.questions.length) {
      qz.currentIndex += 1;
      qz.answered = false;
      qz.timedOut = false;
      qz.selectedIndex = -1;
      qz.lastCorrect = false;
      qz.mascotMood = "happy";
      qz.timeLeftMs = TIME_LIMIT_MS;
      qz.lastTickSec = 10;
      render();
      startQuestionTimer();
      return;
    }

    // Finish Quiz!
    const total = qz.questions.length;
    const isPerfect = qz.score === total;
    const passed = qz.mode === "level" && qz.score >= PASS_SCORE;

    if (qz.mode === "level") {
      const p = { ...state.player };
      const prevBest = Number((p.bestScores || {})[qz.levelNum] || 0);
      p.bestScores = { ...(p.bestScores || {}), [qz.levelNum]: Math.max(prevBest, qz.score) };

      if (passed) {
        // ได้ตั้งแต่ 6/10 ขึ้นไป ผ่านและปลดล็อกด่านถัดไปทันที
        const passedSet = new Set(p.passedLevels || []);
        passedSet.add(qz.levelNum);
        p.passedLevels = Array.from(passedSet).sort((a, b) => a - b);
        if (qz.levelNum >= p.unlockedLevel && qz.levelNum < TOTAL_LEVELS) {
          p.unlockedLevel = qz.levelNum + 1;
          qz.newlyUnlocked = true;
        }
        qz.mascotMood = isPerfect || qz.newlyUnlocked ? "party" : "cheer";
        window.SoundFX.fanfare();
        setTimeout(() => window.MascotUI.launchConfetti(), 120);
      } else {
        qz.mascotMood = "oops";
        window.SoundFX.tryAgain();
      }

      state.player = window.PlayerStorage.updatePlayer(p);
    } else {
      qz.mascotMood = isPerfect ? "party" : "happy";
      if (isPerfect) {
        window.SoundFX.fanfare();
        setTimeout(() => window.MascotUI.launchConfetti(), 120);
      } else {
        window.SoundFX.pop();
      }
    }

    state.view = "result";
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });

    // เมื่อผ่านด่าน (หมดหมวดนี้) ให้เริ่มเล่นด่าน/หมวดถัดไปต่ออัตโนมัติใน 3 วินาที
    if (qz.mode === "level" && passed && qz.levelNum < TOTAL_LEVELS) {
      stopAutoNextLevel();
      let secLeft = 3;
      const nextLv = qz.levelNum + 1;
      autoNextLevelTimer = setInterval(() => {
        if (state.view !== "result" || !state.quiz || state.quiz.levelNum !== qz.levelNum) {
          stopAutoNextLevel();
          return;
        }
        secLeft -= 1;
        const lbl = document.getElementById("autoNextCountdown");
        if (lbl && secLeft > 0) {
          lbl.textContent = `🚀 กำลังเข้าด่านที่ ${nextLv} ต่ออัตโนมัติใน ${secLeft} วินาที...`;
        }
        if (secLeft <= 0) {
          stopAutoNextLevel();
          startLevelQuiz(nextLv);
        }
      }, 1000);
    }
  }

  async function refreshLeaderboard() {
    state.loadingLeaderboard = true;
    render();
    state.leaderboard = await window.PlayerStorage.fetchLeaderboard();
    state.loadingLeaderboard = false;
    render();
  }

  function renderTopBar() {
    const p = state.player;
    const soundOn = window.SoundFX.isEnabled();
    const bgmOn = window.SoundFX.isBgmEnabled();
    const bgmInfo = window.SoundFX.getBgmTrackInfo ? window.SoundFX.getBgmTrackInfo() : { index: 1, total: 5, name: "" };
    return `
      <header class="top-bar">
        <button class="brand-btn" data-action="go-home" type="button">
          <div class="brand-badge">🐘</div>
          <div>
            <div class="brand-title">มิงกะลาบา Quiz!</div>
            <div class="brand-sub">ทายคำศัพท์พม่า 2,000 คำ • 200 ด่าน</div>
          </div>
        </button>

        <div class="top-actions">
          ${state.view !== "welcome"
        ? `
                <button class="player-pill" data-action="open-players" type="button" title="สลับผู้เล่นหรือสร้างผู้เล่นใหม่">
                  <span>${escapeHtml(p.avatar)}</span>
                  <span>${escapeHtml(p.name)}</span>
                  <span>▾</span>
                </button>
              `
        : ""
      }

          <button class="btn btn-sm ${bgmOn ? "btn-pink" : ""}" data-action="toggle-bgm" type="button" title="เปิด/ปิดเพลงดนตรีประกอบ (${escapeHtml(bgmInfo.name)})">
            ${bgmOn ? `🎵 เพลง ${bgmInfo.index}/${bgmInfo.total}` : "🎵 ปิดเพลง"}
          </button>
          ${bgmOn ? `<button class="btn btn-sm btn-sky" data-action="next-bgm" type="button" title="เปลี่ยนเพลงถัดไป (สุ่ม 5 เพลงไม่ซ้ำ)">⏭️</button>` : ""}

          <button class="btn btn-sm ${soundOn ? "btn-yellow" : ""}" data-action="toggle-sound" type="button" title="เปิด/ปิดเสียงเอฟเฟกต์">
            ${soundOn ? "🔊 เอฟเฟกต์" : "🔇 ปิดเสียง"}
          </button>

          <button class="btn btn-sm btn-mint" data-action="toggle-fullscreen" type="button" title="เปิด/ปิดโหมดเต็มจอคอม">
            ${document.fullscreenElement ? "🗗 ย่อจอ" : "⛶ เต็มจอ"}
          </button>

          <button class="btn btn-sm btn-lavender" data-action="open-feedback" type="button" title="แจ้งคำศัพท์ผิด แจ้งปัญหา หรือคอมเม้นต์เสนอแนะ">
            💬 แจ้งปัญหา
          </button>
        </div>
      </header>
    `;
  }

  function renderWelcome() {
    const existingNamed = window.PlayerStorage.loadPlayers().filter((pl) => pl.hasNamed);
    return `
      <section class="card card-yellow welcome-card">
        <div class="mascot-stage" style="margin-bottom:8px;">
          ${window.MascotUI.renderMascotSVG("happy")}
        </div>
        <div class="speech-bubble">มิงกะลาบา! ก่อนเริ่มเล่น พิมพ์ชื่อของคุณก่อนนะ 🐘✨</div>
        <h1 class="hero-title" style="margin-top:4px;">เกมทายคำศัพท์ภาษาพม่า 2,000 คำ</h1>
        <p class="hero-desc" style="margin-bottom:16px;">
          ด่านละ <strong>10 ข้อ</strong> • จับเวลา <strong>10 วินาที/ข้อ</strong> • ได้ตั้งแต่ <strong>6/10 ขึ้นไป</strong> ผ่านด่านและปลดล็อกด่านถัดไปทันที!
        </p>

        <form id="welcomeForm" style="text-align:left;">
          <label for="welcomeNameInput" style="display:block; font-size:13.5px; font-weight:900; margin-bottom:6px;">
            ✏️ พิมพ์ชื่อผู้เล่น (ชื่อเล่น):
          </label>
          <input
            id="welcomeNameInput"
            class="input-field"
            type="text"
            maxlength="24"
            placeholder="เช่น น้องมิน, พี่บอม, ต้น..."
            autocomplete="off"
            required
          />

          <div style="font-size:13.5px; font-weight:900; margin:14px 0 6px;">
            🎨 เลือกรูปการ์ตูนประจำตัว:
          </div>
          <div class="avatar-picker">
            ${window.PlayerStorage.AVATARS.map(
      (av) => `
              <button
                type="button"
                class="avatar-option ${av === state.welcomeAvatar ? "selected" : ""}"
                data-action="pick-welcome-avatar"
                data-avatar="${av}"
              >
                ${av}
              </button>
            `
    ).join("")}
          </div>

          <button type="submit" class="btn btn-lg btn-mint" style="width:100%; margin-top:4px;">
            🚀 เริ่มเล่นเกมเลย!
          </button>
        </form>

        ${existingNamed.length > 0
        ? `
              <div style="margin-top:18px; padding-top:14px; border-top:2px dashed #94a3b8; text-align:left;">
                <div style="font-size:13px; font-weight:900; margin-bottom:8px;">หรือเลือกเล่นต่อด้วยชื่อเดิมในเครื่อง:</div>
                <div style="display:flex; flex-wrap:wrap; gap:8px;">
                  ${existingNamed
          .map(
            (pl) => `
                      <button type="button" class="btn btn-sm btn-sky" data-action="continue-existing-player" data-id="${escapeHtml(pl.id)}">
                        ${escapeHtml(pl.avatar)} ${escapeHtml(pl.name)} (ด่าน ${pl.unlockedLevel})
                      </button>
                    `
          )
          .join("")}
                </div>
              </div>
            `
        : ""
      }
      </section>
    `;
  }

  function renderHome() {
    const p = state.player;
    const vocabCount = getVocab().length;
    const passedCount = (p.passedLevels || []).length;
    const masteredWords = passedCount * WORDS_PER_LEVEL;
    const mistakeCount = (p.mistakes || []).length;
    const accuracy =
      p.totalAnswered > 0 ? Math.round((p.totalCorrect / p.totalAnswered) * 100) : 0;
    const currentLv = Math.min(p.unlockedLevel || 1, TOTAL_LEVELS);
    const currentWorld = WORLD_THEMES.find((w) => currentLv >= w.start && currentLv <= w.end) || WORLD_THEMES[0];

    let tabBodyHtml = "";

    if (state.homeTab === "map") {
      const worldChips = `
        <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:12px;">
          <button type="button" class="btn btn-sm ${state.worldFilter === 0 ? "btn-yellow" : ""}" data-action="filter-world" data-world="0">
            ทั้งหมด (200 ด่าน)
          </button>
          ${WORLD_THEMES.map(
        (w) => `
            <button type="button" class="btn btn-sm ${state.worldFilter === w.world ? "btn-yellow" : ""}" data-action="filter-world" data-world="${w.world}">
              ${w.icon} ด่าน ${w.start}-${w.end}
            </button>
          `
      ).join("")}
        </div>
      `;

      const visibleWorlds =
        state.worldFilter === 0
          ? WORLD_THEMES
          : WORLD_THEMES.filter((w) => w.world === state.worldFilter);

      const worldsHtml = visibleWorlds
        .map((w) => {
          const passedInWorld = (p.passedLevels || []).filter(
            (lv) => lv >= w.start && lv <= w.end
          ).length;
          let tiles = "";
          for (let lv = w.start; lv <= w.end; lv++) {
            const isPassed = (p.passedLevels || []).includes(lv);
            const isUnlocked = lv <= (p.unlockedLevel || 1);
            const best = Math.min(WORDS_PER_LEVEL, (p.bestScores || {})[lv] || 0);
            const cls = isPassed ? "passed" : isUnlocked ? "current" : "locked";
            const statusIcon = isPassed
              ? best >= WORDS_PER_LEVEL
                ? "⭐ 10/10"
                : `✅ ${best}/10`
              : isUnlocked
                ? best > 0
                  ? `🔓 ${best}/10`
                  : "🔓 เริ่ม"
                : "🔒 ล็อก";
            tiles += `
              <button
                type="button"
                class="level-tile ${cls}"
                ${isUnlocked ? `data-action="play-level" data-level="${lv}"` : "disabled"}
                title="ด่านที่ ${lv}"
              >
                <span class="level-num">ด่าน ${lv}</span>
                <span class="level-meta">${statusIcon}</span>
              </button>
            `;
          }
          return `
            <div class="world-section">
              <div class="world-header">
                <div class="world-title">${w.icon} ${w.title}</div>
                <span class="world-badge">ผ่านแล้ว ${passedInWorld}/20 ด่าน</span>
              </div>
              <div class="level-grid">${tiles}</div>
            </div>
          `;
        })
        .join("");

      tabBodyHtml = worldChips + worldsHtml;
    } else if (state.homeTab === "special") {
      const customCats = getCustomCategories();
      tabBodyHtml = customCats
        .map((cat) => {
          const shareUrl = buildCategoryShareUrl(cat.id);
          const itemRows = (cat.items || [])
            .map(
              (it, idx) => `
              <div class="missed-item" style="background:#ffffff;">
                <div style="display:flex; align-items:center; gap:10px;">
                  <span class="recap-no">${idx + 1}</span>
                  <button type="button" class="btn btn-sm btn-sky speak-mini-btn" data-action="speak-word" data-mm="${escapeHtml(it.mm)}" title="ฟังเสียงภาษาพม่า">
                    🔊
                  </button>
                  <div>
                    <div style="font-size:15.5px; font-weight:900; color:#0f172a;">${escapeHtml(it.th)}</div>
                    <div class="myanmar-text" style="font-size:18px; font-weight:800; color:#1e293b;">${escapeHtml(it.mm)}</div>
                    <div style="font-size:12.5px; font-weight:800; color:#1e40af;">🗣️ ${escapeHtml(thaiPron(it.mm, it.pron))}</div>
                  </div>
                </div>
              </div>`
            )
            .join("");

          return `
            <div class="card card-yellow" style="margin-bottom:16px;">
              <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:12px; flex-wrap:wrap; margin-bottom:12px;">
                <div>
                  <h3 style="margin:0; font-size:20px; font-weight:900;">${escapeHtml(cat.icon)} ${escapeHtml(cat.title)} (${(cat.items || []).length} ข้อ)</h3>
                  <p style="margin:4px 0 0; font-size:13px; font-weight:700; color:#334155;">${escapeHtml(cat.desc || "")}</p>
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                  <button type="button" class="btn btn-mint" data-action="play-custom-cat" data-id="${escapeHtml(cat.id)}">
                    ▶️ เล่นทายครบ ${(cat.items || []).length} ข้อ
                  </button>
                  <button type="button" class="btn btn-sky" data-action="copy-cat-link" data-id="${escapeHtml(cat.id)}">
                    📋 ก๊อปปี้ลิงก์แชร์ Facebook
                  </button>
                </div>
              </div>

              <div style="background:#ffffff; border:2px solid #cbd5e1; border-radius:12px; padding:9px 12px; margin-bottom:14px; display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <span style="font-size:12.5px; font-weight:900; color:#0f172a;">🔗 ลิงก์เปิดเล่นตรงหมวดนี้:</span>
                <input type="text" readonly value="${escapeHtml(shareUrl)}" onclick="this.select()" style="flex:1; min-width:210px; border:1px solid #cbd5e1; border-radius:8px; padding:5px 9px; font-size:12.5px; font-weight:700; color:#1e40af; background:#f8fafc;" />
              </div>

              <div style="font-size:13.5px; font-weight:900; color:#0f172a; margin-bottom:8px;">
                📚 รายการคำศัพท์ทั้งหมดในหมวดนี้ (${(cat.items || []).length} ข้อ) — กด 🔊 ฟังเสียงพม่าได้ทุกข้อ:
              </div>
              <div style="display:grid; gap:7px; max-height:460px; overflow-y:auto; padding-right:4px;">
                ${itemRows}
              </div>
            </div>
          `;
        })
        .join("");
    } else if (state.homeTab === "diary") {
      const imported = state.importedEssays || [];
      const allDiaryWords = [];
      const seenDW = new Set();
      imported.forEach((e) => {
        (e.words || []).forEach((w) => {
          const k = (w.mm || "").trim();
          if (k && !seenDW.has(k)) { seenDW.add(k); allDiaryWords.push(w); }
        });
      });
      const allDiaryItems = imported.flatMap((e) => e.items || []);
      const speakingPack = getSpeakingPack();
      const allPackWords = [];
      const seenPW = new Set();
      speakingPack.forEach((ls) => {
        (ls.words || []).forEach((w) => {
          const k = (w.mm || "").trim();
          if (k && !seenPW.has(k)) { seenPW.add(k); allPackWords.push(w); }
        });
      });
      const allPackItems = speakingPack.flatMap((ls) => ls.items || []);

      tabBodyHtml = `
        ${
          state.importNotice
            ? `<div class="card card-mint" style="padding:12px 14px; margin-bottom:12px; font-weight:900; color:#14532d;">
                ${escapeHtml(state.importNotice)}
              </div>`
            : ""
        }

        <div class="card card-yellow" style="margin-bottom:14px;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:12px;">
            <div>
              <h3 style="margin:0; font-size:18px; font-weight:900;">📓 เรียงความประจำวันของฉัน (${imported.length} เรื่อง • ${allDiaryWords.length} คำศัพท์ • ${allDiaryItems.length} ประโยค)</h3>
              <p style="margin:3px 0 0; font-size:12.5px; font-weight:700; color:#334155;">
                แยกคำศัพท์ทีละคำพร้อมคำอ่านภาษาไทยให้ครบแล้ว! กดเลือกทายทีละคำหรือทายทีละประโยคได้เลย
              </p>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              ${
                allDiaryWords.length > 0
                  ? `<button type="button" class="btn btn-mint" data-action="play-diary-words-all">🔤 ทายคำศัพท์ทีละคำ (${allDiaryWords.length} คำ)</button>`
                  : ""
              }
              ${
                allDiaryItems.length > 0
                  ? `<button type="button" class="btn btn-yellow" data-action="play-diary-all">📝 ทายทีละประโยค (${allDiaryItems.length} ข้อ)</button>`
                  : ""
              }
              <a href="https://burmese-speaking-game.vercel.app/" target="_blank" class="btn btn-sm btn-sky" style="text-decoration:none;">
                ✏️ ไปเขียนเรียงความเพิ่ม
              </a>
            </div>
          </div>

          ${
            imported.length === 0
              ? `<div style="background:#ffffff; border:2px dashed #94a3b8; border-radius:14px; padding:16px; text-align:center; font-size:13.5px; font-weight:700; color:#475569;">
                  ยังไม่มีเรียงความประจำวันที่ส่งเข้ามาในเครื่องนี้ครับ<br/>
                  เปิดแอพ <a href="https://burmese-speaking-game.vercel.app/" target="_blank" style="color:#1d4ed8; font-weight:900;">ฝึกพูดพม่า! → แท็บ 📓 สมุดเรียงความประจำวัน</a> แล้วกดปุ่ม <strong>"🐘 ส่งไปเกมส์ทายคำศัพท์หลัก"</strong> ได้เลย!
                </div>`
              : `<div style="display:grid; gap:8px;">
                  ${imported
                    .map(
                      (e) => `
                      <div class="missed-item recap-ok" style="background:#ffffff;">
                        <div>
                          <div style="font-size:15px; font-weight:900; color:#0f172a;">📅 ${escapeHtml(e.date)} — ${escapeHtml(e.title)}</div>
                          <div style="font-size:12px; font-weight:700; color:#475569;">🔤 ${(e.words || []).length} คำศัพท์ • 📝 ${(e.items || []).length} ประโยค</div>
                        </div>
                        <div style="display:flex; gap:6px; flex-wrap:wrap;">
                          ${
                            (e.words || []).length > 0
                              ? `<button type="button" class="btn btn-sm btn-mint" data-action="play-diary-words-one" data-id="${escapeHtml(e.id)}">🔤 ทายทีละคำ</button>`
                              : ""
                          }
                          <button type="button" class="btn btn-sm btn-yellow" data-action="play-diary-one" data-id="${escapeHtml(e.id)}">📝 ทายประโยค</button>
                          <button type="button" class="btn btn-sm btn-coral" data-action="delete-diary-one" data-id="${escapeHtml(e.id)}">🗑️</button>
                        </div>
                      </div>
                    `
                    )
                    .join("")}
                </div>`
          }
        </div>

        <div class="card card-sky">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:12px;">
            <div>
              <h3 style="margin:0; font-size:18px; font-weight:900;">📖 บทความจากแอพฝึกอ่านทีละประโยค (${speakingPack.length} บท • ${allPackWords.length} คำศัพท์)</h3>
              <p style="margin:3px 0 0; font-size:12.5px; font-weight:700; color:#334155;">
                แยกคำศัพท์ทีละคำครบทั้ง 8 บท พร้อมคำอ่านภาษาไทยและเสียงพม่าแท้!
              </p>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn btn-mint" data-action="play-speaking-words-all">
                🔤 ทายคำศัพท์รวม (${allPackWords.length} คำ)
              </button>
              <button type="button" class="btn btn-yellow" data-action="play-speaking-all">
                📝 ทายประโยครวม (${allPackItems.length} ข้อ)
              </button>
            </div>
          </div>
          <div style="display:grid; gap:8px;">
            ${speakingPack
              .map(
                (ls) => `
                <div class="missed-item" style="background:#ffffff;">
                  <div>
                    <div style="font-size:14.5px; font-weight:900; color:#0f172a;">${ls.icon} ${escapeHtml(ls.title)}</div>
                    <div style="font-size:12px; font-weight:700; color:#475569;">🔤 ${(ls.words || []).length} คำศัพท์ • 📝 ${(ls.items || []).length} ประโยค</div>
                  </div>
                  <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <button type="button" class="btn btn-sm btn-mint" data-action="play-speaking-words-lesson" data-id="${escapeHtml(ls.id)}">
                      🔤 ทายคำศัพท์
                    </button>
                    <button type="button" class="btn btn-sm btn-yellow" data-action="play-speaking-lesson" data-id="${escapeHtml(ls.id)}">
                      📝 ทายประโยค
                    </button>
                  </div>
                </div>
              `
              )
              .join("")}
          </div>
        </div>
      `;
    } else if (state.homeTab === "mistakes") {
      const all = getVocab();
      const byId = new Map(all.map((w) => [w.id, w]));
      const mistakeItems = (p.mistakes || []).map((id) => byId.get(id)).filter(Boolean);

      if (mistakeItems.length === 0) {
        tabBodyHtml = `
          <div class="card card-mint" style="text-align:center; padding:28px 18px;">
            <div style="font-size:44px; margin-bottom:8px;">🌟</div>
            <h3 style="margin:0 0 6px; font-size:18px; font-weight:900;">ยังไม่มีคำที่ตอบผิดเลย!</h3>
            <p style="margin:0; font-size:13.5px; font-weight:600; color:#334155;">
              สุดยอดมาก! หากเล่นแล้วตอบผิดหรือหมดเวลาคำไหน ระบบจะเก็บมารวมไว้ให้ทบทวนที่นี่อัตโนมัติ
            </p>
          </div>
        `;
      } else {
        tabBodyHtml = `
          <div class="card card-pink">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:14px;">
              <div>
                <h3 style="margin:0; font-size:17px; font-weight:900;">📝 คลังคำที่เคยตอบผิด (${mistakeItems.length} คำ)</h3>
                <p style="margin:2px 0 0; font-size:12.5px; font-weight:700; color:#334155;">
                  ฝึกทายซ้ำจนตอบถูก แล้วระบบจะปลดออกจากรายการคำผิดให้อัตโนมัติ!
                </p>
              </div>
              <button type="button" class="btn btn-yellow" data-action="play-review">
                🎯 เริ่มทบทวนทันที
              </button>
            </div>
            <div class="missed-list" style="max-height:380px;">
              ${mistakeItems
            .map(
              (w) => `
                  <div class="missed-item">
                    <div style="display:flex; align-items:center; gap:10px;">
                      <button type="button" class="btn btn-sm btn-sky speak-mini-btn" data-action="speak-word" data-mm="${escapeHtml(w.mm)}" title="ฟังเสียงภาษาพม่า">
                        🔊
                      </button>
                      <div>
                        <div class="myanmar-text" style="font-size:22px; font-weight:800;">${escapeHtml(w.mm)}</div>
                        <div style="font-size:12px; font-weight:700; color:#475569;">หมวด: ${escapeHtml(w.cat)}</div>
                      </div>
                    </div>
                    <div style="text-align:right;">
                      <div style="font-size:15px; font-weight:900;">${escapeHtml(w.th)}</div>
                      <div style="font-size:12px; font-weight:700; color:#334155;">คำอ่าน: ${escapeHtml(w.pron)}</div>
                    </div>
                  </div>
                `
            )
            .join("")}
            </div>
          </div>
        `;
      }
    } else if (state.homeTab === "leaderboard") {
      const lb = state.leaderboard;
      const isCloud = lb.source === "cloud";
      tabBodyHtml = `
        <div class="card card-sky">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:12px;">
            <div>
              <h3 style="margin:0; font-size:17px; font-weight:900;">🏆 กระดานคะแนนผู้เล่น</h3>
              <div style="margin-top:4px;">
                <span class="tag-cloud-pill">
                  ${isCloud ? "☁️ อันดับคะแนนออนไลน์ (รวมเพื่อนทุกเครื่อง)" : "📱 คะแนนผู้เล่นในเครื่องนี้"}
                </span>
              </div>
            </div>
            <div style="display:flex; gap:8px;">
              <button type="button" class="btn btn-sm btn-yellow" data-action="refresh-leaderboard">
                🔄 รีเฟรชอันดับ
              </button>
            </div>
          </div>

          ${state.loadingLeaderboard
          ? `<div style="text-align:center; padding:24px; font-weight:800;">กำลังโหลดกระดานคะแนน...</div>`
          : lb.rows.length === 0
            ? `<div style="text-align:center; padding:24px; font-weight:800;">ยังไม่มีข้อมูลผู้เล่น</div>`
            : lb.rows
              .map((row, idx) => {
                const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}`;
                const isMe = row.id === p.id;
                return `
                      <div class="rank-row ${isMe ? "is-me" : ""}">
                        <div style="display:flex; align-items:center; gap:10px;">
                          <div class="rank-num">${medal}</div>
                          <div style="font-size:24px;">${escapeHtml(row.avatar)}</div>
                          <div>
                            <div style="font-size:15px; font-weight:900;">
                              ${escapeHtml(row.name)} ${isMe ? "<span style='font-size:11px; padding:2px 6px; border-radius:999px; background:#fde047; border:1.5px solid #1e293b;'>คุณ</span>" : ""}
                            </div>
                            <div style="font-size:12px; font-weight:700; color:#475569;">
                              ปลดล็อกถึงด่าน ${row.unlockedLevel} • ตอบถูกสะสม ${row.totalCorrect.toLocaleString()} ครั้ง
                            </div>
                          </div>
                        </div>
                        <div style="text-align:right;">
                          <div style="font-size:16px; font-weight:900;">⭐ ${row.passedCount} ด่าน</div>
                          <div style="font-size:11.5px; font-weight:700; color:#334155;">${(row.passedCount * WORDS_PER_LEVEL).toLocaleString()} คำ</div>
                        </div>
                      </div>
                    `;
              })
              .join("")
        }
        </div>
      `;
    }

    return `
      <section class="card card-yellow">
        <div class="hero-grid">
          <div class="mascot-stage">
            ${window.MascotUI.renderMascotSVG("happy")}
          </div>
          <div>
            <div class="speech-bubble">
              มิงกะลาบา คุณ${escapeHtml(p.name)}! ตอบให้ทัน 10 วิ สนุกไปด้วยกันนะ 🎉
            </div>
            <h1 class="hero-title">พร้อมลุย ด่านที่ ${currentLv} หรือยัง?</h1>
            <p class="hero-desc">
              ${currentWorld.icon} ${currentWorld.title} • คลังคำศัพท์ชีวิตประจำวันครบ <strong>${vocabCount.toLocaleString()} คำ</strong>
              — ด่านละ <strong>10 ข้อ</strong> (ข้อละ <strong>10 วินาที</strong>) ทำได้ตั้งแต่ <strong>6/10 ขึ้นไป</strong> ก็ผ่านด่านถัดไปได้เลย!
            </p>
            <div class="hero-cta-row">
              <button type="button" class="btn btn-lg btn-mint" data-action="play-level" data-level="${currentLv}">
                ▶️ เล่นด่านที่ ${currentLv} เลย!
              </button>
              ${mistakeCount > 0
        ? `<button type="button" class="btn btn-lg btn-pink" data-action="play-review">📝 ทบทวนคำผิด (${mistakeCount})</button>`
        : ""
      }
            </div>
          </div>
        </div>
      </section>

      <section class="stats-grid">
        <div class="stat-box bg-yellow">
          <div class="stat-value">ด่าน ${currentLv}</div>
          <div class="stat-label">ปลดล็อก / ${TOTAL_LEVELS}</div>
        </div>
        <div class="stat-box bg-mint">
          <div class="stat-value">${masteredWords.toLocaleString()}</div>
          <div class="stat-label">คำที่ผ่านแล้ว / ${vocabCount.toLocaleString()}</div>
        </div>
        <div class="stat-box bg-sky">
          <div class="stat-value">${accuracy}%</div>
          <div class="stat-label">ความแม่นยำรวม</div>
        </div>
        <div class="stat-box bg-coral">
          <div class="stat-value">${mistakeCount}</div>
          <div class="stat-label">คำรอทบทวน</div>
        </div>
      </section>

      <div class="nav-tabs">
        <button type="button" class="nav-tab ${state.homeTab === "map" ? "active" : ""}" data-action="set-tab" data-tab="map">
          🗺️ แผนที่ 200 ด่าน
        </button>
        <button type="button" class="nav-tab ${state.homeTab === "special" ? "active" : ""}" data-action="set-tab" data-tab="special">
          ⭐ หมวดพิเศษ (${getCustomCategories().reduce((s, c) => s + (c.items?.length || 0), 0)})
        </button>
        <button type="button" class="nav-tab ${state.homeTab === "diary" ? "active" : ""}" data-action="set-tab" data-tab="diary">
          📓 เรียงความ &amp; บทอ่าน (${(state.importedEssays || []).reduce((s, e) => s + (e.items?.length || 0), 0) + getSpeakingPack().reduce((s, l) => s + (l.items?.length || 0), 0)})
        </button>
        <button type="button" class="nav-tab ${state.homeTab === "mistakes" ? "active" : ""}" data-action="set-tab" data-tab="mistakes">
          📝 ทบทวนคำผิด (${mistakeCount})
        </button>
        <button type="button" class="nav-tab ${state.homeTab === "leaderboard" ? "active" : ""}" data-action="set-tab" data-tab="leaderboard">
          🏆 กระดานคะแนน
        </button>
      </div>

      ${tabBodyHtml}
    `;
  }

  function renderQuiz() {
    const qz = state.quiz;
    const total = qz.questions.length;
    const current = qz.questions[qz.currentIndex];
    const progressPct = Math.round(((qz.currentIndex + (qz.answered ? 1 : 0)) / total) * 100);
    const letters = ["ก", "ข", "ค", "ง"];

    const remainMs = typeof qz.timeLeftMs === "number" ? qz.timeLeftMs : TIME_LIMIT_MS;
    const secCeil = Math.ceil(remainMs / 1000);
    const timerPct = Math.max(0, Math.min(100, (remainMs / TIME_LIMIT_MS) * 100));
    const timerCls = secCeil <= 3 ? "danger" : secCeil <= 5 ? "warn" : "";

    const optionsHtml = current.options
      .map((opt, idx) => {
        let extraCls = "";
        if (qz.answered) {
          if (opt.isCorrect) extraCls = "correct";
          else if (idx === qz.selectedIndex) extraCls = "wrong";
          else extraCls = "dimmed";
        }
        return `
          <button
            type="button"
            class="option-btn ${extraCls}"
            data-action="choose-option"
            data-index="${idx}"
            ${qz.answered ? "disabled" : ""}
            style="align-items:flex-start; text-align:left;"
          >
            <span class="option-letter" style="margin-top:4px; font-size:18px;">${letters[idx]}</span>
            <span style="display:flex; flex-direction:column; gap:4px; flex:1;">
              <span style="font-size:22px; font-weight:900; line-height:1.28;">${escapeHtml(opt.th)}</span>
              ${opt.mm
            ? `<span class="myanmar-text" style="font-size:21px; font-weight:800; color:#1e293b; line-height:1.35;">${escapeHtml(opt.mm)}</span>`
            : ""
          }
              ${qz.answered && thaiPron(opt.mm, opt.pron)
            ? `<span style="font-size:16px; font-weight:800; color:#1e40af; line-height:1.3;">🗣️ อ่านว่า: ${escapeHtml(thaiPron(opt.mm, opt.pron))}</span>`
            : ""
          }
            </span>
          </button>
        `;
      })
      .join("");

    const feedbackTitle = qz.lastCorrect
      ? "✅ เก่งมาก! ตอบถูกต้อง!"
      : qz.timedOut
        ? "⏰ หมดเวลา 10 วินาทีแล้ว! ลองจำคำนี้ไว้นะ"
        : "❌ ยังไม่ถูกนะ ลองจำคำนี้ไว้!";

    const feedbackHtml = qz.answered
      ? `
        <div class="feedback-banner ${qz.lastCorrect ? "ok" : "bad"}">
          <div>
            <div class="feedback-title">${feedbackTitle}</div>
            <div class="feedback-detail">
              ความหมาย: <strong>${escapeHtml(current.word.th)}</strong>
              &nbsp;•&nbsp; คำอ่าน: <strong>${escapeHtml(thaiPron(current.word.mm, current.word.pron))}</strong>
            </div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-lavender" data-action="report-current-word" title="แจ้งว่าคำนี้แปลผิดหรือคำอ่านไม่ตรง">
              💬 แจ้งคำนี้ผิด
            </button>
            <button type="button" class="btn btn-yellow" data-action="next-question">
              ${qz.currentIndex + 1 < total ? "คำต่อไป ➜" : "ดูผลคะแนน 🎉"}
            </button>
          </div>
        </div>
      `
      : `
        <div style="text-align:center; font-size:12.5px; font-weight:700; color:#475569; padding:4px 0;">
          รีบเลือกคำแปลที่ถูกต้องภายใน 10 วินาที! (ทำได้ตั้งแต่ 6/10 ขึ้นไป ผ่านด่านทันที)
        </div>
      `;

    return `
      <div class="card">
        <div class="quiz-top-meta">
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn btn-sm" data-action="go-home">← แผนที่</button>
            <span class="quiz-pill">${escapeHtml(qz.title)}</span>
            <span class="quiz-pill cat-pill">🏷️ ${escapeHtml(current.word.cat)}</span>
          </div>
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span class="quiz-pill">ข้อที่ ${qz.currentIndex + 1} / ${total}</span>
            <span class="quiz-pill score-pill">⭐ คะแนน ${qz.score}</span>
            ${qz.customCatId
        ? `<button type="button" class="btn btn-sm btn-sky" data-action="copy-cat-link" data-id="${escapeHtml(qz.customCatId)}" title="คัดลอกลิงก์ไปแชร์บน Facebook">📋 แชร์ลิงก์</button>`
        : ""
      }
          </div>
        </div>

        <div class="progress-track">
          <div class="progress-fill" style="width:${progressPct}%;"></div>
        </div>

        <!-- 10-Second Countdown Bar -->
        <div class="timer-row">
          <span id="quizTimerBadge" class="timer-badge ${timerCls}">
            ${qz.answered ? (qz.timedOut ? "⏰ หมดเวลา" : `⏱️ ${(remainMs / 1000).toFixed(1)} วิ`) : `⏱️ ${(remainMs / 1000).toFixed(1)} วิ`}
          </span>
          <div class="timer-bar-track">
            <div id="quizTimerBar" class="timer-bar-fill ${timerCls}" style="width:${timerPct}%;"></div>
          </div>
        </div>

        <div class="question-box">
          <div style="display:flex; align-items:center; justify-content:center; gap:14px; flex-wrap:wrap;">
            <div style="width:82px; height:82px; flex-shrink:0;">
              ${window.MascotUI.renderMascotSVG(qz.mascotMood).replace('class="mascot-svg', 'style="width:82px;height:82px;" class="mascot-svg')}
            </div>
            <div style="min-width:200px;">
              <div class="question-prompt-label" style="font-size:15px;">คำศัพท์ภาษาพม่านี้แปลว่าอะไร?</div>
              <div class="burmese-word-display myanmar-text" style="font-size:clamp(38px, 7.5vw, 56px);">${escapeHtml(current.word.mm)}</div>
              <div style="display:flex; align-items:center; justify-content:center; gap:10px; flex-wrap:wrap; margin-top:10px;">
                <div class="pron-reveal-pill" style="margin-top:0; font-size:19px; padding:7px 16px;">🗣️ คำอ่าน: ${escapeHtml(thaiPron(current.word.mm, current.word.pron))}</div>
                <button type="button" class="btn btn-sky" style="font-size:16px; padding:8px 14px;" data-action="speak-word" data-mm="${escapeHtml(current.word.mm)}" title="กดฟังเสียงออกเสียงภาษาพม่า">
                  🔊 ฟังเสียงพม่า
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="options-grid">
          ${optionsHtml}
        </div>

        ${feedbackHtml}

        ${qz.answeredLog && qz.answeredLog.length > 0
        ? `
              <div class="round-recap-box">
                <div class="round-recap-title">
                  📚 เฉลยคำอ่านและคำแปลที่ผ่านมาในด่านนี้ (${qz.answeredLog.length} / ${total} คำ)
                </div>
                <div class="missed-list" style="margin-top:8px; max-height:240px;">
                  ${qz.answeredLog
          .slice()
          .reverse()
          .map((item) => {
            const isOk = item.status === "correct";
            const badge =
              item.status === "correct"
                ? "✅ ถูก"
                : item.status === "timeout"
                  ? "⏰ หมดเวลา"
                  : "❌ ผิด";
            return `
                        <div class="missed-item ${isOk ? "recap-ok" : "recap-bad"}">
                          <div style="display:flex; align-items:center; gap:10px;">
                            <span class="recap-no">#${item.no}</span>
                            <button type="button" class="btn btn-sm btn-sky speak-mini-btn" data-action="speak-word" data-mm="${escapeHtml(item.word.mm)}" title="ฟังเสียงภาษาพม่า">
                              🔊
                            </button>
                            <div>
                              <div class="myanmar-text" style="font-size:20px; font-weight:800;">${escapeHtml(item.word.mm)}</div>
                              <div style="font-size:12.5px; font-weight:800; color:#1e40af;">🗣️ อ่านว่า: ${escapeHtml(item.word.pron)}</div>
                            </div>
                          </div>
                          <div style="text-align:right;">
                            <div style="font-size:14.5px; font-weight:900;">${escapeHtml(item.word.th)}</div>
                            <div style="font-size:11.5px; font-weight:800; color:#334155;">${badge}</div>
                          </div>
                        </div>
                      `;
          })
          .join("")}
                </div>
              </div>
            `
        : ""
      }
      </div>
    `;
  }

  function renderResult() {
    const qz = state.quiz;
    const total = qz.questions.length;
    const isPerfect = qz.score === total;
    const isLevelMode = qz.mode === "level";
    const passed = isLevelMode && qz.score >= PASS_SCORE;
    const canGoNext =
      isLevelMode &&
      qz.levelNum < TOTAL_LEVELS &&
      (passed || (state.player.unlockedLevel || 1) > qz.levelNum);

    const headline =
      qz.mode === "review"
        ? isPerfect
          ? "🎉 เยี่ยมมาก! ทบทวนถูกหมดทุกคำ!"
          : "👏 ทบทวนเสร็จแล้ว!"
        : isPerfect
          ? qz.newlyUnlocked
            ? `🎉 สุดยอดเต็ม 10/10! ปลดล็อกด่านที่ ${qz.levelNum + 1} แล้ว!`
            : `⭐ สุดยอด! ผ่านด่านที่ ${qz.levelNum} เต็ม 10/10!`
          : passed
            ? qz.newlyUnlocked
              ? `🎉 ผ่านด่านที่ ${qz.levelNum} แล้ว! เปิดด่านที่ ${qz.levelNum + 1} ให้เล่นต่อได้เลย!`
              : `✅ ผ่านด่านที่ ${qz.levelNum} เรียบร้อย!`
            : `💪 อีกนิดเดียว! ต้องได้อย่างน้อย ${PASS_SCORE}/${total} จึงจะผ่านด่านนี้`;

    const subText =
      qz.mode === "review"
        ? `คุณปลดคำที่เคยผิดออกไปได้ ${qz.clearedCount || 0} คำ จาก ${total} คำ`
        : passed
          ? qz.levelNum < TOTAL_LEVELS
            ? isPerfect
              ? `จำคำศัพท์ชุดนี้ได้ครบหมดแล้ว พร้อมลุยด่านที่ ${qz.levelNum + 1} ต่อเลย!`
              : `ผ่านเกณฑ์ 6/10 แล้ว! ไปลุยด่านที่ ${qz.levelNum + 1} ต่อได้เลย หรือจะเล่นซ้ำเพื่อเก็บ ⭐ 10/10 ก็ได้นะ!`
            : `คุณพิชิตครบทั้ง 200 ด่าน (2,000 คำ) สุดยอดปรมาจารย์ภาษาพม่า!`
          : `รอบนี้ได้ ${qz.score}/${total} คะแนน ดูเฉลยคำอ่านด้านล่างแล้วลองใหม่อีกครั้งนะ เอาให้ถึง ${PASS_SCORE}/10 น้องช้างเอาใจช่วย!`;

    const allAnswered = Array.isArray(qz.answeredLog) ? qz.answeredLog : [];
    const isReadingAll = state.speakingAllIndex >= 0;
    const missedHtml =
      allAnswered.length > 0
        ? `
          <div style="margin-top:20px; text-align:left;">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:10px;">
              <h3 style="margin:0; font-size:15.5px; font-weight:900;">
                📖 เฉลยคำศัพท์และออกเสียงครบทุกคำในรอบนี้ (${allAnswered.length} คำ):
              </h3>
              <button
                type="button"
                class="btn btn-sm ${isReadingAll ? "btn-coral" : "btn-sky"}"
                data-action="${isReadingAll ? "stop-speak-all" : "speak-all-result"}"
              >
                ${isReadingAll ? "⏹️ หยุดอ่านออกเสียง" : `🔊 อ่านออกเสียงครบทั้ง ${allAnswered.length} คำ`}
              </button>
            </div>
            <div class="missed-list" style="max-height:380px;">
              ${allAnswered
          .map((item, idx) => {
            const isOk = item.status === "correct";
            const isNowSpeaking = state.speakingAllIndex === idx;
            const badge =
              item.status === "correct"
                ? "✅ ตอบถูก"
                : item.status === "timeout"
                  ? "⏰ หมดเวลา"
                  : "❌ ตอบผิด";
            return `
                    <div class="missed-item ${isOk ? "recap-ok" : "recap-bad"} ${isNowSpeaking ? "speaking-now" : ""}">
                      <div style="display:flex; align-items:center; gap:10px;">
                        <span class="recap-no">${item.no}</span>
                        <button type="button" class="btn btn-sm btn-sky speak-mini-btn" data-action="speak-word" data-mm="${escapeHtml(item.word.mm)}" title="กดฟังเสียงคำนี้">
                          ${isNowSpeaking ? "🗣️" : "🔊"}
                        </button>
                        <div>
                          <div class="myanmar-text" style="font-size:22px; font-weight:800;">${escapeHtml(item.word.mm)}</div>
                          <div style="font-size:13px; font-weight:800; color:#1e40af;">🗣️ คำอ่าน: ${escapeHtml(item.word.pron)}</div>
                        </div>
                      </div>
                      <div style="text-align:right;">
                        <div style="font-size:15px; font-weight:900;">${escapeHtml(item.word.th)}</div>
                        <div style="font-size:12px; font-weight:800; color:#334155;">${badge}</div>
                      </div>
                    </div>
                  `;
          })
          .join("")}
            </div>
          </div>
        `
        : "";

    return `
      <div class="card ${passed ? "card-mint" : "card-yellow"}">
        <div class="result-hero">
          <div class="mascot-stage">
            ${window.MascotUI.renderMascotSVG(qz.mascotMood)}
          </div>
          <h2 style="margin:8px 0 4px; font-size:22px; font-weight:900;">${headline}</h2>
          <div class="result-score-big">${qz.score} / ${total}</div>
          <p style="margin:0 0 18px; font-size:14px; font-weight:700; color:#334155;">${subText}</p>

          <div style="display:flex; justify-content:center; flex-wrap:wrap; gap:10px;">
            ${canGoNext
        ? `<button type="button" class="btn btn-lg btn-mint" data-action="play-level" data-level="${qz.levelNum + 1}">🚀 ไปด่านที่ ${qz.levelNum + 1} เลย!</button>`
        : ""
      }
            ${passed && qz.levelNum < TOTAL_LEVELS
        ? `<button type="button" class="btn btn-lg btn-coral" data-action="cancel-auto-next">⏸️ พักดูเฉลยก่อน</button>`
        : ""
      }
            ${isLevelMode
        ? `<button type="button" class="btn btn-lg btn-yellow" data-action="play-level" data-level="${qz.levelNum}">🔄 เล่นด่านที่ ${qz.levelNum} อีกครั้ง</button>`
        : qz.mode === "custom"
          ? `<button type="button" class="btn btn-lg btn-yellow" data-action="replay-custom">🔄 เล่นชุดนี้อีกครั้ง</button>${qz.customCatId ? `<button type="button" class="btn btn-lg btn-sky" data-action="copy-cat-link" data-id="${escapeHtml(qz.customCatId)}">📋 ก๊อปปี้ลิงก์แชร์ Facebook</button>` : ""}`
          : (state.player.mistakes || []).length > 0
            ? `<button type="button" class="btn btn-lg btn-pink" data-action="play-review">📝 ทบทวนคำผิดต่อ</button>`
            : ""
      }
            <button type="button" class="btn btn-lg btn-sky" data-action="go-home">🗺️ กลับหน้าแผนที่</button>
            <button type="button" class="btn btn-lg btn-lavender" data-action="open-feedback">💬 แจ้งคำผิด / เสนอแนะ</button>
          </div>

          ${passed && qz.levelNum < TOTAL_LEVELS
        ? `<div id="autoNextCountdown" style="margin-top:12px; font-size:14px; font-weight:900; color:#15803d;">🚀 กำลังเข้าด่านที่ ${qz.levelNum + 1} ต่ออัตโนมัติใน 3 วินาที...</div>`
        : ""
      }

          ${missedHtml}
        </div>
      </div>
    `;
  }

  function openPlayersModal() {
    const players = window.PlayerStorage.loadPlayers();
    const activeId = state.player.id;
    state.selectedAvatar = "🐱";

    const modalRoot = document.getElementById("modalRoot");
    modalRoot.innerHTML = `
      <div class="modal-backdrop" data-action="close-modal-backdrop">
        <div class="modal-box">
          <div class="modal-head">
            <h3>👥 จัดการผู้เล่น (เก็บข้อมูลในเครื่อง)</h3>
            <button type="button" class="btn btn-sm" data-action="close-modal">✕</button>
          </div>
          <div class="modal-body">
            <div style="font-size:13px; font-weight:800; margin-bottom:8px;">เลือกผู้เล่นที่มีอยู่:</div>
            <div style="display:grid; gap:8px; margin-bottom:18px;">
              ${players
        .map(
          (pl) => `
                  <div class="rank-row ${pl.id === activeId ? "is-me" : ""}" style="margin:0;">
                    <button type="button" data-action="switch-player" data-id="${escapeHtml(pl.id)}" style="flex:1; background:none; border:none; text-align:left; cursor:pointer; display:flex; align-items:center; gap:10px; font-family:inherit; color:#0f172a;">
                      <span style="font-size:26px;">${escapeHtml(pl.avatar)}</span>
                      <div>
                        <div style="font-size:15px; font-weight:900;">${escapeHtml(pl.name)} ${pl.id === activeId ? "✓" : ""}</div>
                        <div style="font-size:12px; font-weight:700; color:#475569;">ด่าน ${pl.unlockedLevel} • ผ่าน ${(pl.passedLevels || []).length} ด่าน</div>
                      </div>
                    </button>
                    ${players.length > 1
              ? `<button type="button" class="btn btn-sm btn-coral" data-action="delete-player" data-id="${escapeHtml(pl.id)}">ลบ</button>`
              : ""
            }
                  </div>
                `
        )
        .join("")}
            </div>

            <div style="border-top:2px dashed #94a3b8; padding-top:14px;">
              <div style="font-size:14px; font-weight:900; margin-bottom:8px;">➕ เพิ่มผู้เล่นใหม่:</div>
              <input id="newPlayerNameInput" class="input-field" type="text" maxlength="24" placeholder="พิมพ์ชื่อเล่น เช่น น้องมิน, พี่บอม..." />
              <div class="avatar-picker" id="avatarPicker">
                ${window.PlayerStorage.AVATARS.map(
          (av) => `
                  <button type="button" class="avatar-option ${av === state.selectedAvatar ? "selected" : ""}" data-action="pick-avatar" data-avatar="${av}">
                    ${av}
                  </button>
                `
        ).join("")}
              </div>
              <button type="button" class="btn btn-mint" style="width:100%;" data-action="create-player">
                ✅ สร้างและสลับเป็นผู้เล่นนี้
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  let feedbackContext = null;

  async function renderFeedbackListInsideModal() {
    const listBox = document.getElementById("feedbackRecentList");
    if (!listBox) return;
    listBox.innerHTML = `<div style="font-size:12.5px; font-weight:700; color:#475569; text-align:center; padding:10px;">กำลังโหลดคอมเม้นต์ล่าสุด...</div>`;
    const res = await window.PlayerStorage.fetchFeedbackList();
    if (!res.rows || res.rows.length === 0) {
      listBox.innerHTML = `<div style="font-size:12.5px; font-weight:700; color:#475569; text-align:center; padding:10px;">ยังไม่มีคอมเม้นต์ — เป็นคนแรกที่ช่วยแนะนำได้เลยครับ!</div>`;
      return;
    }
    listBox.innerHTML = res.rows
      .slice(0, 12)
      .map((item) => {
        const dt = item.created_at
          ? new Date(item.created_at).toLocaleString("th-TH", {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
          })
          : "";
        return `
          <div style="background:#f8fafc; border:2px solid #1e293b; border-radius:12px; padding:9px 11px;">
            <div style="display:flex; justify-content:space-between; gap:6px; flex-wrap:wrap; font-size:11.5px; font-weight:800; color:#334155;">
              <span>👤 ${escapeHtml(item.player_name)} • <span style="background:#fde047; padding:1px 6px; border-radius:999px; border:1px solid #1e293b;">${escapeHtml(item.category)}</span></span>
              <span>${escapeHtml(dt)}</span>
            </div>
            ${item.word_mm
            ? `<div style="margin-top:4px; font-size:12px; font-weight:800; color:#1e40af;">${item.level_no ? `ด่าน ${item.level_no} • ` : ""}<span class="myanmar-text">${escapeHtml(item.word_mm)}</span> (${escapeHtml(item.word_th || "-")})</div>`
            : ""
          }
            <div style="margin-top:4px; font-size:13px; font-weight:700; color:#0f172a; white-space:pre-wrap;">${escapeHtml(item.message)}</div>
          </div>
        `;
      })
      .join("");
  }

  function openFeedbackModal(context = null) {
    feedbackContext = context;
    const defaultCat = context && context.word ? "คำศัพท์/คำแปลผิด" : "เสนอแนะเพิ่มเติม";
    const modalRoot = document.getElementById("modalRoot");
    modalRoot.innerHTML = `
      <div class="modal-backdrop" data-action="close-modal-backdrop">
        <div class="modal-box" style="max-width:500px;">
          <div class="modal-head" style="background:#ddd6fe;">
            <h3>💬 แจ้งข้อผิดพลาด / คอมเม้นต์พัฒนาแอพ</h3>
            <button type="button" class="btn btn-sm" data-action="close-modal">✕</button>
          </div>
          <div class="modal-body">
            ${context && context.word
        ? `
                  <div style="background:#fef9c3; border:2px solid #1e293b; border-radius:14px; padding:10px 12px; margin-bottom:12px;">
                    <div style="font-size:11.5px; font-weight:900; color:#334155;">📌 แนบข้อมูลคำศัพท์อัตโนมัติ${context.levelNum ? ` (ด่านที่ ${context.levelNum})` : ""}:</div>
                    <div class="myanmar-text" style="font-size:20px; font-weight:800; margin-top:2px;">${escapeHtml(context.word.mm)}</div>
                    <div style="font-size:12.5px; font-weight:800;">คำแปล: ${escapeHtml(context.word.th)} • คำอ่าน: ${escapeHtml(context.word.pron)}</div>
                  </div>
                `
        : ""
      }
            <form id="feedbackForm">
              <div style="margin-bottom:10px;">
                <label style="display:block; font-size:12.5px; font-weight:900; margin-bottom:4px;">หัวข้อที่ต้องการแจ้ง:</label>
                <select id="feedbackCategoryInput" class="input-field">
                  <option value="คำศัพท์/คำแปลผิด" ${defaultCat === "คำศัพท์/คำแปลผิด" ? "selected" : ""}>คำศัพท์ / คำแปลผิด</option>
                  <option value="คำอ่านไม่ตรง" ${defaultCat === "คำอ่านไม่ตรง" ? "selected" : ""}>คำอ่านภาษาไทยไม่ตรง</option>
                  <option value="ปัญหาการใช้งาน/บั๊ก" ${defaultCat === "ปัญหาการใช้งาน/บั๊ก" ? "selected" : ""}>ปัญหาการใช้งาน / หน้าจอบั๊ก</option>
                  <option value="เสนอแนะเพิ่มเติม" ${defaultCat === "เสนอแนะเพิ่มเติม" ? "selected" : ""}>เสนอแนะไอเดียเพิ่มเติม</option>
                </select>
              </div>
              <div style="margin-bottom:10px;">
                <label style="display:block; font-size:12.5px; font-weight:900; margin-bottom:4px;">รายละเอียด / คอมเม้นต์:</label>
                <textarea
                  id="feedbackMessageInput"
                  class="input-field"
                  rows="3"
                  maxlength="500"
                  required
                  placeholder="เช่น คำนี้ควรแปลว่า..., คำอ่านควรเป็น..., หรืออยากให้เพิ่ม..."
                ></textarea>
              </div>
              <div id="feedbackStatusMsg" style="font-size:12.5px; font-weight:900; margin-bottom:10px;"></div>
              <button type="submit" id="feedbackSubmitBtn" class="btn btn-mint" style="width:100%;">
                📨 ส่งคอมเม้นต์แจ้งผู้พัฒนา
              </button>
            </form>

            <div style="margin-top:16px; padding-top:12px; border-top:2px dashed #94a3b8;">
              <div style="font-size:13px; font-weight:900; margin-bottom:8px;">📋 คอมเม้นต์ล่าสุดจากผู้เล่น:</div>
              <div id="feedbackRecentList" style="display:grid; gap:8px; max-height:200px; overflow-y:auto;"></div>
            </div>
          </div>
        </div>
      </div>
    `;
    renderFeedbackListInsideModal();
  }

  function closeModal() {
    const modalRoot = document.getElementById("modalRoot");
    if (modalRoot) modalRoot.innerHTML = "";
    feedbackContext = null;
  }

  function render() {
    const root = document.getElementById("app");
    if (!root) return;
    let body = "";
    if (state.view === "welcome") body = renderWelcome();
    else if (state.view === "quiz" && state.quiz) body = renderQuiz();
    else if (state.view === "result" && state.quiz) body = renderResult();
    else body = renderHome();

    root.innerHTML = renderTopBar() + body;

    if (state.view === "welcome") {
      const inp = document.getElementById("welcomeNameInput");
      if (inp) setTimeout(() => inp.focus(), 60);
    }
  }

  // Handle welcome form & feedback form submission
  document.addEventListener("submit", async (e) => {
    if (e.target && e.target.id === "feedbackForm") {
      e.preventDefault();
      const catEl = document.getElementById("feedbackCategoryInput");
      const msgEl = document.getElementById("feedbackMessageInput");
      const statusEl = document.getElementById("feedbackStatusMsg");
      const submitBtn = document.getElementById("feedbackSubmitBtn");
      const message = msgEl ? msgEl.value.trim() : "";
      if (!message) {
        if (msgEl) msgEl.focus();
        return;
      }
      if (submitBtn) submitBtn.disabled = true;
      if (statusEl) statusEl.textContent = "⏳ กำลังส่งคอมเม้นต์...";

      const res = await window.PlayerStorage.submitFeedback({
        player_name: state.player ? state.player.name : "ผู้เล่น",
        category: catEl ? catEl.value : "เสนอแนะเพิ่มเติม",
        level_no: feedbackContext ? feedbackContext.levelNum : state.quiz ? state.quiz.levelNum : null,
        word_mm: feedbackContext && feedbackContext.word ? feedbackContext.word.mm : "",
        word_th: feedbackContext && feedbackContext.word ? feedbackContext.word.th : "",
        word_pron: feedbackContext && feedbackContext.word ? feedbackContext.word.pron : "",
        message,
      });

      if (submitBtn) submitBtn.disabled = false;
      if (res.ok) {
        window.SoundFX.correct();
        if (msgEl) msgEl.value = "";
        if (statusEl) {
          statusEl.textContent =
            res.source === "cloud"
              ? "✅ ขอบคุณมากครับ! บันทึกคอมเม้นต์ขึ้นระบบเรียบร้อยแล้ว"
              : "✅ บันทึกคอมเม้นต์ไว้เรียบร้อยแล้วครับ";
        }
        renderFeedbackListInsideModal();
      } else if (statusEl) {
        statusEl.textContent = "⚠️ ส่งไม่สำเร็จ กรุณาลองใหม่อีกครั้ง";
      }
      return;
    }

    if (e.target && e.target.id === "welcomeForm") {
      e.preventDefault();
      const inp = document.getElementById("welcomeNameInput");
      const name = inp ? inp.value.trim() : "";
      if (!name) {
        if (inp) inp.focus();
        return;
      }
      window.SoundFX.ensureBgm();
      window.SoundFX.correct();

      const existingPlayers = window.PlayerStorage.loadPlayers();
      const matchExisting = existingPlayers.find(
        (pl) => pl.name.trim().toLowerCase() === name.toLowerCase()
      );

      if (matchExisting) {
        matchExisting.avatar = state.welcomeAvatar;
        matchExisting.hasNamed = true;
        window.PlayerStorage.setActivePlayerId(matchExisting.id);
        state.player = window.PlayerStorage.updatePlayer(matchExisting);
      } else {
        state.player = window.PlayerStorage.addPlayer(name, state.welcomeAvatar);
      }

      state.view = "home";
      render();
    }
  });

  // Global Delegated Click Handler
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.getAttribute("data-action");

    if (action === "go-home") {
      stopQuestionTimer();
      stopAutoNextLevel();
      window.SoundFX.stopSpeech();
      state.speakingAllIndex = -1;
      window.SoundFX.pop();
      if (!state.player || !state.player.hasNamed) {
        state.view = "welcome";
      } else {
        state.view = "home";
      }
      state.quiz = null;
      render();
    } else if (action === "speak-word") {
      const mm = btn.getAttribute("data-mm") || "";
      state.speakingAllIndex = -1;
      window.SoundFX.speakBurmese(mm);
    } else if (action === "cancel-auto-next") {
      stopAutoNextLevel();
      const lbl = document.getElementById("autoNextCountdown");
      if (lbl) lbl.textContent = "⏸️ หยุดพักดูเฉลยแล้ว — กดปุ่มสีเขียวด้านบนเมื่อพร้อมไปด่านถัดไปครับ";
      btn.style.display = "none";
      window.SoundFX.pop();
    } else if (action === "speak-all-result") {
      stopAutoNextLevel();
      const list = state.quiz && Array.isArray(state.quiz.answeredLog) ? state.quiz.answeredLog : [];
      if (list.length === 0) return;
      const words = list.map((it) => it.word.mm);
      window.SoundFX.speakSequence(
        words,
        (idx) => {
          state.speakingAllIndex = idx;
          render();
        },
        () => {
          state.speakingAllIndex = -1;
          render();
        }
      );
    } else if (action === "stop-speak-all") {
      window.SoundFX.stopSpeech();
      state.speakingAllIndex = -1;
      render();
    } else if (action === "toggle-sound") {
      window.SoundFX.toggle();
      render();
    } else if (action === "toggle-fullscreen") {
      const el = document.documentElement;
      if (!document.fullscreenElement) {
        if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      } else {
        if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      }
    } else if (action === "toggle-bgm") {
      window.SoundFX.toggleBgm();
      render();
    } else if (action === "next-bgm") {
      if (window.SoundFX.nextBgmTrack) window.SoundFX.nextBgmTrack();
      render();
    } else if (action === "pick-welcome-avatar") {
      state.welcomeAvatar = btn.getAttribute("data-avatar") || "🐘";
      document.querySelectorAll(".avatar-option").forEach((el) => el.classList.remove("selected"));
      btn.classList.add("selected");
      window.SoundFX.ensureBgm();
      window.SoundFX.pop();
    } else if (action === "continue-existing-player") {
      const id = btn.getAttribute("data-id");
      if (id) {
        window.PlayerStorage.setActivePlayerId(id);
        state.player = window.PlayerStorage.getActivePlayer();
        window.SoundFX.ensureBgm();
        window.SoundFX.pop();
        state.view = "home";
        render();
      }
    } else if (action === "set-tab") {
      window.SoundFX.pop();
      state.homeTab = btn.getAttribute("data-tab") || "map";
      render();
      if (state.homeTab === "leaderboard") {
        refreshLeaderboard();
      }
    } else if (action === "filter-world") {
      window.SoundFX.pop();
      state.worldFilter = Number(btn.getAttribute("data-world") || 0);
      render();
    } else if (action === "play-level") {
      window.SoundFX.stopSpeech();
      state.speakingAllIndex = -1;
      const lv = Number(btn.getAttribute("data-level") || 1);
      startLevelQuiz(lv);
    } else if (action === "play-review") {
      window.SoundFX.stopSpeech();
      state.speakingAllIndex = -1;
      startMistakeReview();
    } else if (action === "play-diary-words-all") {
      const seen = new Set();
      const allW = [];
      (state.importedEssays || []).forEach((e) => {
        (e.words || []).forEach((w) => {
          const k = (w.mm || "").trim();
          if (k && !seen.has(k)) { seen.add(k); allW.push(w); }
        });
      });
      startCustomQuiz(`🔤 คำศัพท์จากเรียงความทั้งหมด (${allW.length} คำ)`, allW);
    } else if (action === "play-diary-words-one") {
      const id = btn.getAttribute("data-id");
      const found = (state.importedEssays || []).find((e) => e.id === id);
      if (found && (found.words || []).length > 0) {
        startCustomQuiz(`🔤 คำศัพท์: ${found.title}`, found.words);
      }
    } else if (action === "play-diary-all") {
      const allItems = (state.importedEssays || []).flatMap((e) => e.items || []);
      startCustomQuiz(`📓 เรียงความประจำวันทั้งหมด (${allItems.length} ข้อ)`, allItems);
    } else if (action === "play-diary-one") {
      const id = btn.getAttribute("data-id");
      const found = (state.importedEssays || []).find((e) => e.id === id);
      if (found) startCustomQuiz(`📓 ${found.title}`, found.items || []);
    } else if (action === "delete-diary-one") {
      const id = btn.getAttribute("data-id");
      if (!confirm("ต้องการลบเรียงความนี้ออกจากเกมส์ทายคำศัพท์ใช่ไหมครับ?")) return;
      state.importedEssays = (state.importedEssays || []).filter((e) => e.id !== id);
      saveImportedEssays(state.importedEssays);
      render();
    } else if (action === "play-speaking-words-all") {
      const seen = new Set();
      const allW = [];
      getSpeakingPack().forEach((ls) => {
        (ls.words || []).forEach((w) => {
          const k = (w.mm || "").trim();
          if (k && !seen.has(k)) { seen.add(k); allW.push(w); }
        });
      });
      startCustomQuiz(`🔤 คำศัพท์จากบทฝึกอ่านทั้ง 8 บท (${allW.length} คำ)`, allW);
    } else if (action === "play-speaking-words-lesson") {
      const id = btn.getAttribute("data-id");
      const found = getSpeakingPack().find((ls) => ls.id === id);
      if (found && (found.words || []).length > 0) {
        startCustomQuiz(`🔤 คำศัพท์: ${found.title}`, found.words);
      }
    } else if (action === "play-speaking-all") {
      const allItems = getSpeakingPack().flatMap((ls) => ls.items || []);
      startCustomQuiz(`📖 บทความฝึกอ่านทั้ง 8 บท (${allItems.length} ข้อ)`, allItems);
    } else if (action === "play-speaking-lesson") {
      const id = btn.getAttribute("data-id");
      const found = getSpeakingPack().find((ls) => ls.id === id);
      if (found) startCustomQuiz(`${found.icon} ${found.title}`, found.items || []);
    } else if (action === "play-custom-cat") {
      const id = btn.getAttribute("data-id");
      const found = getCustomCategories().find((c) => c.id === id);
      if (found && (found.items || []).length > 0) {
        startCustomQuiz(`${found.icon} ${found.title}`, found.items, found.id);
      }
    } else if (action === "copy-cat-link") {
      window.SoundFX.pop();
      const id = btn.getAttribute("data-id");
      if (id) copyCategoryLink(id);
    } else if (action === "replay-custom") {
      if (state.quiz && state.quiz.customItems) {
        startCustomQuiz(state.quiz.title, state.quiz.customItems, state.quiz.customCatId);
      }
    } else if (action === "choose-option") {
      const idx = Number(btn.getAttribute("data-index"));
      answerQuestion(idx);
    } else if (action === "next-question") {
      nextQuestion();
    } else if (action === "refresh-leaderboard") {
      window.SoundFX.pop();
      refreshLeaderboard();
    } else if (action === "open-players") {
      window.SoundFX.pop();
      openPlayersModal();
    } else if (action === "open-feedback") {
      window.SoundFX.pop();
      openFeedbackModal(
        state.quiz && state.quiz.levelNum ? { levelNum: state.quiz.levelNum, word: null } : null
      );
    } else if (action === "report-current-word") {
      window.SoundFX.pop();
      const qz = state.quiz;
      const current = qz && qz.questions[qz.currentIndex];
      openFeedbackModal(
        current ? { levelNum: qz.levelNum, word: current.word } : null
      );
    } else if (action === "close-modal") {
      closeModal();
    } else if (action === "close-modal-backdrop") {
      if (e.target === btn) closeModal();
    } else if (action === "pick-avatar") {
      state.selectedAvatar = btn.getAttribute("data-avatar") || "🐘";
      document.querySelectorAll(".avatar-option").forEach((el) => el.classList.remove("selected"));
      btn.classList.add("selected");
      window.SoundFX.pop();
    } else if (action === "create-player") {
      const input = document.getElementById("newPlayerNameInput");
      const name = input ? input.value.trim() : "";
      if (!name) {
        if (input) input.focus();
        return;
      }
      stopQuestionTimer();
      state.player = window.PlayerStorage.addPlayer(name, state.selectedAvatar);
      window.SoundFX.correct();
      closeModal();
      state.view = "home";
      render();
    } else if (action === "switch-player") {
      const id = btn.getAttribute("data-id");
      if (id) {
        stopQuestionTimer();
        window.PlayerStorage.setActivePlayerId(id);
        state.player = window.PlayerStorage.getActivePlayer();
        window.SoundFX.pop();
        closeModal();
        state.view = "home";
        render();
      }
    } else if (action === "delete-player") {
      const id = btn.getAttribute("data-id");
      if (id && window.confirm("ต้องการลบข้อมูลผู้เล่นคนนี้ใช่หรือไม่?")) {
        stopQuestionTimer();
        state.player = window.PlayerStorage.deletePlayer(id);
        openPlayersModal();
        render();
      }
    }
  });

  // Keyboard support on PC (1-4 to answer, Enter/Space to advance)
  document.addEventListener("keydown", (e) => {
    if (state.view !== "quiz" || !state.quiz) return;
    if (document.getElementById("modalRoot")?.innerHTML.trim()) return;
    if (!state.quiz.answered) {
      if (["1", "2", "3", "4"].includes(e.key)) {
        answerQuestion(Number(e.key) - 1);
      }
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      nextQuestion();
    }
  });

  document.addEventListener("fullscreenchange", () => {
    document.body.classList.toggle("is-fullscreen", Boolean(document.fullscreenElement));
    render();
  });

  // Boot: support direct ?cat=<id> share links (e.g. from Facebook), diary import, or normal Welcome/Home flow
  window.addEventListener("DOMContentLoaded", () => {
    state.player = window.PlayerStorage.getActivePlayer();
    state.importedEssays = loadImportedEssays();
    const justImported = checkImportDiaryFromHash();
    const autoStartedCat = !justImported && checkAutoStartCategoryFromUrl();
    if (autoStartedCat) {
      return;
    }
    if (!state.player.hasNamed && !justImported) {
      state.view = "welcome";
    } else {
      state.view = "home";
      window.PlayerStorage.syncPlayerToCloud(state.player).catch(() => { });
    }
    render();
  });
})();
