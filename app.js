/* SpeakFlow OPIc — app logic (vanilla JS, no external dependencies) */
(function () {
  "use strict";

  var D = window.SF_DATA;

  /* ================= Utilities ================= */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function dateStr(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function todayStr() { return dateStr(new Date()); }
  function yesterdayStr() { var d = new Date(); d.setDate(d.getDate() - 1); return dateStr(d); }
  function daySeed() {
    var n = new Date();
    var start = new Date(n.getFullYear(), 0, 0);
    return Math.floor((n - start) / 86400000);
  }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function randPick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function cloneSurvey(s) {
    return { job: s.job, leisure: s.leisure.slice(), sport: s.sport.slice(), travel: s.travel.slice() };
  }

  /* ================= Storage (one key per thing — never written on load) ================= */
  var PREFIX = "sfopics.v1.";
  var K = {
    grade: PREFIX + "grade",
    survey: PREFIX + "survey",
    key: PREFIX + "gemini_key",
    ai: PREFIX + "ai_mode",
    rate: PREFIX + "rate",
    guide: PREFIX + "guide",
    turns: PREFIX + "stats.turns",
    streak: PREFIX + "stats.streak",
    lastDay: PREFIX + "stats.lastDay",
    todayDate: PREFIX + "stats.todayDate",
    todayCount: PREFIX + "stats.todayCount",
    vocabPrefix: PREFIX + "vocab."
  };
  function lsGet(key, fb) { try { var v = localStorage.getItem(key); return v === null ? fb : v; } catch (e) { return fb; } }
  function lsSet(key, val) { try { localStorage.setItem(key, String(val)); return true; } catch (e) { return false; } }
  function lsDel(key) { try { localStorage.removeItem(key); } catch (e) {} }

  function loadVocabFromStorage() {
    var items = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(K.vocabPrefix) === 0) {
          try {
            var it = JSON.parse(localStorage.getItem(k));
            if (it && typeof it.en === "string" && it.en) {
              it.id = k.slice(K.vocabPrefix.length);
              items.push(it);
            }
          } catch (e) {}
        }
      }
    } catch (e) {}
    items.sort(function (a, b) { return (b.savedAt || 0) - (a.savedAt || 0); });
    return items;
  }

  function validGrade(g) {
    return D.GRADES.some(function (x) { return x.id === g; }) ? g : D.DEFAULT_GRADE;
  }
  function parseSurvey(raw) {
    if (!raw) return null;
    try {
      var o = JSON.parse(raw);
      if (!o || typeof o !== "object") return null;
      var out = {};
      D.SURVEY_SCHEMA.forEach(function (sec) {
        var ids = sec.options.map(function (x) { return x.id; });
        if (sec.single) {
          out[sec.id] = ids.indexOf(o[sec.id]) >= 0 ? o[sec.id] : D.DEFAULT_SURVEY[sec.id];
        } else {
          var arr = Array.isArray(o[sec.id]) ? o[sec.id].filter(function (x) { return ids.indexOf(x) >= 0; }) : [];
          out[sec.id] = arr;
        }
      });
      return out;
    } catch (e) { return null; }
  }

  var state = {
    view: "home",
    grade: validGrade(lsGet(K.grade, D.DEFAULT_GRADE)),
    survey: parseSurvey(lsGet(K.survey, "")) || cloneSurvey(D.DEFAULT_SURVEY),
    vocab: loadVocabFromStorage(),
    key: lsGet(K.key, ""),
    ai: lsGet(K.ai, "off") === "on",
    rate: lsGet(K.rate, "1.0") === "0.85" ? "0.85" : "1.0",
    stats: {
      turns: parseInt(lsGet(K.turns, "0"), 10) || 0,
      streak: parseInt(lsGet(K.streak, "0"), 10) || 0,
      lastDay: lsGet(K.lastDay, ""),
      todayDate: lsGet(K.todayDate, ""),
      todayCount: parseInt(lsGet(K.todayCount, "0"), 10) || 0
    },
    session: null,          // active chat session
    rec: null,
    report: null,
    vocabTab: "mine",
    vocabFilter: "all",
    timer: null,
    aiBusy: false,
    hintModelOpen: false,
    guideSetting: lsGet(K.guide, ""),   // "" = grade default | "on" | "off"
    guideTab: "blocks",                  // "blocks" | "shadow" | "direct"
    guideSel: {},                        // { qid: [[chipIdx...], [chipIdx...], [chipIdx...]] }
    guideShadowDone: {},                 // { qid: { sentenceIdx: true } }
    guideInjected: "",                   // last text the guide wrote into the input
    toastTimer: null
  };

  function displayStreak() {
    var t = todayStr(), y = yesterdayStr(), s = state.stats;
    return (s.lastDay === t || s.lastDay === y) ? (s.streak || 0) : 0;
  }
  function todayCount() {
    return state.stats.todayDate === todayStr() ? (state.stats.todayCount || 0) : 0;
  }
  function markTurn() {
    var t = todayStr(), y = yesterdayStr(), s = state.stats;
    if (s.lastDay === t) { /* keep streak */ }
    else if (s.lastDay === y) { s.streak = (s.streak || 0) + 1; }
    else { s.streak = 1; }
    s.lastDay = t;
    s.turns = (s.turns || 0) + 1;
    if (s.todayDate === t) { s.todayCount = (s.todayCount || 0) + 1; }
    else { s.todayDate = t; s.todayCount = 1; }
    lsSet(K.streak, s.streak);
    lsSet(K.lastDay, s.lastDay);
    lsSet(K.turns, s.turns);
    lsSet(K.todayDate, s.todayDate);
    lsSet(K.todayCount, s.todayCount);
  }

  /* ================= Toast / Modal ================= */
  function toast(msg, ms) {
    var el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { el.classList.remove("show"); }, ms || 2200);
  }
  function openModal(html) {
    var root = $("#modalRoot");
    root.innerHTML = '<div class="modal-backdrop" data-backdrop><div class="sheet" role="dialog" aria-modal="true">' + html + "</div></div>";
    var bd = root.firstChild;
    bd.addEventListener("click", function (e) { if (e.target === bd) closeModal(); });
    return root;
  }
  function closeModal() { var root = $("#modalRoot"); if (root) root.innerHTML = ""; }

  /* ================= Speech ================= */
  function speak(text, rate) {
    if (!text) return;
    var synth = window.speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance === "undefined") {
      toast("이 기기에서는 발음 듣기를 지원하지 않아요");
      return;
    }
    try {
      synth.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = "en-US";
      u.rate = rate ? parseFloat(rate) : (parseFloat(state.rate) || 1);
      try {
        var voices = synth.getVoices ? synth.getVoices() : [];
        for (var i = 0; i < voices.length; i++) {
          if (voices[i].lang && voices[i].lang.toLowerCase().indexOf("en") === 0) { u.voice = voices[i]; break; }
        }
      } catch (e) {}
      synth.speak(u);
    } catch (e) {
      toast("발음 듣기를 시작할 수 없어요");
    }
  }
  function updateRateButtons() {
    var a = $("#speedBtn"), b = $("#chatSpeedBtn");
    if (a) a.textContent = state.rate + "x";
    if (b) b.textContent = state.rate + "x";
  }
  function cycleRate() {
    state.rate = state.rate === "1.0" ? "0.85" : "1.0";
    lsSet(K.rate, state.rate);
    updateRateButtons();
    toast("발음 속도 " + state.rate + "x");
  }

  var recognition = null, recActive = false;
  function stopRecognition() {
    if (recognition && recActive) { try { recognition.stop(); } catch (e) {} }
    recActive = false;
    var mb = document.getElementById("micBtn");
    if (mb) { mb.classList.remove("recording"); mb.setAttribute("aria-pressed", "false"); }
  }
  function setupRecognition() {
    var micBtn = $("#micBtn");
    if (!micBtn) return;
    micBtn.addEventListener("click", function () {
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        toast("이 브라우저는 음성 입력을 지원하지 않아요. 키보드로 답해 주세요.");
        return;
      }
      if (recActive && recognition) { try { recognition.stop(); } catch (e) {} return; }
      try {
        recognition = new SR();
        recognition.lang = "en-US";
        recognition.interimResults = true;
        recognition.continuous = false;
        recognition.maxAlternatives = 1;
        var input = $("#answerInput");
        var baseText = input.value.trim();
        recognition.onresult = function (ev) {
          var txt = "";
          for (var i = ev.resultIndex; i < ev.results.length; i++) {
            txt += ev.results[i][0].transcript;
          }
          input.value = (baseText ? baseText + " " : "") + txt.trim();
          autoGrow();
          updateSendState();
        };
        recognition.onerror = function (ev) {
          recActive = false;
          micBtn.classList.remove("recording");
          micBtn.setAttribute("aria-pressed", "false");
          var code = ev && ev.error;
          if (code === "not-allowed" || code === "service-not-allowed") toast("마이크 권한이 없어요. 키보드로 답해 주세요.");
          else if (code === "no-speech") toast("소리가 들리지 않았어요. 다시 눌러 주세요.");
          else if (code === "aborted") { /* user stopped */ }
          else toast("음성 입력을 쓸 수 없어요. 키보드로 답해 주세요.");
        };
        recognition.onend = function () {
          recActive = false;
          micBtn.classList.remove("recording");
          micBtn.setAttribute("aria-pressed", "false");
        };
        recognition.start();
        recActive = true;
        micBtn.classList.add("recording");
        micBtn.setAttribute("aria-pressed", "true");
        toast("듣고 있어요… 영어로 말해 보세요");
      } catch (e) {
        recActive = false;
        micBtn.classList.remove("recording");
        toast("음성 입력을 시작할 수 없어요. 키보드로 답해 주세요.");
      }
    });
  }

  /* ================= Grade helpers ================= */
  var EST_LEVELS = ["IL", "IM1", "IM2", "IM3", "IH", "AL"];
  var TARGET_LEVEL = { "IM1·IM2": "IM2", "IM3": "IM3", "IH": "IH", "AL": "AL" };
  var MODEL_KEY = { "IM1·IM2": "m12", "IM3": "m3", "IH": "mih", "AL": "mal" };
  function buildModel(q, grade) {
    var m = q && q.model;
    if (!m) return "";
    var key = MODEL_KEY[grade] || "m12";
    if (key === "m12") return m.m12;
    if (key === "m3") return [m.m12, m.m3].join(" ");
    if (key === "mih") return [m.m12, m.m3, m.mih].join(" ");
    return [m.m12, m.m3, m.mih, m.mal].join(" ");
  }
  function estIndex(g) { var i = EST_LEVELS.indexOf(g); return i < 0 ? 0 : i; }
  function targetIndexFor(grade) { return estIndex(TARGET_LEVEL[grade] || "IM2"); }
  function gradeRelation(est, targetGrade) {
    var ei = estIndex(est), ti = targetIndexFor(targetGrade);
    if (ei >= ti) {
      return { reached: true, note: ei >= ti + 2 ? "목표보다 여유 있어요! 아주 좋아요." : "목표 " + targetGrade + "에 충분히 닿았어요!" };
    }
    if (ei === ti - 1) return { reached: false, note: "목표 " + targetGrade + "까지 딱 한 걸음!" };
    if (ei === ti - 2) return { reached: false, note: "목표 " + targetGrade + "까지 두 걸음, 천천히 올려요." };
    return { reached: false, note: "기초를 다지는 중이에요. 한 문장씩 늘려 가요." };
  }
  function normalizeEstGrade(v) {
    if (!v) return null;
    var s = String(v).toUpperCase().replace(/\s+/g, "").replace(/[^A-Z0-9]/g, "");
    if (/^AL/.test(s)) return "AL";
    if (/^IH/.test(s)) return "IH";
    if (/^IM3/.test(s)) return "IM3";
    if (/^IM2/.test(s)) return "IM2";
    if (/^IM1/.test(s)) return "IM1";
    if (/^IL/.test(s)) return "IL";
    if (/^NL/.test(s)) return "IL";
    if (s.indexOf("IM") >= 0) return "IM1";
    return null;
  }

  /* ================= Offline grading engine ================= */
  var POINT_LABELS = {
    opener: "도입부 표현",
    grammar: "문법·표현",
    tense: "시제 일관성",
    detail: "구체적 디테일·감정",
    connectors: "연결어·흐름",
    length: "분량"
  };
  var CORR_RULES = [
    { src: "\\bvery like\\b", rep: "really like", reason: "'very'는 동사를 꾸밀 수 없어요. really like가 자연스러워요." },
    { src: "\\bmore better\\b", rep: "better", reason: "better는 이미 비교급이라 more를 붙이지 않아요." },
    { src: "\\bmore easier\\b", rep: "easier", reason: "easier는 이미 비교급이라 more를 붙이지 않아요." },
    { src: "\\bmost best\\b", rep: "the best", reason: "최상급은 the best로 써요." },
    { src: "\\bi have went\\b", rep: "I have gone", reason: "have 다음에는 과거분사 gone을 써요." },
    { src: "\\bi have came\\b", rep: "I have come", reason: "have 다음에는 과거분사 come을 써요." },
    { src: "\\bgoed\\b", rep: "went", reason: "go의 과거형은 went예요." },
    { src: "\\bbuyed\\b", rep: "bought", reason: "buy의 과거형은 bought예요." },
    { src: "\\bdiscuss about\\b", rep: "discuss", reason: "discuss는 about 없이 바로 목적어를 써요." },
    { src: "\\bexplain me\\b", rep: "explain to me", reason: "explain은 explain to me처럼 to를 써요." },
    { src: "\\bmarried with\\b", rep: "married to", reason: "결혼한 상대는 married to로 써요." },
    { src: "\\bdepends of\\b", rep: "depends on", reason: "depend는 on과 함께 써요." },
    { src: "\\binterested about\\b", rep: "interested in", reason: "interested는 in과 함께 써요." },
    { src: "\\bin the weekend\\b", rep: "on the weekend", reason: "주말에는 on the weekend를 써요." },
    { src: "\\bgo to there\\b", rep: "go there", reason: "there 앞에는 to를 쓰지 않아요." },
    { src: "\\bto home\\b", rep: "home", reason: "home 앞에는 to를 쓰지 않아요. go home!" },
    { src: "\\bi'm boring\\b", rep: "I'm bored", reason: "내가 지루한 게 아니라 bored(지루함을 느끼는)예요." },
    { src: "\\bi'm exciting\\b", rep: "I'm excited", reason: "내가 신나는 건 excited예요." },
    { src: "\\bi am agree\\b", rep: "I agree", reason: "agree는 동사라서 I agree로 써요." },
    { src: "\\bi'm agree\\b", rep: "I agree", reason: "agree는 동사라서 I agree로 써요." },
    { src: "\\bcan able to\\b", rep: "can", reason: "can과 be able to는 한 문장에 같이 쓰지 않아요." },
    { src: "\\bhe don't\\b", rep: "he doesn't", reason: "he, she 뒤에는 doesn't를 써요." },
    { src: "\\bshe don't\\b", rep: "she doesn't", reason: "he, she 뒤에는 doesn't를 써요." },
    { src: "\\bhe go\\b", rep: "he goes", reason: "he, she 뒤 동사에는 -s를 붙여요." },
    { src: "\\bshe go\\b", rep: "she goes", reason: "he, she 뒤 동사에는 -s를 붙여요." },
    { src: "\\bthere is many\\b", rep: "there are many", reason: "many 뒤에는 복수라서 there are로 시작해요." },
    { src: "\\bpeople is\\b", rep: "people are", reason: "people은 복수 취급이라 are를 써요." },
    { src: "\\bpeople who is\\b", rep: "people who are", reason: "people은 복수라서 who are를 써요." },
    { src: "\\bthe most favorite\\b", rep: "my favorite", reason: "favorite 앞에는 the most를 쓰지 않아요." },
    { src: "\\bmy most favorite\\b", rep: "my favorite", reason: "favorite는 이미 최고라는 뜻이에요." },
    { src: "\\bin last year\\b", rep: "last year", reason: "last year 앞에는 in을 쓰지 않아요." },
    { src: "\\bin nowadays\\b", rep: "nowadays", reason: "nowadays 앞에는 in을 쓰지 않아요." },
    { src: "\\bin these days\\b", rep: "these days", reason: "these days 앞에는 in을 쓰지 않아요." },
    { src: "\\bvery fun\\b", rep: "a lot of fun", reason: "fun 앞에는 a lot of fun이 자연스러워요." },
    { src: "\\bdo golf\\b", rep: "play golf", reason: "골프는 play golf로 말해요." },
    { src: "\\bplay the golf\\b", rep: "play golf", reason: "운동 이름 앞에는 the를 쓰지 않아요." },
    { src: "\\bi and my friend\\b", rep: "my friend and I", reason: "영어에서는 상대를 먼저, 나를 뒤에 써요." },
    { src: "\\bme and my friend\\b", rep: "my friend and I", reason: "영어에서는 my friend and I 순서로 써요." },
    { src: "\\ban advice\\b", rep: "some advice", reason: "advice는 셀 수 없는 명사라 an을 쓰지 않아요." },
    { src: "\\bin my home\\b", rep: "at home", reason: "집에 있다는 at home으로 말해요." },
    { src: "\\bopen the light\\b", rep: "turn on the light", reason: "불은 turn on으로 켜요." },
    { src: "\\bclose the light\\b", rep: "turn off the light", reason: "불은 turn off로 꺼요." },
    { src: "\\bcatch cold\\b", rep: "catch a cold", reason: "감기는 catch a cold로 말해요." },
    { src: "\\bhow about your opinion\\b", rep: "what do you think", reason: "의견을 물을 때는 what do you think?를 써요." },
    { src: "\\bgive me a favor\\b", rep: "do me a favor", reason: "부탁은 do me a favor로 말해요." },
    { src: "\\bi want learn\\b", rep: "I want to learn", reason: "want 다음에는 to를 써요." },
    { src: "\\bi want go\\b", rep: "I want to go", reason: "want 다음에는 to를 써요." },
    { src: "\\bi can going\\b", rep: "I can go", reason: "can 다음에는 동사원형을 써요." },
    { src: "\\bi will going\\b", rep: "I will go", reason: "will 다음에는 동사원형을 써요." },
    { src: "\\bi very\\b", rep: "I really", reason: "동사를 꾸밀 때는 very 대신 really를 써요." },
    { src: "\\bi\\b(?=[\\s,.!?]|$)", rep: "I", reason: "'I'는 문장 어디서나 항상 대문자로 써요." }
  ];
  var PAST_RE = /\b(was|were|went|had|did|saw|took|got|made|ate|met|felt|enjoyed|loved|stayed|started|decided|visited|played|watched|listened|bought|thought|came|gave|found|told|spent|wanted|liked|walked|talked|laughed|finished|worked|tried|helped|changed|moved|booked|forgot|learned|began|became|chose|drove|flew|sat|stood|spoke|ran|paid|rained|couldn't|didn't)\b/i;
  var ED_RE = /\b(?!need|feed|seed|red|bed|speed|agreed|indeed|hundred|shed|wed|naked|wicked|kind)\w{3,}ed\b/i;
  var PRESENT_HABIT_RE = /\b(usually|often|always|every|weekends?|normally|sometimes|these days|nowadays|like to|try to|on weekends|in my free time)\b/i;
  var NOW_RE = /\b(now|nowadays|these days|today|currently|recently|on the other hand|while|whereas)\b/i;
  var OPENER_START_RE = /^(well|actually|to be honest|honestly|you know|let me think|hmm|so|okay|oh|um)\b/i;
  var FILLER_RE = /\b(actually|to be honest|you know|i mean|personally|honestly|let me think)\b/i;
  var CONN_RE = /\b(because|so|but|also|however|for example|for instance|especially|that's why|then|after that|besides|in addition|first|second|finally|on the other hand|while|although|though|such as|and then)\b/gi;
  var DETAIL_RE = /\b(really|very|so|pretty|quite|amazing|beautiful|delicious|fun|funny|happy|excited|tired|relaxed|relaxing|convenient|comfortable|cozy|busy|quiet|peaceful|kind|friendly|favorite|love|enjoy|great|perfect|special|memorable|stressed|fresh|healthy|warm|cold|clean|safe|easy|hard|big|small|nice|good|awesome|grateful|thankful|proud|surprised|laughed|fantastic|wonderful)\b/gi;
  var LENGTH_GOAL = {
    "IM1·IM2": { words: 25, sents: 3 },
    "IM3": { words: 45, sents: 4 },
    "IH": { words: 65, sents: 5 },
    "AL": { words: 85, sents: 6 }
  };

  function findCorrections(text) {
    var working = String(text || "").trim();
    var found = [];
    for (var r = 0; r < CORR_RULES.length && found.length < 6; r++) {
      var rule = CORR_RULES[r];
      var re = new RegExp(rule.src, "gi");
      var m = re.exec(working);
      if (m) {
        var sample = m[0];
        var nat = sample.replace(new RegExp(rule.src, "gi"), rule.rep);
        if (nat !== sample) {
          var before = working.slice(0, m.index);
          var after = working.slice(m.index + sample.length);
          var sStart = Math.max(before.lastIndexOf("."), before.lastIndexOf("!"), before.lastIndexOf("?"));
          var rest = after.search(/[.!?]/);
          var sentBefore = before.slice(sStart + 1);
          var sentAfter = rest >= 0 ? after.slice(0, rest + 1) : after;
          var sent = (sentBefore + nat + sentAfter).trim();
          if (sent && /[a-z]/.test(sent[0])) sent = sent[0].toUpperCase() + sent.slice(1);
          found.push({ original: sample, natural: nat, reason: rule.reason, sentence: sent });
          working = before + nat + after;
        }
      }
    }
    return found;
  }

  function tenseCheck(text, q) {
    var hasPast = PAST_RE.test(text) || ED_RE.test(text);
    if (q.expect === "past") {
      if (hasPast) return { ok: true, note: "과거 시제를 자연스럽게 썼어요." };
      return { ok: false, note: "과거 이야기는 went, was, -ed로 말해요. (예: Last week, I went...)" };
    }
    if (q.expect === "compare") {
      var hasNow = NOW_RE.test(text);
      if (hasPast && hasNow) return { ok: true, note: "과거와 현재를 잘 비교했어요." };
      if (hasNow) return { ok: false, note: "In the past, people ... 같은 과거 표현도 한 문장 넣어 보세요." };
      return { ok: false, note: "These days, people ... 같은 현재 표현도 한 문장 넣어 보세요." };
    }
    if (q.expect === "present") {
      if (hasPast && !PRESENT_HABIT_RE.test(text)) return { ok: false, note: "평소 습관은 현재 시제로 말해요. (I usually ...)" };
      return { ok: true, note: "현재 시제 흐름이 자연스러워요." };
    }
    return { ok: true, note: "시제 구분이 자연스러워요." };
  }

  function scoreToGrade(s) {
    if (s <= 1) return "IL";
    if (s <= 3) return "IM1";
    if (s <= 5) return "IM2";
    if (s <= 7) return "IM3";
    if (s <= 9) return "IH";
    return "AL";
  }

  function makePraise(fb) {
    var parts = [];
    if (!fb.hasKorean && fb.wordCount >= 45) parts.push(fb.sentCount + "문장으로 차분하게 설명했어요");
    else if (!fb.hasKorean && fb.wordCount >= 20) parts.push("핵심을 또박또박 말했어요");
    else if (!fb.hasKorean) parts.push("첫 문장을 멋지게 시작했어요");
    var tp = null;
    fb.points.forEach(function (p) { if (p.key === "tense") tp = p; });
    if (tp && tp.ok && fb.expect === "past") parts.push("과거 시제도 정확했어요");
    if (tp && tp.ok && fb.expect === "compare") parts.push("과거와 현재를 잘 나눠 말했어요");
    if (fb.grammarOk) parts.push("문법 실수도 없었어요");
    if (fb.points.some(function (p) { return p.key === "opener" && p.ok; })) parts.push("도입부 표현도 자연스러워요");
    if (fb.points.some(function (p) { return p.key === "connectors" && p.ok; })) parts.push("문장이 술술 이어졌어요");
    if (!parts.length) parts.push("영어로 답해 보려는 시도가 정말 좋아요");
    return "👏 " + parts.slice(0, 2).join(" · ") + "!";
  }

  function pickOneTip(points) {
    var order = ["length", "connectors", "detail", "opener", "tense", "grammar"];
    for (var i = 0; i < order.length; i++) {
      var key = order[i];
      var p = null;
      for (var j = 0; j < points.length; j++) { if (points[j].key === key) { p = points[j]; break; } }
      if (p && !p.ok) {
        if (key === "grammar") return { label: "한 단계 업 팁", text: "위 교정 문장을 소리 내어 한 번 따라 말해 보세요. 그게 제일 빨라요!" };
        return { label: "한 단계 업 팁", text: p.note };
      }
    }
    return { label: "한 단계 업 팁", text: "완벽해요! 같은 답을 이유(because)와 느낌(it was really fun)까지 붙여 조금만 더 길게 말해 보세요." };
  }

  function gradeOffline(q, rawText, elapsedSec) {
    var text = String(rawText || "").trim();
    var words = text.split(/\s+/).filter(function (w) { return /[A-Za-z0-9']/.test(w); });
    var wordCount = words.length;
    var sents = text.split(/[.!?]+/).map(function (s) { return s.trim(); }).filter(Boolean);
    var sentCount = sents.length;
    var hasKorean = /[가-힣]/.test(text);
    var corrections = findCorrections(text);
    var openerOk = OPENER_START_RE.test(text) || FILLER_RE.test(text);
    var connCount = (text.match(CONN_RE) || []).length;
    var detailCount = (text.match(DETAIL_RE) || []).length;
    var tense = tenseCheck(text, q);
    var goal = LENGTH_GOAL[state.grade] || LENGTH_GOAL["IM1·IM2"];
    var lengthOk = !hasKorean && wordCount >= goal.words && sentCount >= goal.sents;
    var grammarOk = corrections.length === 0 && !hasKorean;

    var points = [
      { key: "opener", label: POINT_LABELS.opener, ok: openerOk, note: openerOk ? "도입부가 자연스러워요." : "Actually, To be honest 같은 말로 시작해 보세요." },
      { key: "grammar", label: POINT_LABELS.grammar, ok: grammarOk, note: hasKorean ? "영어 문장으로 답해 보세요. 쉬운 단어로도 충분해요!" : (grammarOk ? "고칠 곳이 없어요." : "고친 표현 " + corrections.length + "개를 아래에서 확인해 보세요.") },
      { key: "tense", label: POINT_LABELS.tense, ok: tense.ok, note: tense.note },
      { key: "detail", label: POINT_LABELS.detail, ok: detailCount >= 3, note: detailCount >= 3 ? "구체적인 표현이 잘 들어 있어요." : "really, good, happy 같은 말을 하나 더 넣어 보세요." },
      { key: "connectors", label: POINT_LABELS.connectors, ok: connCount >= 2, note: connCount >= 2 ? "문장이 자연스럽게 이어져요." : "Also, Because 같은 쉬운 연결어를 하나 더 넣어 보세요." },
      { key: "length", label: POINT_LABELS.length, ok: lengthOk, note: lengthOk ? wordCount + "단어 · " + sentCount + "문장, 좋아요!" : "한두 문장만 더! 목표 " + goal.words + "단어 이상 (지금 " + wordCount + "단어)" }
    ];

    var score = 0;
    if (wordCount >= 15) score++;
    if (wordCount >= 35) score++;
    if (wordCount >= 60) score++;
    if (wordCount >= 85) score++;
    if (sentCount >= 2) score++;
    if (sentCount >= 4) score++;
    if (connCount >= 2) score++;
    if (connCount >= 4) score++;
    if (detailCount >= 3) score++;
    if (detailCount >= 6) score++;
    if (openerOk) score++;
    if (grammarOk) score++;
    if (tense.ok) score++;
    if (corrections.length >= 3) score--;
    if (score < 0) score = 0;
    if (wordCount < 8) score = Math.min(score, 1);
    if (hasKorean) score = Math.min(score, 1);
    var est = scoreToGrade(score);

    var fb = {
      source: "offline",
      badge: corrections.length ? "fix" : "perfect",
      corrections: corrections,
      points: points,
      estimatedGrade: est,
      wordCount: wordCount,
      sentCount: sentCount,
      elapsed: elapsedSec || 0,
      hasKorean: hasKorean,
      grammarOk: grammarOk,
      expect: q.expect,
      modelAnswer: null,
      followUp: null,
      aiError: false
    };
    fb.praise = makePraise(fb);
    fb.oneTip = pickOneTip(points);
    fb.strengths = points.filter(function (p) { return p.ok; }).map(function (p) { return p.label + " — " + p.note; });
    fb.improvements = points.filter(function (p) { return !p.ok; }).map(function (p) { return p.label + " — " + p.note; });
    return fb;
  }

  /* ================= Gemini AI grading (user's own key, localStorage only) ================= */
  var GEMINI_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-flash-latest"];

  function isAiOn() { return !!(state.ai && state.key); }

  function buildAiPrompt(q, answer, elapsedSec, grade) {
    var typeLine = (q.kind === "roleplay" ? "Roleplay (" + (q.no || "") + ")" : (q.no ? q.no + " " : "") + (q.typeLabel || q.kind));
    return [
      'You are Ava, a certified OPIc (Oral Proficiency Interview - computer) examiner and English speaking coach for Korean learners.',
      'Grade the candidate\'s answer gently and realistically like a real OPIc test, and coach in Korean.',
      '',
      '[Target grade] ' + grade,
      '[Question type] ' + typeLine,
      '[Question (English)] ' + q.en,
      '[Question (Korean)] ' + q.ko,
      '[Candidate answer] ' + answer,
      '[Speaking time] ' + elapsedSec + ' seconds (recommended 60-90 seconds)',
      '',
      'Return ONLY one JSON object (no markdown, no code fence) with exactly these keys:',
      '{',
      '  "corrections": [{"original": "phrase from the answer that needs fixing", "natural": "natural fix", "reason": "short Korean reason"}],',
      '  "points": [',
      '    {"label": "도입부 표현", "ok": true, "note": "short Korean comment"},',
      '    {"label": "문법·표현", "ok": true, "note": "short Korean comment"},',
      '    {"label": "시제 일관성", "ok": true, "note": "short Korean comment"},',
      '    {"label": "구체적 디테일·감정", "ok": true, "note": "short Korean comment"},',
      '    {"label": "연결어·흐름", "ok": true, "note": "short Korean comment"},',
      '    {"label": "분량", "ok": true, "note": "short Korean comment"}',
      '  ],',
      '  "estimatedGrade": "one of IL, IM1, IM2, IM3, IH, AL",',
      '  "strengths": ["Korean strength 1", "Korean strength 2"],',
      '  "improvements": ["Korean improvement 1", "Korean improvement 2"],',
      '  "modelAnswer": "A natural model OPIc answer in English for the target grade ' + grade + ' (about 60-90 seconds)",',
      '  "followUp": "one natural English follow-up question as the examiner, or an empty string"',
      '}',
      'Rules:',
      '- If the answer is already natural, return an empty corrections array.',
      '- Keep each reason and note under 40 Korean characters. Be encouraging, not harsh.',
      '- Target IM1/IM2: simple words and short sentences. Target IM3: 5-7 sentences with connectors and feelings. Target IH/AL: richer vocabulary and natural idioms.',
      '- For roleplay questions, check whether the candidate asked 3-4 questions and suggested an alternative.',
      '- modelAnswer must fit the requested target grade.'
    ].join("\n");
  }

  function parseJsonLoose(txt) {
    if (!txt) return null;
    var s = String(txt).trim();
    s = s.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
    var i = s.indexOf("{"), j = s.lastIndexOf("}");
    if (i >= 0 && j > i) s = s.slice(i, j + 1);
    try { return JSON.parse(s); } catch (e) { return null; }
  }

  function fetchWithTimeout(url, opts, ms) {
    if (typeof AbortController === "undefined") return fetch(url, opts);
    var c = new AbortController();
    var t = setTimeout(function () { try { c.abort(); } catch (e) {} }, ms);
    var o = {};
    for (var k in opts) o[k] = opts[k];
    o.signal = c.signal;
    return fetch(url, o).then(function (res) { clearTimeout(t); return res; }, function (err) { clearTimeout(t); throw err; });
  }

  function callGemini(prompt) {
    var key = state.key;
    if (!key) return Promise.reject(new Error("NO_KEY"));
    var lastErr = null;
    var idx = 0;
    function next() {
      if (idx >= GEMINI_MODELS.length) return Promise.reject(lastErr || new Error("AI_FAILED"));
      var model = GEMINI_MODELS[idx++];
      var url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + encodeURIComponent(key);
      var body = {
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.6, maxOutputTokens: 1400, responseMimeType: "application/json" }
      };
      return fetchWithTimeout(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, 25000)
        .then(function (res) {
          if (!res.ok) {
            var e = new Error("HTTP " + res.status);
            if (res.status === 400 || res.status === 401 || res.status === 403) e.fatal = true;
            throw e;
          }
          return res.json();
        })
        .then(function (data) {
          var cand = data && data.candidates && data.candidates[0];
          var text = (cand && cand.content && Array.isArray(cand.content.parts)) ? cand.content.parts.map(function (p) { return p.text || ""; }).join("") : "";
          var parsed = parseJsonLoose(text);
          if (parsed && typeof parsed === "object") return { data: parsed, model: model };
          throw new Error("NO_JSON");
        })
        .catch(function (err) {
          lastErr = err;
          if (err && err.fatal) throw err;
          return next();
        });
    }
    return next();
  }

  function labelToKey(label) {
    var l = String(label || "");
    if (/도입|오프너|opener/i.test(l)) return "opener";
    if (/문법|표현|정확|grammar/i.test(l)) return "grammar";
    if (/시제|tense/i.test(l)) return "tense";
    if (/디테일|구체|감정|detail/i.test(l)) return "detail";
    if (/연결|흐름|connector/i.test(l)) return "connectors";
    if (/분량|길이|시간|length/i.test(l)) return "length";
    return null;
  }
  function toStrArr(v) {
    if (!Array.isArray(v)) return [];
    return v.filter(function (x) { return typeof x === "string" && x.trim(); }).map(function (x) { return x.trim(); }).slice(0, 5);
  }

  function normalizeAiFeedback(data, q, rawText, elapsedSec, model) {
    var off = gradeOffline(q, rawText, elapsedSec);
    var corr = [];
    if (Array.isArray(data.corrections)) {
      data.corrections.slice(0, 5).forEach(function (c) {
        if (c && c.original && c.natural) {
          corr.push({ original: String(c.original), natural: String(c.natural), reason: String(c.reason || c.why || "더 자연스러운 표현이에요.") });
        }
      });
    }
    var byKey = {};
    if (Array.isArray(data.points)) {
      data.points.forEach(function (p) {
        if (p && typeof p === "object") {
          var k = labelToKey(p.label);
          if (k && !byKey[k]) byKey[k] = { key: k, label: POINT_LABELS[k], ok: !!p.ok, note: String(p.note || "") };
        }
      });
    }
    var pts = ["opener", "grammar", "tense", "detail", "connectors", "length"].map(function (k) {
      if (byKey[k]) return byKey[k];
      for (var i = 0; i < off.points.length; i++) if (off.points[i].key === k) return off.points[i];
      return { key: k, label: POINT_LABELS[k], ok: true, note: "" };
    });
    if (corr.length === 0 && off.corrections.length > 0) corr = off.corrections;
    var est = normalizeEstGrade(data.estimatedGrade) || off.estimatedGrade;
    var fb = {
      source: "ai",
      model: model,
      badge: corr.length ? "fix" : "perfect",
      corrections: corr,
      points: pts,
      estimatedGrade: est,
      wordCount: off.wordCount,
      sentCount: off.sentCount,
      elapsed: elapsedSec || 0,
      hasKorean: off.hasKorean,
      grammarOk: pts.every(function (p) { return p.key !== "grammar" || p.ok; }),
      expect: q.expect,
      modelAnswer: typeof data.modelAnswer === "string" && data.modelAnswer.trim() ? data.modelAnswer.trim() : null,
      followUp: typeof data.followUp === "string" && data.followUp.trim() ? data.followUp.trim() : null,
      strengths: toStrArr(data.strengths),
      improvements: toStrArr(data.improvements),
      aiError: false
    };
    fb.praise = makePraise(fb);
    fb.oneTip = pickOneTip(pts);
    return fb;
  }

  function aiGrade(q, answer, elapsedSec) {
    var prompt = buildAiPrompt(q, answer, elapsedSec, state.grade);
    return callGemini(prompt).then(function (out) {
      return normalizeAiFeedback(out.data, q, answer, elapsedSec, out.model);
    });
  }

  /* ================= Vocab (표현장) helpers ================= */
  function isSaved(en) {
    return state.vocab.some(function (v) { return v.en === en; });
  }
  function toggleSave(item) {
    var idx = -1;
    for (var i = 0; i < state.vocab.length; i++) { if (state.vocab[i].en === item.en) { idx = i; break; } }
    if (idx >= 0) {
      var removed = state.vocab[idx];
      lsDel(K.vocabPrefix + removed.id);
      state.vocab.splice(idx, 1);
      return false;
    }
    var id = "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    var rec = { en: item.en, ko: item.ko || "", source: item.source || "내 표현", savedAt: Date.now(), reviewed: false };
    lsSet(K.vocabPrefix + id, JSON.stringify(rec));
    rec.id = id;
    state.vocab.unshift(rec);
    return true;
  }

  /* ================= Home ================= */
  var MODES = [
    { id: "survey", emoji: "📝", title: "서베이 설정", sub: "직업·관심사로 맞춤 질문" },
    { id: "intro", emoji: "🎤", title: "1분 자기소개", sub: "1번 고정 질문" },
    { id: "combo", emoji: "🧩", title: "묘사·습관·경험 콤보", sub: "2~10번 · 3문제 연속" },
    { id: "roleplay", emoji: "🎭", title: "롤플레이", sub: "11~13번 · 상황 속 질문" },
    { id: "sudden", emoji: "⚡", title: "돌발 주제", sub: "14~15번 · 비교·사회" },
    { id: "mock", emoji: "🎯", title: "미니 모의고사", sub: "5문항 · 종합 등급 리포트" }
  ];

  function selectedSurveyIds() {
    var sel = [];
    D.SURVEY_SCHEMA.forEach(function (sec) {
      var v = state.survey[sec.id];
      if (sec.single) { if (v) sel.push(v); }
      else if (Array.isArray(v)) sel = sel.concat(v);
    });
    return sel;
  }
  function topicMatch(topic) {
    var sel = selectedSurveyIds();
    var s = 0;
    (topic.tags || []).forEach(function (tag) { if (sel.indexOf(tag) >= 0) s++; });
    return s;
  }
  function topTopics() {
    var arr = D.COMBO_TOPICS.map(function (t) { return { topic: t, score: topicMatch(t) }; });
    arr.sort(function (a, b) { return b.score - a.score; });
    return arr;
  }
  function computeRecommended() {
    var arr = topTopics();
    var max = arr[0].score;
    var top = arr.filter(function (x) { return x.score === max; });
    var t = top[daySeed() % top.length].topic;
    var q = t.questions.reduce(function (a, b) { return (b.en.length < a.en.length) ? b : a; });
    return { topic: t, q: q };
  }
  function surveySummary() {
    var out = [];
    D.SURVEY_SCHEMA.forEach(function (sec) {
      var v = state.survey[sec.id];
      if (sec.single) {
        var o = sec.options.filter(function (x) { return x.id === v; })[0];
        if (o) out.push(o.label);
      } else if (Array.isArray(v) && sec.id !== "travel") {
        v.slice(0, 1).forEach(function (id) {
          var opt = sec.options.filter(function (x) { return x.id === id; })[0];
          if (opt) out.push(opt.label);
        });
      }
    });
    return out.join(" · ") || "서베이를 골라 주세요";
  }

  function renderHome() {
    var view = $("#viewHome");
    var rec = computeRecommended();
    state.rec = rec;
    var streak = displayStreak();
    var tc = todayCount();
    var goal = 1;
    var done = tc >= goal;
    var grade = state.grade;

    var gradeChips = D.GRADES.map(function (g) {
      return '<button type="button" class="grade-chip" data-grade="' + esc(g.id) + '" aria-pressed="' + (g.id === grade) + '" aria-label="' + esc(g.aria) + '"><span class="g-main">' + esc(g.main) + '</span><span class="g-sub">' + esc(g.sub) + "</span></button>";
    }).join("");

    var modeCards = MODES.map(function (m) {
      return '<button type="button" class="mode-card" data-mode="' + m.id + '"><span class="mode-emoji">' + m.emoji + '</span><span class="mode-title">' + esc(m.title) + '</span><span class="mode-sub">' + esc(m.sub) + "</span></button>";
    }).join("");

    view.innerHTML =
      '<section class="card home-top">' +
        '<div class="mission' + (done ? " done" : "") + '" id="missionBar">' +
          '<div class="mission-info">' +
            '<span class="mission-title">' + (done ? "✓ 오늘 미션 완료!" : "오늘의 미션") + "</span>" +
            '<span class="mission-count">' + Math.min(tc, goal) + " / " + goal + "문항 완료</span>" +
            '<span class="mission-streak">🔥 ' + streak + "일 연속</span>" +
          "</div>" +
          '<div class="mission-track"><div class="mission-fill" style="width:' + Math.min(100, (tc / goal) * 100) + '%"></div></div>' +
        "</div>" +
        '<div class="grade-row">' +
          '<span class="row-label">목표 등급</span>' +
          '<div class="seg" id="gradeSeg" role="group" aria-label="목표 등급 선택">' + gradeChips + "</div>" +
        "</div>" +
        '<div class="survey-line">' +
          '<span class="survey-text">내 서베이 · <b>' + esc(surveySummary()) + "</b></span>" +
          '<button type="button" class="text-btn" id="editSurveyBtn">서베이 수정 ›</button>' +
        "</div>" +
      "</section>" +
      '<section class="hero-rec" id="heroRec" aria-label="오늘의 추천 질문">' +
        '<div class="hero-top">' +
          '<span class="hero-kicker">오늘의 추천 · 내 서베이 기반</span>' +
          '<button type="button" class="hero-free" id="heroFree">AI 회화 시작하기 →</button>' +
        "</div>" +
        '<span class="hero-q">' + esc(rec.q.en) + "</span>" +
        '<button type="button" class="hero-cta" id="heroGuide">🧩 오늘의 가이드 연습 시작 →</button>' +
      "</section>" +
      '<div class="sec-head"><h2>실전 모드</h2><span class="sec-note">오픽 실제 유형 그대로</span></div>' +
      '<div class="mode-grid" id="modeGrid">' + modeCards + "</div>";
  }

  function selectGrade(g) {
    var next = validGrade(g);
    if (next === state.grade) return;
    state.grade = next;
    lsSet(K.grade, state.grade);
    renderHome();
    toast("목표 등급을 " + state.grade + "로 바꿨어요");
  }
  function handleMode(mode) {
    if (mode === "survey") setView("survey");
    else if (mode === "intro") startSingle("intro", D.INTRO, "🎤 1분 자기소개");
    else if (mode === "combo") openSheet("combo");
    else if (mode === "roleplay") openSheet("roleplay");
    else if (mode === "sudden") openSheet("sudden");
    else if (mode === "mock") startMock();
  }

  /* ================= Sheets ================= */
  function openSheet(kind) {
    var title = "", desc = "", items = [];
    if (kind === "combo") {
      title = "토픽 선택";
      desc = "토픽 하나를 고르면 묘사 · 습관 · 경험 3문제가 이어져요.";
      var top = topTopics();
      var max = top[0].score;
      var recIds = {};
      if (max > 0) top.forEach(function (x) { if (x.score === max) recIds[x.topic.id] = true; });
      items = D.COMBO_TOPICS.map(function (t) {
        return { id: t.id, emoji: t.emoji, title: t.name, sub: t.questions.length + "문제 · 묘사 → 습관 → 경험", badge: recIds[t.id] ? "서베이 추천" : "" };
      });
    } else if (kind === "roleplay") {
      title = "롤플레이 유형";
      desc = "실제 오픽 11 · 12 · 13번 유형이에요. 상황을 읽고 질문 3~4가지와 대안을 말해 보세요.";
      items = D.ROLEPLAY.map(function (q) {
        return { id: q.id, emoji: "🎭", title: q.no + " 유형", sub: q.shortKo, badge: "" };
      });
    } else if (kind === "sudden") {
      title = "돌발 주제 선택";
      desc = "14 · 15번 유형이에요. 준비 없이도 3문장 공식으로 답해 보세요.";
      items = D.SUDDEN.map(function (q) {
        return { id: q.id, emoji: "⚡", title: q.shortKo, sub: q.en, badge: q.no };
      });
    }
    var html = '<div class="sheet-head"><div class="sheet-title">' + esc(title) + '</div><button type="button" class="sheet-close" data-sheet-close aria-label="닫기">✕</button></div>' +
      '<p class="sheet-desc">' + esc(desc) + '</p><div class="sheet-list">' +
      items.map(function (it) {
        return '<button type="button" class="sheet-option" data-pick="' + esc(it.id) + '"><span class="sheet-opt-emoji">' + it.emoji + '</span><span class="sheet-opt-body"><span class="sheet-opt-title">' + esc(it.title) + (it.badge ? '<span class="badge">' + esc(it.badge) + "</span>" : "") + '</span><span class="sheet-opt-sub">' + esc(it.sub) + '</span></span><span class="sheet-chev">›</span></button>';
      }).join("") +
      "</div>";
    var root = openModal(html);
    $("[data-sheet-close]", root).addEventListener("click", closeModal);
    $$(".sheet-option", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.dataset.pick;
        closeModal();
        if (kind === "combo") startCombo(id);
        else if (kind === "roleplay") {
          var q = D.QUESTION_MAP[id];
          startSingle("roleplay", q, "🎭 롤플레이 · " + q.no);
        } else {
          var q2 = D.QUESTION_MAP[id];
          startSingle("sudden", q2, "⚡ 돌발 주제");
        }
      });
    });
  }

  /* ================= Survey view ================= */
  function recBlockHTML(n) {
    var top = topTopics().slice(0, n);
    return '<section class="rec-block"><div class="survey-head"><h3>맞춤 추천 질문</h3><span class="survey-hint">내 서베이 기반</span></div><div class="card rec-card">' +
      top.map(function (x) {
        var q = x.topic.questions[0];
        return '<div class="rec-item"><span class="rec-emoji">' + x.topic.emoji + '</span><div class="rec-body"><span class="rec-tag">' + esc(x.topic.name) + " · " + esc(q.typeLabel) + '</span><p class="rec-en">' + esc(q.en) + "</p></div></div>";
      }).join("") +
      "</div></section>";
  }
  function renderSurvey() {
    var v = $("#viewSurvey");
    var html = '<div class="sub-top"><button type="button" class="icon-btn" id="surveyBackBtn" aria-label="뒤로">‹</button><div class="sub-title">My Survey</div></div>' +
      '<p class="sub-desc">실제 오픽처럼 내 배경에 맞는 질문을 골라 드려요. 고르는 즉시 저장돼요.</p>' +
      '<div class="survey-wrap">' +
      D.SURVEY_SCHEMA.map(function (sec) {
        var cur = state.survey[sec.id];
        var chips = sec.options.map(function (o) {
          var on = sec.single ? cur === o.id : (Array.isArray(cur) && cur.indexOf(o.id) >= 0);
          return '<button type="button" class="chip survey-chip" data-group="' + sec.id + '" data-id="' + o.id + '" data-single="' + (sec.single ? 1 : 0) + '" aria-pressed="' + on + '">' + esc(o.label) + "</button>";
        }).join("");
        return '<section class="survey-sec"><div class="survey-head"><h3>' + esc(sec.label) + '</h3><span class="survey-hint">' + esc(sec.hint) + '</span></div><div class="chip-row">' + chips + "</div></section>";
      }).join("") +
      recBlockHTML(3) +
      '<div class="survey-cta"><button type="button" class="ghost-btn" id="surveyDoneBtn">저장하고 돌아가기</button><button type="button" class="primary-btn" id="surveyStartBtn">추천 질문으로 연습 시작 →</button></div>' +
      "</div>";
    v.innerHTML = html;
  }

  /* ================= Vocab view ================= */
  function vocabItemHTML(it) {
    var date = it.savedAt ? new Date(it.savedAt) : null;
    var dateLabel = date ? (date.getMonth() + 1) + "/" + date.getDate() : "";
    return '<article class="card vocab-item" data-vid="' + esc(it.id) + '">' +
      '<div class="vocab-meta">' + (it.reviewed ? '<span class="vocab-dot"></span><span>복습 완료</span>' : "<span>미복습</span>") + "<span>·</span><span>" + esc(it.source || "내 표현") + "</span>" + (dateLabel ? "<span>·</span><span>" + dateLabel + "</span>" : "") + "</div>" +
      '<p class="vocab-en">' + esc(it.en) + "</p>" +
      (it.ko ? '<p class="vocab-ko">' + esc(it.ko) + "</p>" : "") +
      '<div class="vocab-actions">' +
        '<button type="button" class="chip-btn" data-act="speak" data-text="' + esc(it.en) + '">🔊 듣기</button>' +
        '<button type="button" class="chip-btn done-toggle" data-act="review" aria-pressed="' + (!!it.reviewed) + '">' + (it.reviewed ? "↺ 미복습으로" : "✓ 복습 완료") + "</button>" +
        '<button type="button" class="chip-btn" data-act="del">삭제</button>' +
      "</div>" +
      "</article>";
  }
  function tplItemsHTML(group) {
    return group.items.map(function (item) {
      var saved = isSaved(item.en);
      return '<div class="tpl-item">' +
        '<div class="tpl-body">' + (item.tag ? '<span class="tpl-tag">' + esc(item.tag) + "</span>" : "") +
          '<p class="tpl-en">' + esc(item.en) + "</p>" + (item.ko ? '<p class="tpl-ko">' + esc(item.ko) + "</p>" : "") + "</div>" +
        '<div class="tpl-btns">' +
          '<button type="button" class="icon-btn tpl-star" data-act="tpl-save" data-en="' + esc(item.en) + '" data-ko="' + esc(item.ko || "") + '" data-source="' + esc("만능 템플릿 · " + group.title) + '" aria-pressed="' + saved + '" aria-label="표현 저장"><span class="star-glyph"></span></button>' +
          '<button type="button" class="icon-btn" data-act="speak" data-text="' + esc(item.en) + '" aria-label="발음 듣기">🔊</button>' +
        "</div></div>";
    }).join("");
  }
  function tplGroupHTML(group, wrapClass, limit) {
    var g = group;
    if (limit && group.items.length > limit) {
      g = { id: group.id, title: group.title, sub: group.sub, items: group.items.slice(0, limit) };
    }
    return '<section class="tpl-group" data-group="' + g.id + '">' +
      '<div class="tpl-block-head"><h3>' + esc(g.title) + (g.featured ? ' <span class="badge">초급 추천</span>' : "") + "</h3>" + (g.sub ? "<span>" + esc(g.sub) + "</span>" : "") + "</div>" +
      '<div class="' + (wrapClass || "tpl-wrap-card") + '">' + tplItemsHTML(g) + "</div>" +
      "</section>";
  }
  function renderVocab() {
    var v = $("#viewVocab");
    var items = state.vocab;
    var all = items.length;
    var unreviewed = items.filter(function (i) { return !i.reviewed; }).length;
    var done = items.filter(function (i) { return !!i.reviewed; }).length;
    var filtered = items.filter(function (it) {
      if (state.vocabFilter === "todo") return !it.reviewed;
      if (state.vocabFilter === "done") return !!it.reviewed;
      return true;
    });
    var filters = [
      { id: "all", label: "전체", n: all },
      { id: "todo", label: "미복습", n: unreviewed },
      { id: "done", label: "완료", n: done }
    ];
    var filterHTML = filters.map(function (f) {
      return '<button type="button" class="chip" data-filter="' + f.id + '" aria-pressed="' + (state.vocabFilter === f.id) + '">' + f.label + " " + f.n + "</button>";
    }).join("");
    var listHTML = filtered.length
      ? filtered.map(vocabItemHTML).join("")
      : '<div class="card empty-state"><b>아직 저장한 표현이 없어요</b>교정 카드나 모범 답안에서 ☆를 누르면 여기에 모여요.</div>';

    var survive = D.TEMPLATES[0];
    var previewHTML = tplGroupHTML(survive, "tpl-wrap-card", 4) +
      '<div style="margin-top:8px"><button type="button" class="ghost-btn" data-act="tpl-more">초급 생존 패턴 전체 보기 →</button></div>';

    var allTplHTML = D.TEMPLATES.map(function (g) { return tplGroupHTML(g, "tpl-wrap-card", 0); }).join("");

    v.innerHTML =
      '<section class="vocab-summary">' +
        '<div class="vocab-stats">' +
          '<div class="vstat"><span class="vstat-num">' + displayStreak() + '</span><span class="vstat-label">🔥 연속 학습일</span></div>' +
          '<div class="vstat"><span class="vstat-num">' + (state.stats.turns || 0) + '</span><span class="vstat-label">완료한 답변</span></div>' +
          '<div class="vstat"><span class="vstat-num">' + all + '</span><span class="vstat-label">★ 저장한 표현</span></div>' +
        "</div>" +
        '<div class="vtabs" role="tablist">' +
          '<button type="button" class="vtab-btn" id="vocabTabMine" role="tab" data-vtab="mine" aria-selected="' + (state.vocabTab === "mine") + '">내 표현</button>' +
          '<button type="button" class="vtab-btn" id="vocabTabTpl" role="tab" data-vtab="tpl" aria-selected="' + (state.vocabTab === "tpl") + '">만능 템플릿</button>' +
        "</div>" +
      "</section>" +
      '<div id="vocabMine"' + (state.vocabTab === "mine" ? "" : " hidden") + ">" +
        '<div class="vocab-filter" role="group" aria-label="복습 필터">' + filterHTML + "</div>" +
        '<div class="vocab-list">' + listHTML + "</div>" +
        '<div class="tpl-block">' + previewHTML + "</div>" +
      "</div>" +
      '<div id="vocabTpl"' + (state.vocabTab === "tpl" ? "" : " hidden") + ">" +
        '<div class="tpl-block" style="margin-top:12px">' + allTplHTML + "</div>" +
      "</div>";
  }

  /* ================= Chat session ================= */
  function findTopic(id) {
    for (var i = 0; i < D.COMBO_TOPICS.length; i++) if (D.COMBO_TOPICS[i].id === id) return D.COMBO_TOPICS[i];
    return null;
  }
  function startSingle(mode, q, title) {
    if (!q) return;
    startSession({ mode: mode, title: title, questions: [q] });
  }
  function startGuidePractice() {
    setGuideSetting(true, true);
    state.guideTab = "blocks";
    var rec = state.rec || computeRecommended();
    startSingle("recommend", rec.q, "🧩 초급 가이드 연습");
  }
  function startCombo(topicId) {
    var t = findTopic(topicId);
    if (!t) return;
    startSession({ mode: "combo", title: t.emoji + " " + t.name, questions: t.questions });
  }
  function pickMockQuestions() {
    var sorted = topTopics();
    var pool = [];
    var a = sorted[0].topic, b = sorted[1].topic, c = sorted[2].topic;
    pool = pool.concat(shuffle(a.questions).slice(0, 2));
    pool.push(randPick(b.questions));
    pool.push(randPick(c.questions));
    pool.push(randPick(D.SUDDEN));
    return shuffle(pool);
  }
  function startMock() {
    startSession({ mode: "mock", title: "🎯 미니 모의고사", questions: pickMockQuestions() });
  }
  function startSession(opts) {
    stopRecognition();
    state.session = {
      mode: opts.mode,
      title: opts.title,
      questions: opts.questions.slice(),
      index: 0,
      messages: [],
      answers: []
    };
    state.hintModelOpen = false;
    closeHint();
    state.guideTab = "blocks";
    setView("chat");
    enterQuestion();
  }
  function sessionProgress(s) {
    var q = s.questions[s.index];
    if (s.mode === "combo") return (s.index + 1) + " / " + s.questions.length + " · " + q.typeLabel;
    if (s.mode === "mock") return (s.index + 1) + " / " + s.questions.length + " · 미니 모의고사";
    if (s.mode === "intro") return "1번 · 고정 질문";
    if (s.mode === "roleplay") return q.no + " 유형 · 롤플레이";
    if (s.mode === "sudden") return q.no + " · " + q.typeLabel;
    return "오늘의 추천";
  }
  function updateChatHeader() {
    var s = state.session;
    if (!s) return;
    $("#chatTitle").textContent = s.title;
    var prog = sessionProgress(s);
    $("#chatProgress").innerHTML = esc(prog) + (isAiOn() ? ' <span class="ai-dot">● AI 정밀 채점</span>' : "");
  }
  function enterQuestion() {
    var s = state.session;
    if (!s) return;
    var q = s.questions[s.index];
    s.messages.push({ role: "ava", kind: "question", qid: q.id, text: q.en, ko: q.ko, showKo: false });
    state.hintModelOpen = false;
    closeHint();
    state.guideSel[q.id] = [[], [], []];
    state.guideShadowDone[q.id] = {};
    state.guideInjected = "";
    var input = $("#answerInput");
    input.value = "";
    autoGrow();
    updateSendState();
    resetTimer(q.sec || [60, 90]);
    updateChatHeader();
    renderChat(true);
  }

  function fbCardHTML(m, idx, showNext) {
    var fb = m.fb;
    var q = D.QUESTION_MAP[m.qid] || D.INTRO;
    var modelText = fb.modelAnswer || buildModel(q, state.grade);
    var modelLabel = fb.modelAnswer ? "AI 모범 답안 · " + state.grade : state.grade + " 모범 답안";
    var rel = gradeRelation(fb.estimatedGrade, state.grade);
    var perfect = fb.badge === "perfect";
    var html = '<div class="fb-card" data-i="' + idx + '">';
    html += '<div class="fb-head"><span class="fb-badge ' + (perfect ? "perfect" : "fix") + '">' + (perfect ? "완벽해요!" : "✨ 더 자연스럽게") + "</span>";
    if (fb.source === "ai") html += '<span class="fb-ai-tag">● AI 정밀 채점</span>';
    html += '<span class="fb-grade">충분 등급 <b>' + esc(fb.estimatedGrade) + "</b></span></div>";
    html += '<p class="praise">' + esc(fb.praise) + "</p>";

    if (fb.corrections && fb.corrections.length) {
      html += '<div class="corr-box">' + fb.corrections.slice(0, 4).map(function (c, ci) {
        var saved = isSaved(c.sentence || c.natural);
        return '<div class="corr-row"><div class="corr-main"><div class="corr-line"><span class="corr-orig">' + esc(c.original) + '</span><span class="corr-arrow">→</span><span class="corr-natural">' + esc(c.natural) + '</span></div><div class="corr-reason">' + esc(c.reason) + "</div></div>" +
          '<button type="button" class="corr-save" data-act="save-corr" data-i="' + idx + '" data-ci="' + ci + '" aria-pressed="' + saved + '" aria-label="교정 표현 저장">' + (saved ? "★" : "☆") + "</button></div>";
      }).join("") + "</div>";
    } else {
      html += '<div class="corr-box"><span class="no-fix">고칠 표현이 없어요. 이대로 아주 자연스러워요!</span></div>';
    }

    html += '<div class="tip-box"><span class="tip-label">한 단계 업 팁 · ' + esc(rel.note) + '</span><span class="tip-text">' + esc(fb.oneTip ? fb.oneTip.text : "") + "</span></div>";

    html += '<ul class="fb-points">' + fb.points.map(function (p) {
      return '<li class="' + (p.ok ? "pt-ok" : "pt-no") + '"><span class="pt-ico">' + (p.ok ? "✓" : "!") + '</span><span class="pt-label">' + esc(p.label) + '</span><span class="pt-note">' + esc(p.note) + "</span></li>";
    }).join("") + "</ul>";

    var modelOpen = !!m.showModel;
    html += '<div class="fb-actions"><button type="button" class="act-btn" data-act="toggle-model" data-i="' + idx + '" aria-pressed="' + (modelOpen ? "true" : "false") + '">💡 ' + (modelOpen ? "모범 답안 숨기기" : "모범 답안 보기") + "</button></div>";

    if (modelOpen) {
      var savedModel = isSaved(modelText);
      html += '<div class="model-box"><div class="model-head"><span class="model-label">' + esc(modelLabel) + '</span><button type="button" class="icon-btn" data-act="speak" data-text="' + esc(modelText) + '" aria-label="모범 답안 듣기">🔊</button></div>' +
        '<p class="model-text">' + esc(modelText) + "</p>" +
        '<div class="model-save-row"><button type="button" class="act-btn" data-act="save-model" data-i="' + idx + '" aria-pressed="' + savedModel + '">' + (savedModel ? "★ 저장됨" : "☆ 모범 답안 저장") + "</button></div></div>";
    }
    if (fb.aiError) html += '<p class="fb-error-note">AI 연결이 안 돼서 오프라인 분석으로 채워 드렸어요.</p>';
    if (showNext) {
      html += '<div class="fb-next"><button type="button" class="primary-btn" data-act="next">' + esc(nextLabel()) + "</button></div>";
    }
    html += "</div>";
    return html;
  }
  function nextLabel() {
    var s = state.session;
    if (!s) return "다음";
    if (s.mode === "mock" && s.index === s.questions.length - 1) return "결과 보기 →";
    if (s.index < s.questions.length - 1) return "다음 질문 →";
    return "연습 마치기";
  }

  function renderChat(doScroll) {
    var s = state.session;
    if (!s) return;
    var scrollEl = $("#chatScroll");
    var before = scrollEl.scrollTop;
    var lastUserIdx = -1;
    s.messages.forEach(function (m, i) { if (m.role === "user" && m.fb && !m.pending) lastUserIdx = i; });
    var lastIdx = s.messages.length - 1;
    var lastMsg = s.messages[lastIdx];
    // The beginner guide opens right under the current question bubble until it is answered.
    var showGuide = !!(lastMsg && lastMsg.role === "ava" && lastMsg.kind === "question");
    var curQ = s.questions[s.index];
    var html = s.messages.map(function (m, i) {
      if (m.role === "ava") {
        var isCurQ = (i === lastIdx && showGuide);
        return '<div class="msg ava' + (isCurQ ? " q-current" : "") + '" data-i="' + i + '"><div class="bubble"><p class="bubble-text">' + esc(m.text) + '</p>' +
          '<p class="bubble-ko"' + (m.showKo ? "" : " hidden") + ">" + esc(m.ko || "") + "</p></div>" +
          '<div class="bubble-tools"><button type="button" class="tool-btn" data-act="speak" data-text="' + esc(m.text) + '">🔊 발음</button>' +
          '<button type="button" class="tool-btn" data-act="toggle-ko" data-i="' + i + '" aria-pressed="' + (m.showKo ? "true" : "false") + '">' + (m.showKo ? "해석 숨기기" : "해석 보기") + "</button></div></div>" +
          (isCurQ ? guideCardHTML(curQ) : "");
      }
      var inner = '<div class="msg user" data-i="' + i + '"><div class="bubble">' + esc(m.text) + "</div>";
      if (m.pending) inner += '<div class="pending-card"><span class="spinner"></span>AI가 오픽 기준으로 채점하고 있어요…</div>';
      else if (m.fb) inner += fbCardHTML(m, i, i === lastUserIdx);
      inner += "</div>";
      return inner;
    }).join("");
    $("#chatList").innerHTML = html;
    if (doScroll) {
      if (showGuide) {
        var qEl = scrollEl.querySelector(".msg.ava.q-current");
        if (qEl) {
          var delta = qEl.getBoundingClientRect().top - scrollEl.getBoundingClientRect().top;
          scrollEl.scrollTop = Math.max(0, scrollEl.scrollTop + delta - 2);
        } else scrollEl.scrollTop = 0;
      } else {
        scrollEl.scrollTop = scrollEl.scrollHeight;
      }
    } else scrollEl.scrollTop = before;
  }

  /* ---------- Timer ---------- */
  function resetTimer(goal) {
    stopTimer();
    state.timer = { startedAt: performance.now(), accumulated: 0, running: true, goal: goal || [60, 90], id: null };
    state.timer.id = setInterval(updateTimerUI, 200);
    updateTimerUI();
  }
  function elapsedMsNow() {
    var t = state.timer;
    if (!t) return 0;
    return t.accumulated + (t.running ? (performance.now() - t.startedAt) : 0);
  }
  function stopTimer() {
    var t = state.timer;
    if (!t) return;
    if (t.id) { clearInterval(t.id); t.id = null; }
    if (t.running) { t.accumulated = t.accumulated + (performance.now() - t.startedAt); t.running = false; }
  }
  function stopTimerAndGetSeconds() {
    stopTimer();
    return Math.max(0, Math.round(elapsedMsNow() / 1000));
  }
  function updateTimerUI() {
    var t = state.timer;
    if (!t) return;
    var sec = Math.floor(elapsedMsNow() / 1000);
    var mm = Math.floor(sec / 60), ss = sec % 60;
    var el = $("#timerText");
    if (el) el.textContent = mm + ":" + String(ss).padStart(2, "0");
    var goalEnd = (t.goal && t.goal[1]) || 90;
    var fill = $("#timerFill");
    if (fill) fill.style.width = Math.min(100, (sec / goalEnd) * 100) + "%";
    var strip = $("#timerStrip"), meta = $("#timerMeta");
    if (strip) {
      strip.classList.toggle("in-goal", sec >= 60 && sec <= goalEnd);
      strip.classList.toggle("over", sec > goalEnd);
    }
    if (meta) meta.textContent = sec > goalEnd ? "90초 초과 · 마무리해요" : (sec >= 60 ? "적정 시간이에요" : "권장 60–90초");
  }

  /* ---------- Hint panel ---------- */
  function closeHint() {
    var p = $("#hintPanel");
    if (p) { p.hidden = true; p.innerHTML = ""; }
    var b = $("#hintBtn");
    if (b) b.setAttribute("aria-pressed", "false");
  }
  function renderHint() {
    var s = state.session;
    if (!s) return;
    var q = s.questions[s.index];
    var easy = state.grade === "IM1·IM2";
    var list = easy ? (q.starters || q.tips || []) : (q.tips || []);
    var title = easy ? "초급 시작 문구" : "추천 표현";
    var modelText = buildModel(q, state.grade);
    var saved = isSaved(modelText);
    var html = '<div class="hint-head"><span class="hint-title">' + esc(title) + '</span><span class="hint-note">탭하면 입력창에 들어가요</span><button type="button" class="icon-btn hint-close" data-hint="close" aria-label="닫기">✕</button></div>' +
      '<div class="hint-list">' + list.map(function (t) {
        return '<button type="button" class="hint-item" data-hint-tip="' + esc(t) + '">' + esc(t) + "</button>";
      }).join("") + "</div>" +
      '<div class="hint-model"><button type="button" class="act-btn hint-model-toggle" data-hint="model-toggle" aria-pressed="' + (state.hintModelOpen ? "true" : "false") + '">💡 ' + (state.hintModelOpen ? "모범 답안 숨기기" : "모범 답안 보기") + " (" + esc(state.grade) + ")</button>";
    if (state.hintModelOpen) {
      html += '<div class="model-box"><div class="model-head"><span class="model-label">' + esc(state.grade) + ' 모범 답안</span><button type="button" class="icon-btn" data-hint="speak" data-text="' + esc(modelText) + '" aria-label="모범 답안 듣기">🔊</button></div>' +
        '<p class="model-text">' + esc(modelText) + "</p>" +
        '<div class="model-save-row"><button type="button" class="act-btn" data-hint="save" data-text="' + esc(modelText) + '" aria-pressed="' + saved + '">' + (saved ? "★ 저장됨" : "☆ 표현 저장") + "</button></div></div>";
    }
    html += "</div>";
    var p = $("#hintPanel");
    p.innerHTML = html;
    p.hidden = false;
    var b = $("#hintBtn");
    if (b) b.setAttribute("aria-pressed", "true");
  }
  function toggleHint() {
    var p = $("#hintPanel");
    if (p.hidden) renderHint();
    else closeHint();
  }
  function appendTip(text) {
    var input = $("#answerInput");
    var cur = input.value.trim();
    input.value = cur ? cur + " " + text : text;
    state.guideInjected = "";
    closeHint();
    autoGrow();
    updateSendState();
    try { input.focus(); } catch (e) {}
  }
  function onHintClick(e) {
    var tip = e.target.closest("[data-hint-tip]");
    if (tip) { appendTip(tip.dataset.hintTip); return; }
    var act = e.target.closest("[data-hint]");
    if (!act) return;
    var a = act.dataset.hint;
    if (a === "close") { closeHint(); return; }
    if (a === "model-toggle") { state.hintModelOpen = !state.hintModelOpen; renderHint(); return; }
    if (a === "speak") { speak(act.dataset.text); return; }
    if (a === "save") {
      var s = state.session;
      if (!s) return;
      var q = s.questions[s.index];
      var added = toggleSave({ en: act.dataset.text, ko: state.grade + " 모범 답안", source: "모범 답안 · " + (q.shortKo || q.typeLabel || "오픽") });
      toast(added ? "표현장에 저장했어요 ★" : "표현장에서 뺐어요");
      renderHint();
      return;
    }
  }

  /* ---------- v2 초급 가이드 (블록 조립 · 따라 말하기 · 직접 입력) ---------- */
  function isGuideOn() {
    if (state.guideSetting === "on") return true;
    if (state.guideSetting === "off") return false;
    // Default: ON for the beginner target grades (IM1·IM2), OFF for the higher grades.
    return state.grade === "IM1·IM2";
  }
  function setGuideSetting(on, silent) {
    state.guideSetting = on ? "on" : "off";
    lsSet(K.guide, state.guideSetting);
    if (!silent) toast(on ? "초급 가이드를 켰어요" : "초급 가이드를 껐어요");
  }
  function guideOf(q) {
    return (q && q.guide && q.guide.blocks && q.guide.blocks.length === 3) ? q.guide : null;
  }
  function guideSelFor(q) {
    if (!state.guideSel[q.id]) state.guideSel[q.id] = [[], [], []];
    var sel = state.guideSel[q.id];
    while (sel.length < 3) sel.push([]);
    return sel;
  }
  function guideShadowDoneFor(qid) {
    if (!state.guideShadowDone[qid]) state.guideShadowDone[qid] = {};
    return state.guideShadowDone[qid];
  }
  function splitSentences(text) {
    var out = [];
    var m;
    var re = /[^.!?]+[.!?]+/g;
    var t = String(text || "");
    while ((m = re.exec(t))) { var s = m[0].trim(); if (s) out.push(s); }
    if (!out.length && t.trim()) out.push(t.trim());
    return out;
  }
  function joinChips(ens, mode) {
    if (ens.length <= 1) return ens.join("");
    if (mode === "and") {
      if (ens.length === 2) return ens[0] + " and " + ens[1];
      return ens.slice(0, -1).join(", ") + ", and " + ens[ens.length - 1];
    }
    return ens.join(" ");
  }
  function composeGuide(q) {
    var g = guideOf(q);
    if (!g) return { text: "", parts: [], filled: 0 };
    var sel = guideSelFor(q);
    var parts = [];
    var filled = 0;
    g.blocks.forEach(function (b, bi) {
      var idxs = (sel[bi] || []).slice().sort(function (a, b2) { return a - b2; });
      if (!idxs.length) { parts.push(""); return; }
      var ens = idxs.map(function (ci) { return (b.chips[ci] && b.chips[ci].en) || ""; }).filter(Boolean);
      if (!ens.length) { parts.push(""); return; }
      filled++;
      var body = [b.lead, joinChips(ens, b.join)].filter(function (x) { return x; }).join(" ");
      parts.push(body + (b.punct || "."));
    });
    return { text: parts.filter(Boolean).join(" "), parts: parts, filled: filled };
  }
  function guideShadowSentences(q) {
    var g = guideOf(q);
    var sents = splitSentences(buildModel(q, state.grade));
    var map = {};
    if (g && g.shadow) g.shadow.forEach(function (s) { if (s && s.en) map[s.en] = s.ko || ""; });
    if (!sents.length && g && g.shadow) sents = g.shadow.map(function (s) { return s.en; });
    return sents.map(function (en) { return { en: en, ko: map[en] || "" }; });
  }
  function setGuideInput(text) {
    var input = $("#answerInput");
    if (!input) return;
    if (text) { input.value = text; state.guideInjected = text; }
    else if (state.guideInjected && input.value === state.guideInjected) { input.value = ""; state.guideInjected = ""; }
    autoGrow();
    updateSendState();
  }

  function guideTabsHTML() {
    var tabs = [
      { id: "blocks", label: "① 블록 조립" },
      { id: "shadow", label: "② 따라 말하기" },
      { id: "direct", label: "③ 직접 입력" }
    ];
    return '<div class="guide-tabs" role="tablist" aria-label="초급 가이드 방식">' + tabs.map(function (t) {
      return '<button type="button" class="guide-tab" role="tab" data-g="tab" data-tab="' + t.id + '" aria-selected="' + (state.guideTab === t.id) + '">' + t.label + "</button>";
    }).join("") + "</div>";
  }

  function guideBlocksHTML(q) {
    var g = guideOf(q);
    if (!g) return "";
    var sel = guideSelFor(q);
    var comp = composeGuide(q);
    var html = '<div class="guide-blocks">';
    g.blocks.forEach(function (b, bi) {
      var chosen = sel[bi] || [];
      var chips = b.chips.map(function (c, ci) {
        var on = chosen.indexOf(ci) >= 0;
        return '<button type="button" class="gchip" data-g="chip" data-b="' + bi + '" data-c="' + ci + '" aria-pressed="' + on + '">' +
          '<span class="gchip-en">' + esc(c.en) + "</span>" + (c.ko ? '<span class="gchip-ko">' + esc(c.ko) + "</span>" : "") + "</button>";
      }).join("");
      html += '<section class="gblock' + (chosen.length ? " on" : "") + '" data-b="' + bi + '">' +
        '<div class="gblock-lead"><span class="gblock-lead-text">' + esc(b.lead) + "</span></div>" +
        '<div class="gblock-sub"><span class="gblock-tag">' + esc(b.tag) + "</span>" + (b.ko ? '<span class="gblock-ko">' + esc(b.ko) + "</span>" : "") +
          '<span class="gblock-count">' + (chosen.length ? chosen.length + "개 선택" : (b.multi ? "여러 개 선택" : "하나 선택")) + "</span></div>" +
        '<div class="gchips">' + chips + "</div>" +
        "</section>";
    });
    html += "</div>";
    html += '<div class="gpreview' + (comp.text ? " ready" : "") + '" data-filled="' + comp.filled + '">' +
      '<div class="gpreview-top"><span class="gpreview-label">조립 미리보기</span><span class="gpreview-count">' + comp.filled + " / 3 단계</span></div>" +
      '<p class="gpreview-text' + (comp.text ? "" : " empty") + '">' + (comp.text ? esc(comp.text) : "칩을 누르면 여기에 영어 문장이 차례로 완성돼요.") + "</p>" +
      '<div class="gpreview-actions">' +
        '<button type="button" class="gsubmit-btn" data-g="submit"' + (comp.text ? "" : " disabled") + ">이대로 답변 제출 →</button>" +
        '<button type="button" class="gclear-btn" data-g="clear"' + (comp.text ? "" : " disabled") + ">다시 고르기</button>" +
      "</div></div>";
    return html;
  }

  function guideShadowHTML(q) {
    var sents = guideShadowSentences(q);
    var done = guideShadowDoneFor(q.id);
    var doneCount = sents.filter(function (_, i) { return !!done[i]; }).length;
    var html = '<div class="gshadow-head"><span class="gshadow-title">한 문장씩 듣고 따라 말해 보세요</span><span class="gshadow-count">' + doneCount + " / " + sents.length + " 완료</span></div>";
    html += '<div class="gs-list">' + sents.map(function (s, i) {
      var on = !!done[i];
      return '<div class="gs-item' + (on ? " done" : "") + '" data-s="' + i + '">' +
        '<p class="gs-en">' + esc(s.en) + "</p>" +
        (s.ko ? '<p class="gs-ko">' + esc(s.ko) + "</p>" : "") +
        '<div class="gs-btns">' +
          '<button type="button" class="gs-btn gs-listen" data-g="speak" data-text="' + esc(s.en) + '" data-rate="0.85" aria-label="천천히 듣기">🔊 0.85x</button>' +
          '<button type="button" class="gs-btn gs-done" data-g="shadow-done" data-s="' + i + '" aria-pressed="' + on + '">' + (on ? "✓ 따라 말했어요" : "✓ 따라 말했어요") + "</button>" +
          '<button type="button" class="gs-btn gs-submit" data-g="shadow-submit" data-s="' + i + '">이 문장으로 답변 제출하기</button>' +
        "</div></div>";
    }).join("") + "</div>";
    html += '<div class="gpreview-actions gshadow-actions">' +
      '<button type="button" class="gsubmit-btn" data-g="shadow-submit-all">전체 문장으로 답변 제출 →</button>' +
      "</div>";
    return html;
  }

  function guideDirectHTML(q) {
    return '<div class="gdirect">' +
      '<p class="gdirect-text">키보드나 🎙️ 마이크로 자유롭게 영어로 답해 보세요.</p>' +
      (q && q.ko ? '<p class="gdirect-ko">질문 뜻 · ' + esc(q.ko) + "</p>" : "") +
      '<div class="gdirect-actions"><button type="button" class="gs-btn" data-g="tab" data-tab="blocks">① 블록 조립으로 돌아가기</button></div>' +
      "</div>";
  }

  function guideCardHTML(q) {
    if (!isGuideOn()) {
      return '<div class="guide-offbar"><span>🧩 초급 가이드가 꺼져 있어요</span><button type="button" class="guide-on-btn" data-g="toggle" aria-pressed="false">가이드 켜기</button></div>';
    }
    if (!guideOf(q)) return "";
    var body = state.guideTab === "shadow" ? guideShadowHTML(q) : (state.guideTab === "direct" ? guideDirectHTML(q) : guideBlocksHTML(q));
    return '<section class="guide-card" aria-label="초급 가이드">' +
      '<div class="guide-head"><span class="guide-title">🧩 초급 가이드</span><span class="guide-grade">' + esc(state.grade) + "</span>" +
        '<button type="button" class="guide-toggle" data-g="toggle" aria-pressed="true">가이드 끄기</button></div>' +
      guideTabsHTML() + body +
      "</section>";
  }

  function onGuideClick(e) {
    var btn = e.target.closest("[data-g]");
    if (!btn) return;
    var s = state.session;
    if (!s) return;
    var q = s.questions[s.index];
    if (!q) return;
    var g = btn.dataset.g;
    if (g === "toggle") {
      var on = !isGuideOn();
      setGuideSetting(on);
      if (on) state.guideTab = "blocks";
      renderChat(false);
      return;
    }
    if (g === "tab") {
      var tab = btn.dataset.tab;
      if (tab === "blocks" || tab === "shadow" || tab === "direct") { state.guideTab = tab; renderChat(false); }
      return;
    }
    if (g === "chip") {
      var gd = guideOf(q);
      if (!gd) return;
      var bi = +btn.dataset.b, ci = +btn.dataset.c;
      var b = gd.blocks[bi];
      if (!b || !b.chips[ci]) return;
      var sel = guideSelFor(q);
      var cur = (sel[bi] || []).slice();
      if (b.multi) {
        var at = cur.indexOf(ci);
        if (at >= 0) cur.splice(at, 1); else cur.push(ci);
      } else {
        cur = (cur.length === 1 && cur[0] === ci) ? [] : [ci];
      }
      sel[bi] = cur;
      var comp = composeGuide(q);
      setGuideInput(comp.text);
      renderChat(false);
      return;
    }
    if (g === "clear") {
      state.guideSel[q.id] = [[], [], []];
      setGuideInput("");
      renderChat(false);
      return;
    }
    if (g === "submit") {
      var comp2 = composeGuide(q);
      if (comp2.text) setGuideInput(comp2.text);
      if ($("#answerInput").value.trim()) submitAnswer();
      return;
    }
    if (g === "speak") { speak(btn.dataset.text, btn.dataset.rate || ""); return; }
    if (g === "shadow-done") {
      var si = +btn.dataset.s;
      var done = guideShadowDoneFor(q.id);
      if (done[si]) delete done[si]; else done[si] = true;
      renderChat(false);
      var sents = guideShadowSentences(q);
      var n = sents.filter(function (_, i) { return !!done[i]; }).length;
      if (n === sents.length) toast("모든 문장 따라 말했어요! 👏");
      return;
    }
    if (g === "shadow-submit") {
      var list = guideShadowSentences(q);
      var item = list[+btn.dataset.s];
      if (!item) return;
      setGuideInput(item.en);
      submitAnswer();
      return;
    }
    if (g === "shadow-submit-all") {
      var all = guideShadowSentences(q).map(function (x) { return x.en; }).join(" ");
      if (!all) return;
      setGuideInput(all);
      submitAnswer();
      return;
    }
  }

  /* ---------- Answer submit ---------- */
  function autoGrow() {
    var input = $("#answerInput");
    if (!input) return;
    input.style.height = "auto";
    input.style.height = Math.min(124, Math.max(44, input.scrollHeight)) + "px";
  }
  function updateSendState() {
    var input = $("#answerInput");
    var btn = $("#sendBtn");
    if (!input || !btn) return;
    btn.disabled = !input.value.trim() || state.aiBusy;
  }

  function finishAnswer(sess, um, q, text, elapsed, fb) {
    if (state.session !== sess) { state.aiBusy = false; updateSendState(); return; }
    um.pending = false;
    um.fb = fb;
    markTurn();
    sess.answers.push({ qid: q.id, text: text, fb: fb, elapsed: elapsed });
    if (fb.followUp && fb.source === "ai") {
      sess.messages.push({ role: "ava", kind: "followup", qid: q.id, text: fb.followUp, ko: "Ava의 꼬리 질문이에요. 자유롭게 이어서 답해 보세요.", showKo: false });
    }
    state.aiBusy = false;
    renderChat(true);
    updateSendState();
  }

  function submitAnswer() {
    var s = state.session;
    if (!s || state.aiBusy) return;
    var input = $("#answerInput");
    var text = input.value.trim();
    if (!text) { toast("영어로 답을 입력해 주세요"); return; }
    var q = s.questions[s.index];
    var elapsed = stopTimerAndGetSeconds();

    var um = { role: "user", qid: q.id, text: text, elapsed: elapsed, pending: isAiOn(), fb: null, showModel: false };
    s.messages.push(um);
    input.value = "";
    state.guideInjected = "";
    autoGrow();
    updateSendState();
    closeHint();

    if (isAiOn()) {
      state.aiBusy = true;
      updateSendState();
      renderChat(true);
      aiGrade(q, text, elapsed).then(function (fb) {
        finishAnswer(s, um, q, text, elapsed, fb);
      }).catch(function () {
        state.aiBusy = false;
        var off = gradeOffline(q, text, elapsed);
        off.aiError = true;
        finishAnswer(s, um, q, text, elapsed, off);
        toast("AI 연결이 안 돼서 오프라인 분석으로 채워 드렸어요");
      });
    } else {
      var fb2 = gradeOffline(q, text, elapsed);
      finishAnswer(s, um, q, text, elapsed, fb2);
    }
  }

  function onNext() {
    var s = state.session;
    if (!s) return;
    if (s.mode === "mock" && s.index === s.questions.length - 1) {
      stopTimer();
      showReport();
      return;
    }
    if (s.index < s.questions.length - 1) {
      s.index++;
      enterQuestion();
      return;
    }
    toast("오늘 연습 완료! 수고했어요 👏");
    state.session = null;
    stopTimer();
    setView("home");
  }

  function onChatListClick(e) {
    var btn = e.target.closest("[data-act]");
    if (!btn) return;
    var s = state.session;
    if (!s) return;
    var act = btn.dataset.act;
    if (act === "speak") { speak(btn.dataset.text); return; }
    if (act === "toggle-ko") {
      var i = +btn.dataset.i;
      var m = s.messages[i];
      if (m) { m.showKo = !m.showKo; renderChat(false); }
      return;
    }
    if (act === "toggle-model") {
      var i2 = +btn.dataset.i;
      var m2 = s.messages[i2];
      if (m2) {
        m2.showModel = !m2.showModel;
        renderChat(false);
        if (m2.showModel) {
          var mb = document.querySelector('.fb-card[data-i="' + i2 + '"] .model-box');
          if (mb) { try { mb.scrollIntoView({ block: "nearest" }); } catch (err) {} }
        }
      }
      return;
    }
    if (act === "save-corr" || act === "save-model") {
      var idx = +btn.dataset.i;
      var um = s.messages[idx];
      if (!um || !um.fb) return;
      var q = D.QUESTION_MAP[um.qid];
      var added;
      if (act === "save-corr") {
        var c = um.fb.corrections[+btn.dataset.ci];
        if (!c) return;
        added = toggleSave({ en: c.sentence || c.natural, ko: c.original + " → " + c.natural + " · " + c.reason, source: "교정 문장" });
      } else {
        var modelText = um.fb.modelAnswer || buildModel(q, state.grade);
        added = toggleSave({ en: modelText, ko: state.grade + " 모범 답안", source: (um.fb.modelAnswer ? "AI 모범 답안" : "모범 답안") + " · " + (q.shortKo || q.typeLabel || "오픽") });
      }
      toast(added ? "표현장에 저장했어요 ★" : "표현장에서 뺐어요");
      renderChat(false);
      return;
    }
    if (act === "next") { onNext(); return; }
  }

  /* ================= Report ================= */
  function buildReport(session) {
    var answers = (session.answers || []).slice(0, session.questions.length);
    var estVals = answers.map(function (a) { return estIndex(a.fb.estimatedGrade); });
    var avg = estVals.length ? estVals.reduce(function (x, y) { return x + y; }, 0) / estVals.length : 0;
    var est = EST_LEVELS[Math.max(0, Math.min(EST_LEVELS.length - 1, Math.round(avg)))];
    var okCount = {}, failCount = {}, failNote = {};
    var totalWords = 0, totalSec = 0;
    answers.forEach(function (a) {
      totalWords += a.fb.wordCount || 0;
      totalSec += a.elapsed || 0;
      (a.fb.points || []).forEach(function (p) {
        if (p.ok) okCount[p.label] = (okCount[p.label] || 0) + 1;
        else { failCount[p.label] = (failCount[p.label] || 0) + 1; if (!failNote[p.label]) failNote[p.label] = p.note; }
      });
    });
    function topKeys(obj, n) {
      return Object.keys(obj).sort(function (a, b) { return obj[b] - obj[a]; }).slice(0, n);
    }
    var strengths = topKeys(okCount, 2).map(function (k) { return { title: k, note: answers.length + "문항 중 " + okCount[k] + "개에서 좋았어요." }; });
    if (!strengths.length) strengths = [{ title: "끝까지 완주했어요", note: "5문항을 모두 답한 것 자체가 큰 힘이에요." }];
    var weak = topKeys(failCount, 2).map(function (k) { return { title: k, note: failNote[k] || "한 문장씩 보완해 보세요." }; });
    if (!weak.length) weak = [{ title: "큰 약점이 없어요", note: "이 컨디션 그대로 유지해요!" }];
    var rows = session.questions.map(function (q, i) {
      return { q: q, est: answers[i] ? answers[i].fb.estimatedGrade : "—", words: answers[i] ? answers[i].fb.wordCount : 0 };
    });
    return {
      est: est,
      rel: gradeRelation(est, state.grade),
      totalWords: totalWords,
      totalSec: totalSec,
      avgWords: answers.length ? Math.round(totalWords / answers.length) : 0,
      strengths: strengths,
      weak: weak,
      rows: rows
    };
  }
  function showReport() {
    state.report = buildReport(state.session);
    renderReport();
    setView("report");
  }
  function renderReport() {
    var v = $("#viewReport");
    var r = state.report;
    if (!r) { v.innerHTML = ""; return; }
    var gap = estIndex(r.est) >= targetIndexFor(state.grade) ? "도달!" : (targetIndexFor(state.grade) - estIndex(r.est)) + "단계";
    var html = '<div class="sub-top"><button type="button" class="icon-btn" id="reportBackBtn" aria-label="뒤로">‹</button><div class="sub-title">미니 모의고사 리포트</div></div>' +
      '<div class="report-wrap">' +
        '<section class="card report-hero">' +
          '<div class="report-hero-top"><span class="report-kicker">' + r.rows.length + '문항 완주 · 종합 추정 등급</span></div>' +
          '<div class="report-grade"><small>예상 등급</small>' + esc(r.est) + "</div>" +
          '<p class="report-goal">목표 ' + esc(state.grade) + " · " + esc(r.rel.note) + "</p>" +
          '<div class="report-stats"><span>총 <b>' + r.totalSec + '초</b></span><span>평균 <b>' + r.avgWords + '단어</b></span><span>목표까지 <b>' + esc(gap) + "</b></span></div>" +
        "</section>" +
        '<section class="card report-sec"><h3 class="ok">강점</h3><ul class="report-list good">' + r.strengths.map(function (s) {
          return '<li><span class="r-ico">✓</span><span><b>' + esc(s.title) + '</b><span class="r-note">' + esc(s.note) + "</span></span></li>";
        }).join("") + "</ul></section>" +
        '<section class="card report-sec"><h3 class="warn">보완하면 좋은 점</h3><ul class="report-list bad">' + r.weak.map(function (s) {
          return '<li><span class="r-ico">!</span><span><b>' + esc(s.title) + '</b><span class="r-note">' + esc(s.note) + "</span></span></li>";
        }).join("") + "</ul></section>" +
        '<section class="card report-sec"><h3>문항별 충분 등급</h3><div class="report-q-list">' + r.rows.map(function (row, i) {
          return '<div class="report-q-row"><span class="report-q-no">' + (i + 1) + '</span><span class="report-q-text">' + esc((row.q.shortKo || row.q.typeLabel || row.q.id) + " · " + row.q.en) + '</span><span class="report-q-grade">' + esc(row.est) + "</span></div>";
        }).join("") + "</div></section>" +
        '<div class="report-cta"><button type="button" class="ghost-btn" id="reportHomeBtn">홈으로</button><button type="button" class="primary-btn" id="reportRetryBtn">다시 도전</button></div>' +
      "</div>";
    v.innerHTML = html;
  }

  /* ================= Settings ================= */
  function maskKey(k) {
    if (!k) return "";
    return k.length <= 4 ? "••••" : "••••" + k.slice(-4);
  }
  function openSettings() {
    var html = '<div class="sheet-head"><div class="sheet-title">설정</div><button type="button" class="sheet-close" data-set="close" aria-label="닫기">✕</button></div>' +
      '<div class="set-section">' +
        '<div class="set-row"><span class="set-label">🧩 초급 가이드 모드</span><label class="switch-wrap"><input type="checkbox" class="switch" id="guideToggle" ' + (isGuideOn() ? "checked" : "") + ' aria-label="초급 가이드 사용"></label></div>' +
        '<p class="set-desc">질문 아래에 항상 펼쳐진 가이드 카드를 보여 줘요. 칩을 눌러 문장을 조립하거나, 한 문장씩 따라 말할 수 있어요. IM1·IM2는 기본으로 켜져 있어요.</p>' +
      "</div>" +
      '<div class="set-section">' +
        '<div class="set-row"><span class="set-label">● AI 정밀 채점 (Gemini)</span><label class="switch-wrap"><input type="checkbox" class="switch" id="aiToggle" ' + (state.ai ? "checked" : "") + ' aria-label="AI 정밀 채점 사용"></label></div>' +
        '<p class="set-desc">Gemini AI가 오픽 기준으로 더 자세히 채점하고, 목표 등급에 맞춘 모범 답안과 꼬리 질문을 만들어 줘요. 꺼 두면 오프라인 채점으로 바로 동작해요.</p>' +
        '<div class="key-row"><input type="password" class="key-input" id="geminiKeyInput" placeholder="Gemini API 키 붙여넣기" autocomplete="off" spellcheck="false" aria-label="Gemini API 키" value="' + esc(state.key) + '"><button type="button" class="chip-btn" id="saveKeyBtn">저장</button></div>' +
        '<div class="key-status" id="keyStatus">' + (state.key ? "저장됨 · " + esc(maskKey(state.key)) : "키를 저장하면 AI 정밀 채점을 켤 수 있어요") + "</div>" +
        '<div class="set-note">키는 이 기기의 저장소(localStorage)에만 저장되고 Google Gemini API로만 전송돼요. 코드·저장소에는 절대 들어가지 않아요.<br>모델: gemini-2.5-flash → gemini-2.0-flash → gemini-flash-latest 자동 폴백 · <a class="link" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">키 발급 받기 ↗</a></div>' +
      "</div>" +
      '<div class="set-section">' +
        '<div class="set-row"><span class="set-label">학습 기록</span></div>' +
        '<p class="set-desc">연속 학습일, 완료한 답변, 표현장을 모두 지워요. AI 키는 그대로 남아요.</p>' +
        '<button type="button" class="danger-link" data-set="reset">학습 기록 초기화</button>' +
      "</div>";
    var root = openModal(html);
    var input = $("#geminiKeyInput", root);
    var status = $("#keyStatus", root);

    $('[data-set="close"]', root).addEventListener("click", closeModal);
    $("#guideToggle", root).addEventListener("change", function (ev) {
      setGuideSetting(ev.target.checked);
    });
    $("#aiToggle", root).addEventListener("change", function (ev) {
      var on = ev.target.checked;
      if (on && !state.key) {
        ev.target.checked = false;
        toast("먼저 Gemini API 키를 저장해 주세요");
        try { input.focus(); } catch (e) {}
        return;
      }
      state.ai = on;
      lsSet(K.ai, on ? "on" : "off");
      toast(on ? "AI 정밀 채점을 켰어요" : "오프라인 모드로 전환했어요");
    });
    function saveKey() {
      var val = input.value.trim();
      if (!val) { status.classList.add("err"); status.textContent = "키를 입력해 주세요"; return; }
      if (/\s/.test(val) || val.length < 20) { status.classList.add("err"); status.textContent = "키 형식이 올바르지 않아요. 다시 확인해 주세요."; return; }
      state.key = val;
      lsSet(K.key, val);
      status.classList.remove("err");
      status.textContent = "저장됨 · " + maskKey(val);
      toast("Gemini API 키를 저장했어요");
    }
    $("#saveKeyBtn", root).addEventListener("click", saveKey);
    input.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); saveKey(); } });
    $('[data-set="reset"]', root).addEventListener("click", openConfirmReset);
  }
  function openConfirmReset() {
    var html = '<div class="sheet-head"><div class="sheet-title">학습 기록 초기화</div><button type="button" class="sheet-close" data-cf="cancel" aria-label="닫기">✕</button></div>' +
      '<p class="confirm-text">연속 학습일과 완료한 답변 수, 저장한 표현을 모두 지울까요? 되돌릴 수 없어요.</p>' +
      '<div class="confirm-btns"><button type="button" class="ghost-btn" data-cf="cancel">취소</button><button type="button" class="primary-btn danger-btn" data-cf="ok">초기화</button></div>';
    var root = openModal(html);
    $$('[data-cf="cancel"]', root).forEach(function (b) { b.addEventListener("click", openSettings); });
    $('[data-cf="ok"]', root).addEventListener("click", function () {
      var toDelete = [];
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (k && k.indexOf(PREFIX + "stats.") === 0) toDelete.push(k);
          if (k && k.indexOf(K.vocabPrefix) === 0) toDelete.push(k);
        }
      } catch (e) {}
      toDelete.forEach(lsDel);
      state.stats = { turns: 0, streak: 0, lastDay: "", todayDate: "", todayCount: 0 };
      state.vocab = [];
      closeModal();
      if (state.view === "vocab") renderVocab(); else renderHome();
      toast("학습 기록을 초기화했어요");
    });
  }

  /* ================= Views / bindings ================= */
  function setView(v) {
    state.view = v;
    document.body.dataset.view = v;
    ["home", "vocab", "survey", "chat", "report"].forEach(function (name) {
      var el = document.getElementById("view" + name.charAt(0).toUpperCase() + name.slice(1));
      if (el) el.hidden = name !== v;
    });
    if (v !== "chat") { stopTimer(); closeHint(); stopRecognition(); }
    if (v === "home") { renderHome(); window.scrollTo(0, 0); }
    if (v === "vocab") { renderVocab(); window.scrollTo(0, 0); }
    if (v === "survey") { renderSurvey(); window.scrollTo(0, 0); }
    if (v === "report") window.scrollTo(0, 0);
    $$(".tab-item").forEach(function (b) { b.setAttribute("aria-selected", String(b.dataset.tab === v)); });
  }

  function bind() {
    updateRateButtons();
    setupRecognition();

    $("#speedBtn").addEventListener("click", cycleRate);
    $("#chatSpeedBtn").addEventListener("click", cycleRate);
    $("#settingsBtn").addEventListener("click", openSettings);

    $$(".tab-item").forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.dataset.tab === state.view) { window.scrollTo(0, 0); return; }
        setView(b.dataset.tab);
      });
    });

    // Home
    $("#viewHome").addEventListener("click", function (e) {
      var g = e.target.closest(".grade-chip");
      if (g) { selectGrade(g.dataset.grade); return; }
      if (e.target.closest("#editSurveyBtn")) { setView("survey"); return; }
      if (e.target.closest("#heroGuide")) { startGuidePractice(); return; }
      if (e.target.closest("#heroFree")) { startSingle("recommend", state.rec.q, "✨ 오늘의 추천"); return; }
      if (e.target.closest("#heroRec")) { startGuidePractice(); return; }
      var m = e.target.closest(".mode-card");
      if (m) handleMode(m.dataset.mode);
    });

    // Survey
    $("#viewSurvey").addEventListener("click", function (e) {
      var chip = e.target.closest(".survey-chip");
      if (chip) {
        var group = chip.dataset.group, id = chip.dataset.id, single = chip.dataset.single === "1";
        if (single) state.survey[group] = id;
        else {
          var arr = Array.isArray(state.survey[group]) ? state.survey[group].slice() : [];
          var i = arr.indexOf(id);
          if (i >= 0) arr.splice(i, 1); else arr.push(id);
          state.survey[group] = arr;
        }
        lsSet(K.survey, JSON.stringify(state.survey));
        var y = window.scrollY;
        renderSurvey();
        window.scrollTo(0, y);
        return;
      }
      if (e.target.closest("#surveyBackBtn")) { setView("home"); return; }
      if (e.target.closest("#surveyDoneBtn")) { toast("서베이를 저장했어요"); setView("home"); return; }
      if (e.target.closest("#surveyStartBtn")) {
        var top = topTopics()[0].topic;
        startCombo(top.id);
        return;
      }
    });

    // Vocab
    $("#viewVocab").addEventListener("click", function (e) {
      var vt = e.target.closest("[data-vtab]");
      if (vt) {
        state.vocabTab = vt.dataset.vtab;
        var y0 = window.scrollY;
        renderVocab();
        window.scrollTo(0, y0);
        return;
      }
      var f = e.target.closest("[data-filter]");
      if (f) {
        state.vocabFilter = f.dataset.filter;
        var y1 = window.scrollY;
        renderVocab();
        window.scrollTo(0, y1);
        return;
      }
      var btn = e.target.closest("[data-act]");
      if (!btn) return;
      var act = btn.dataset.act;
      if (act === "speak") { speak(btn.dataset.text); return; }
      if (act === "tpl-more") {
        state.vocabTab = "tpl";
        var y2 = window.scrollY;
        renderVocab();
        window.scrollTo(0, 0);
        return;
      }
      if (act === "review" || act === "del") {
        var card = btn.closest(".vocab-item");
        if (!card) return;
        var vid = card.dataset.vid;
        var idx = -1;
        for (var i = 0; i < state.vocab.length; i++) if (state.vocab[i].id === vid) { idx = i; break; }
        if (idx < 0) return;
        if (act === "review") {
          var it = state.vocab[idx];
          it.reviewed = !it.reviewed;
          lsSet(K.vocabPrefix + it.id, JSON.stringify({ en: it.en, ko: it.ko || "", source: it.source || "내 표현", savedAt: it.savedAt || Date.now(), reviewed: !!it.reviewed }));
          var y3 = window.scrollY;
          renderVocab();
          window.scrollTo(0, y3);
          toast(it.reviewed ? "복습 완료로 표시했어요" : "미복습으로 되돌렸어요");
        } else {
          var rem = state.vocab[idx];
          lsDel(K.vocabPrefix + rem.id);
          state.vocab.splice(idx, 1);
          var y4 = window.scrollY;
          renderVocab();
          window.scrollTo(0, y4);
          toast("표현을 삭제했어요");
        }
        return;
      }
      if (act === "tpl-save") {
        var added = toggleSave({ en: btn.dataset.en, ko: btn.dataset.ko, source: btn.dataset.source });
        var y5 = window.scrollY;
        renderVocab();
        window.scrollTo(0, y5);
        toast(added ? "표현장에 저장했어요 ★" : "표현장에서 뺐어요");
        return;
      }
    });

    // Chat
    $("#chatBack").addEventListener("click", function () {
      state.session = null;
      state.aiBusy = false;
      stopTimer();
      stopRecognition();
      closeHint();
      setView("home");
    });
    $("#chatList").addEventListener("click", onChatListClick);
    $("#chatList").addEventListener("click", onGuideClick);
    $("#hintBtn").addEventListener("click", toggleHint);
    $("#hintPanel").addEventListener("click", onHintClick);
    $("#composer").addEventListener("submit", function (e) {
      e.preventDefault();
      if (state.aiBusy) return;
      submitAnswer();
    });
    $("#answerInput").addEventListener("input", function () {
      if (state.guideInjected && $("#answerInput").value !== state.guideInjected) state.guideInjected = "";
      autoGrow(); updateSendState();
    });
    $("#answerInput").addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        if (!$("#sendBtn").disabled) submitAnswer();
      }
    });

    // Report
    $("#viewReport").addEventListener("click", function (e) {
      if (e.target.closest("#reportBackBtn") || e.target.closest("#reportHomeBtn")) {
        state.session = null;
        state.report = null;
        setView("home");
        return;
      }
      if (e.target.closest("#reportRetryBtn")) {
        state.session = null;
        startMock();
        return;
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && $("#modalRoot").innerHTML) closeModal();
    });
  }

  function init() {
    bind();
    setView("home");
  }

  // Small debug surface for local verification (no secrets).
  window.__SF = {
    version: "2.0",
    state: state,
    buildModel: buildModel,
    buildAiPrompt: buildAiPrompt,
    gradeOffline: gradeOffline,
    GEMINI_MODELS: GEMINI_MODELS,
    isGuideOn: isGuideOn,
    composeGuide: composeGuide,
    guideShadowSentences: guideShadowSentences
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
