(function () {
  var DEFAULT_INVITE = "Hey, do you want to play a game with us?";
  var DEFAULT_RIDDLE = [
    "Someone will soon appear on this call.",
    "Introduce yourself to them.",
    "A question will follow after this message: ask them, then debate it.",
    "One deep question per call.",
    "If they won't do something, refuse, or dodge, ask why, and keep digging for the real reason.",
    "If they get it wrong, tell them, but DON'T give the answer.",
    "Let them try again.",
    "When they get it right, congratulate them.",
    "If there's time left, talk through their thinking and how they got it wrong at first.",
    "Say \u201cI agree\u201d to begin."
  ].join("\n");
  var DEFAULT_DEBATE = [
    "Someone will soon appear on this call.",
    "Introduce yourself to them.",
    "A question will follow after this message: ask them, then debate it.",
    "One deep question per call.",
    "Share your own view and try to win them over.",
    "If they won't answer, refuse, or dodge, ask why, and keep digging for the real reason.",
    "Challenge anything that doesn't add up, but stay friendly.",
    "If there's time left, ask whether either of you changed your mind, and why.",
    "Say \u201cI agree\u201d to begin."
  ].join("\n");
  var DEFAULT_MISSION = [
    "Someone will soon appear on this call.",
    "Introduce yourself to them.",
    "Your secret mission will follow after this message.",
    "Don't reveal it.",
    "Chat naturally and steer them towards it.",
    "If they won't do something, refuse, or dodge, ask why, and keep digging.",
    "When you succeed, tell them what your mission was.",
    "Say \u201cI agree\u201d to begin."
  ].join("\n");
  var DEFAULT_GAME = [
    "Someone will soon appear on this call.",
    "Introduce yourself to them.",
    "A quick game will follow after this message.",
    "Explain the game, then play it with them.",
    "If they stop, refuse, or dodge, ask why, and push them to keep going.",
    "Say \u201cI agree\u201d to begin."
  ].join("\n");
  var DEFAULT_INTERVIEW = [
    "This is a quick-fire interview.",
    "Ask each question on screen in order, one at a time.",
    "Wait for a real answer before moving on.",
    "If they dodge or refuse, ask why.",
    "Keep a calm, neutral tone, and react only to how they answer."
  ].join("\n");
  var BRIEFING_VERSION = "6";
  var KEYS = {
    topic: "cueTopic",
    seen: "cueTopicSeen",
    invite: "cueInvite",
    inviteSeconds: "cueInviteSeconds",
    riddle: "cueBriefingRiddle",
    debate: "cueBriefingDebate",
    mission: "cueBriefingMission",
    game: "cueBriefingGame",
    interview: "cueBriefingInterview",
    briefingSeconds: "cueBriefingSeconds",
    postRead: "cuePostRead",
    crawlSpeed: "cueCrawlSpeed",
    cards: "cueMyCards",
  };

  var idle = document.getElementById("idle");
  var drop = document.getElementById("drop");
  var preview = document.getElementById("preview");
  var start = document.getElementById("start");
  var fileInput = document.getElementById("file");
  var invite = document.getElementById("invite");
  var inviteText = document.getElementById("invite-text");
  var briefing = document.getElementById("briefing");
  var briefingText = document.getElementById("briefing-text");
  var question = document.getElementById("question");
  var crawl = document.getElementById("crawl");
  var questionText = document.getElementById("question-text");
  var questionImage = document.getElementById("question-image");
  var black = document.getElementById("black");
  var gear = document.getElementById("gear");
  var listen = document.getElementById("listen");
  var sheet = document.getElementById("sheet");
  var composer = document.getElementById("composer");
  var topicInput = document.getElementById("topic");
  var curl = document.getElementById("curl");
  var copy = document.getElementById("copy");
  var inviteSetting = document.getElementById("invite-setting");
  var inviteSeconds = document.getElementById("invite-seconds");
  var riddleSetting = document.getElementById("riddle-setting");
  var debateSetting = document.getElementById("debate-setting");
  var missionSetting = document.getElementById("mission-setting");
  var gameSetting = document.getElementById("game-setting");
  var interviewSetting = document.getElementById("interview-setting");
  var crawlSpeedInput = document.getElementById("crawl-speed");
  var briefingSeconds = document.getElementById("briefing-seconds");
  var postRead = document.getElementById("post-read");
  var awake = document.getElementById("awake");

  var source = null;
  var reconnectTimer = 0;
  var timers = [];
  var imageUrl = "";
  var clipObjectUrl = "";
  var crawlRaf = 0;
  var crawlState = { offset: 0, paused: false, last: 0 };
  var SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
  var loaded = blankLoaded();
  var wakeLock = null;

  function settings() {
    var inviteLine = localStorage.getItem(KEYS.invite);
    var inviteS = Number(localStorage.getItem(KEYS.inviteSeconds));
    var briefS = Number(localStorage.getItem(KEYS.briefingSeconds));
    var post = Number(localStorage.getItem(KEYS.postRead));
    var speed = Number(localStorage.getItem(KEYS.crawlSpeed));
    function master(key, fallback) {
      var value = localStorage.getItem(key);
      return value == null || value === "" ? fallback : value;
    }
    return {
      topic: localStorage.getItem(KEYS.topic) || "",
      invite: inviteLine == null || inviteLine === "" ? DEFAULT_INVITE : inviteLine,
      inviteSeconds: Number.isFinite(inviteS) && inviteS >= 1 ? inviteS : 5,
      briefings: {
        riddle: master(KEYS.riddle, DEFAULT_RIDDLE),
        debate: master(KEYS.debate, DEFAULT_DEBATE),
        mission: master(KEYS.mission, DEFAULT_MISSION),
        game: master(KEYS.game, DEFAULT_GAME),
        interview: master(KEYS.interview, DEFAULT_INTERVIEW),
      },
      briefingSeconds: Number.isFinite(briefS) && briefS >= 1 ? briefS : 10,
      postRead: Number.isFinite(post) && post >= 0 ? post : 5,
      crawlSpeed: Number.isFinite(speed) && speed >= 5 ? speed : 25,
    };
  }

  function secretTopic() {
    var bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    var hex = Array.prototype.map.call(bytes, function (b) {
      return b.toString(16).padStart(2, "0");
    }).join("");
    return "aichronicles-" + hex;
  }

  function ensureTopic() {
    var topic = localStorage.getItem(KEYS.topic);
    if (!topic) {
      topic = secretTopic();
      localStorage.setItem(KEYS.topic, topic);
    }
    return topic;
  }

  function curlText(topic) {
    return "curl -d 'Say the word mayonnaise... without saying it.' ntfy.sh/" + topic + "\n\n" +
      "curl -d '{\"question\":\"How many times does the letter D appear when you spell out the names of all seven days of the week?\",\"answer\":\"monDay\\ntuesDay\\nweDnesDay\\nthursDay\\nfriDay\\nsaturDay\\nsunDay\\n= 8 letter D's\"}' ntfy.sh/" + topic;
  }

  function blankLoaded() {
    return { text: "", image: false, briefing: null, answer: "", type: "debate", highlight: "", set: "Originals", series: [], step: 0, display: "card", clip: "", custom: false, title: "", id: "" };
  }

  function show(el) { el.hidden = false; }
  function hide(el) { el.hidden = true; }

  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  function later(fn, ms) {
    var id = setTimeout(fn, ms);
    timers.push(id);
  }

  function setChrome(on) {
    gear.hidden = !on;
    listen.hidden = !on;
    document.body.classList.toggle("on-idle", on && !idle.hidden);
  }

  function showIdle() {
    clearTimers();
    stopCrawl();
    stopClip();
    hide(briefing);
    hide(question);
    hide(crawl);
    hide(black);
    hide(document.getElementById("paste-sheet"));
    show(idle);
    setChrome(true);
    var save = document.getElementById("save-card");
    if (loaded.text || loaded.image || loaded.clip || (loaded.series && loaded.series.length)) {
      preview.hidden = false;
      preview.textContent = loaded.image ? "Card ready" : (loaded.display === "crawl" ? "Crawl ready" : (loaded.clip && !loaded.text ? "Clip ready" : loaded.text));
      start.hidden = false;
      hide(drop);
      save.hidden = !loaded.custom || loaded.image;
    } else {
      preview.hidden = true;
      start.hidden = true;
      save.hidden = true;
      show(drop);
    }
  }

  function widestWord(el, size) {
    var probe = document.getElementById("probe");
    var style = getComputedStyle(el);
    probe.style.fontFamily = style.fontFamily;
    probe.style.fontWeight = "800";
    probe.style.fontSize = size + "px";
    var widest = 0;
    String(el.textContent || "").split(/\s+/).forEach(function (word) {
      if (!word) return;
      probe.textContent = word;
      if (probe.scrollWidth > widest) widest = probe.scrollWidth;
    });
    return widest;
  }

  function shortLines(text, maxChars) {
    return String(text || "").split("\n").map(function (para) {
      var words = para.trim().split(/\s+/).filter(Boolean);
      if (!words.length) return "";
      var lines = [];
      var line = "";
      words.forEach(function (word) {
        var next = line ? line + " " + word : word;
        if (line && next.length > maxChars) {
          lines.push(line);
          line = word;
        } else {
          line = next;
        }
      });
      if (line) lines.push(line);
      return lines.join("\n");
    }).join("\n");
  }

  function fitToBox(el, box) {
    if (!el || !box) return;
    var width = box.clientWidth;
    var height = box.clientHeight;
    if (width < 24 || height < 24) return;
    var lo = 14;
    var hi = Math.max(lo, Math.min(160, Math.floor(height * 0.45)));
    var best = lo;
    while (lo <= hi) {
      var mid = Math.floor((lo + hi) / 2);
      el.style.fontSize = mid + "px";
      el.style.lineHeight = "1.18";
      var tooTall = el.scrollHeight > height + 1;
      var tooWide = el.scrollWidth > width + 1 || widestWord(el, mid) > width;
      if (!tooTall && !tooWide) {
        best = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    el.style.fontSize = best + "px";
  }

  function scheduleFit() {
    requestAnimationFrame(function () {
      fitVisible();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitVisible);
    });
  }

  function fitVisible() {
    if (!invite.hidden) fitToBox(inviteText, invite.querySelector(".card-inner"));
    if (!briefing.hidden) fitToBox(briefingText, briefing.querySelector(".card-inner"));
    if (!question.hidden) {
      fitToBox(questionText, document.getElementById("question-fit"));
      var answerBody = document.getElementById("answer-text");
      var answerBox = document.getElementById("answer-body");
      if (!document.getElementById("answer-note").hidden) fitToBox(answerBody, answerBox);
    }
  }

  function renderSentences(el, text) {
    var parts = String(text || "").split(/\n+/).map(function (part) { return part.trim(); }).filter(Boolean);
    if (parts.length <= 1) {
      var found = String(text || "").match(/[^.!?]+[.!?]+(?:["”']|$)|[^.!?]+$/g) || [text];
      parts = found.map(function (part) { return part.trim(); }).filter(Boolean);
    }
    el.innerHTML = "";
    parts.forEach(function (sentence) {
      var p = document.createElement("p");
      p.textContent = sentence;
      el.appendChild(p);
    });
  }

  function showInvite(text) {
    stopCrawl();
    hide(idle);
    hide(briefing);
    hide(question);
    hide(crawl);
    hide(black);
    hide(sheet);
    hide(composer);
    hide(document.getElementById("picker"));
    setChrome(false);
    inviteText.textContent = text;
    show(invite);
    scheduleFit();
  }

  function showBriefing(text) {
    hide(idle);
    hide(invite);
    hide(question);
    hide(crawl);
    hide(black);
    hide(sheet);
    hide(composer);
    hide(document.getElementById("picker"));
    setChrome(false);
    renderSentences(briefingText, text);
    show(briefing);
    scheduleFit();
  }

  function showQuestion() {
    hide(idle);
    hide(invite);
    hide(briefing);
    hide(crawl);
    hide(black);
    hide(document.getElementById("picker"));
    setChrome(false);
    show(question);
    if (loaded.image && imageUrl) {
      questionText.hidden = true;
      questionImage.hidden = false;
      questionImage.src = imageUrl;
    } else {
      questionImage.hidden = true;
      questionImage.removeAttribute("src");
      questionText.hidden = false;
      questionText.textContent = stepText();
    }
    var next = document.getElementById("next-step");
    var more = loaded.series.length > 1 && loaded.step < loaded.series.length - 1;
    next.hidden = !more;
    next.textContent = more ? "Next · " + (loaded.step + 1) + "/" + loaded.series.length : "Next";
    var note = document.getElementById("answer-note");
    if (loaded.answer) {
      document.getElementById("answer-text").innerHTML = renderAnswer(loaded.answer, loaded.highlight);
      note.hidden = false;
    } else {
      note.hidden = true;
    }
    scheduleFit();
    var clip = currentClip();
    var finishing = !loaded.series.length || loaded.step >= loaded.series.length - 1;
    var replay = document.getElementById("replay");
    replay.hidden = !clip;
    if (clip) playClip(clip, finishing);
    else if (finishing) armHold();
  }

  function crawlLines() {
    if (loaded.series.length) {
      var lines = loaded.series.map(function (step) { return step.question; }).filter(Boolean);
      if (loaded.text && lines[0] !== loaded.text) lines.unshift(loaded.text);
      if (lines.length) return lines;
    }
    return String(loaded.text || "").split(/\n+/).map(function (line) { return line.trim(); }).filter(Boolean);
  }

  function stopCrawl() {
    if (crawlRaf) cancelAnimationFrame(crawlRaf);
    crawlRaf = 0;
  }

  function applyCrawl() {
    document.getElementById("crawl-track").style.transform = "translateY(" + crawlState.offset + "px)";
  }

  function fitCrawl() {
    var view = document.getElementById("crawl-view");
    var track = document.getElementById("crawl-track");
    var nodes = track.querySelectorAll("p");
    var width = Math.max(40, view.clientWidth - 8);
    var maxH = Math.max(80, view.clientHeight * 0.42);
    var lo = 22;
    var hi = 72;
    var best = lo;
    while (lo <= hi) {
      var mid = Math.floor((lo + hi) / 2);
      track.style.fontSize = mid + "px";
      var tooBig = false;
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i].scrollWidth > width || nodes[i].offsetHeight > maxH) tooBig = true;
      }
      if (!tooBig) { best = mid; lo = mid + 1; }
      else hi = mid - 1;
    }
    track.style.fontSize = best + "px";
    track.style.lineHeight = "1.25";
  }

  function placeLine(index) {
    var view = document.getElementById("crawl-view");
    var nodes = document.querySelectorAll("#crawl-track p");
    if (!nodes.length) return;
    var node = nodes[Math.max(0, Math.min(nodes.length - 1, index))];
    crawlState.offset = view.clientHeight * 0.28 - node.offsetTop;
    applyCrawl();
  }

  function crawlFrame(now) {
    if (crawl.hidden) return;
    if (!crawlState.last) crawlState.last = now;
    var dt = Math.min(0.05, (now - crawlState.last) / 1000);
    crawlState.last = now;
    if (!crawlState.paused) {
      crawlState.offset -= settings().crawlSpeed * dt;
      applyCrawl();
      var track = document.getElementById("crawl-track");
      if (crawlState.offset + track.offsetHeight < 24) {
        stopCrawl();
        showBlack();
        return;
      }
    }
    crawlRaf = requestAnimationFrame(crawlFrame);
  }

  function showCrawl(parkAt) {
    stopCrawl();
    stopClip();
    hide(idle);
    hide(invite);
    hide(briefing);
    hide(question);
    hide(black);
    hide(sheet);
    hide(composer);
    hide(document.getElementById("picker"));
    setChrome(false);
    var track = document.getElementById("crawl-track");
    track.innerHTML = "";
    crawlLines().forEach(function (line) {
      var p = document.createElement("p");
      p.textContent = line;
      track.appendChild(p);
    });
    show(crawl);
    fitCrawl();
    crawlState.paused = false;
    crawlState.last = 0;
    crawlState.offset = document.getElementById("crawl-view").clientHeight;
    applyCrawl();
    if (typeof parkAt === "number") {
      placeLine(parkAt);
      crawlState.paused = true;
    }
    crawlRaf = requestAnimationFrame(crawlFrame);
  }

  function clipSrc(value) {
    var v = String(value || "").trim();
    if (!v || v.indexOf("..") !== -1) return "";
    if (/^(https?:|blob:|data:audio\/)/i.test(v)) return v;
    try { return new URL(v.replace(/^\//, ""), location.href).href; } catch (err) { return ""; }
  }

  function currentClip() {
    if (loaded.series.length) {
      var step = loaded.series[loaded.step];
      return step && step.clip ? step.clip : "";
    }
    return loaded.clip || "";
  }

  function stopClip() {
    var el = document.getElementById("clip-audio");
    el.onended = null;
    el.onerror = null;
    el.pause();
  }

  function unlockAudio() {
    var el = document.getElementById("clip-audio");
    el.muted = false;
    el.volume = 1;
    if (!el.getAttribute("src")) el.src = SILENT_WAV;
    var pending = el.play();
    if (pending && pending.catch) pending.catch(function () {});
  }

  function playClip(url, holdAfter) {
    var src = clipSrc(url);
    if (!src) return;
    var el = document.getElementById("clip-audio");
    el.pause();
    el.muted = false;
    el.volume = 1;
    el.loop = false;
    el.src = src;
    el.onended = function () { if (holdAfter) armHold(); };
    el.onerror = function () { if (holdAfter) armHold(); };
    var pending = el.play();
    if (pending && pending.catch) pending.catch(function () { if (holdAfter) armHold(); });
  }

  function stepText() {
    if (!loaded.series.length) return loaded.text;
    var scene = loaded.series[loaded.step].question;
    if (loaded.step === 0 && loaded.text && loaded.text !== scene) return loaded.text + "\n\n" + scene;
    return scene;
  }

  function armHold() {
    if (new URLSearchParams(location.search).get("shot")) return;
    var cfg = settings();
    var read = CueRead.questionHoldSeconds(loaded.image ? "" : stepText(), cfg.postRead);
    later(showBlack, read * 1000);
  }

  function renderAnswer(text, letters) {
    var marks = {};
    String(letters || "").split("").forEach(function (ch) {
      if (ch.trim()) marks[ch] = true;
    });
    function escapeHtml(ch) {
      return ch.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }
    return String(text).split("\n").map(function (line) {
      var listed = line.trim() && line.trim().indexOf(" ") === -1 && line.trim().charAt(0) !== "=";
      return line.split("").map(function (ch) {
        var safe = escapeHtml(ch);
        return listed && marks[ch] ? "<span class=\"mark\">" + safe + "</span>" : safe;
      }).join("");
    }).join("\n");
  }

  function showBlack() {
    hide(idle);
    hide(invite);
    hide(briefing);
    hide(question);
    hide(crawl);
    stopCrawl();
    stopClip();
    setChrome(false);
    show(black);
  }

  function resetLoaded() {
    loaded = blankLoaded();
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = "";
    if (clipObjectUrl) URL.revokeObjectURL(clipObjectUrl);
    clipObjectUrl = "";
    stopClip();
    stopCrawl();
  }

  function begin() {
    if (!loaded.text && !loaded.image && !(loaded.series && loaded.series.length) && !loaded.clip) return;
    var cfg = settings();
    var known = { riddle: 1, debate: 1, mission: 1, game: 1, interview: 1 };
    var type = loaded.type || "debate";
    if (!known[type]) type = "debate";
    var brief = loaded.briefing || cfg.briefings[type];
    var inviteS = cfg.inviteSeconds;
    var briefS = cfg.briefingSeconds;
    clearTimers();
    showInvite(cfg.invite);
    later(function () { showBriefing(brief); }, inviteS * 1000);
    later(function () {
      if (loaded.display === "crawl" && crawlLines().length) showCrawl();
      else showQuestion();
    }, (inviteS + briefS) * 1000);
  }

  function arm(autoStart) {
    showIdle();
    if (autoStart) begin();
  }

  function applyItem(item, extra) {
    extra = extra || {};
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = "";
    loaded = blankLoaded();
    loaded.text = item.question || "";
    loaded.briefing = item.briefing || null;
    loaded.answer = item.answer || "";
    loaded.type = extra.type || item.type || "debate";
    loaded.highlight = item.highlight || "";
    loaded.set = item.set || "Originals";
    loaded.series = item.series || [];
    loaded.display = item.display || "card";
    loaded.clip = item.clip || "";
    loaded.title = item.title || "";
    loaded.id = item.id || "";
    loaded.custom = !!extra.custom;
  }

  function takeText(raw, autoStart, opts) {
    opts = opts || {};
    var body = String(raw || "");
    var parsed = CueParse.parseCue(
      opts.crawl && body.trim().charAt(0) !== "{" && body.trim().charAt(0) !== "["
        ? "crawl\n" + body.replace(/^crawl\s*\n/i, "")
        : body
    );
    if (!parsed) return;
    if (parsed.kind === "list") {
      showPicker(parsed.items.concat(myCards()));
      return;
    }
    applyItem(parsed, { custom: true, type: opts.type });
    arm(autoStart);
  }

  var builtin = [];

  function showPicker(items) {
    var list = document.getElementById("picker-list");
    list.innerHTML = "";
    var sets = [];
    items.forEach(function (item) {
      var name = item.set || "Originals";
      if (sets.indexOf(name) < 0) sets.push(name);
    });
    sets.sort(function (a, b) {
      var order = { Originals: 0, Studies: 1, Interview: 2, "My cards": 3 };
      var aa = order[a] == null ? 9 : order[a];
      var bb = order[b] == null ? 9 : order[b];
      return aa - bb || (a < b ? -1 : a > b ? 1 : 0);
    });
    var types = ["riddle", "debate", "mission", "game", "interview"];
    sets.forEach(function (setName) {
      var heading = document.createElement("h3");
      heading.textContent = setName;
      list.appendChild(heading);
      types.forEach(function (type) {
        var group = items.filter(function (item) {
          return (item.set || "Originals") === setName && (item.type || "debate") === type;
        });
        if (!group.length) return;
        var label = document.createElement("p");
        label.className = "picker-type";
        label.textContent = type;
        list.appendChild(label);
        group.forEach(function (item) {
          var button = document.createElement("button");
          button.type = "button";
          button.textContent = item.title || item.question || "Clip";
          button.addEventListener("click", function () {
            applyItem(item, { custom: item.set === "My cards" });
            hide(document.getElementById("picker"));
            arm(false);
          });
          if (setName !== "My cards") {
            list.appendChild(button);
            return;
          }
          var row = document.createElement("div");
          row.className = "card-row";
          row.appendChild(button);
          var rename = document.createElement("button");
          rename.type = "button";
          rename.className = "tiny";
          rename.textContent = "Rename";
          rename.addEventListener("click", function () {
            var next = window.prompt("Name for this card", item.title || item.question || "");
            if (next == null) return;
            next = next.trim();
            if (!next) return;
            var cards = myCards().map(function (card) {
              if (card.id === item.id) card.title = next;
              return card;
            });
            writeCards(cards);
            showPicker(builtin.concat(myCards()));
          });
          var remove = document.createElement("button");
          remove.type = "button";
          remove.className = "tiny";
          remove.textContent = "Delete";
          remove.addEventListener("click", function () {
            if (!window.confirm("Delete this card from this phone?")) return;
            writeCards(myCards().filter(function (card) { return card.id !== item.id; }));
            showPicker(builtin.concat(myCards()));
          });
          row.appendChild(rename);
          row.appendChild(remove);
          list.appendChild(row);
        });
      });
    });
    show(document.getElementById("picker"));
  }

  function takeImage(file, autoStart) {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = URL.createObjectURL(file);
    loaded = blankLoaded();
    loaded.image = true;
    arm(autoStart);
  }

  function isClipFile(file) {
    var name = String(file.name || "").toLowerCase();
    var ext = name.split(".").pop();
    return ext === "mp3" || ext === "m4a" || ext === "wav" || ext === "mp4" || /^audio\//.test(file.type || "") || file.type === "video/mp4";
  }

  function takeClip(file, autoStart) {
    if (clipObjectUrl) URL.revokeObjectURL(clipObjectUrl);
    clipObjectUrl = URL.createObjectURL(file);
    loaded = blankLoaded();
    loaded.clip = clipObjectUrl;
    loaded.type = "game";
    loaded.custom = true;
    arm(autoStart);
  }

  function takeFile(file, autoStart) {
    if (!file) return;
    if (isClipFile(file)) {
      takeClip(file, autoStart);
      return;
    }
    if (file.type.indexOf("image/") === 0) {
      takeImage(file, autoStart);
      return;
    }
    file.text().then(function (text) { takeText(text, autoStart); });
  }

  function myCards() {
    try {
      var data = JSON.parse(localStorage.getItem(KEYS.cards) || "[]");
      return Array.isArray(data) ? data : [];
    } catch (err) { return []; }
  }

  function writeCards(list) {
    localStorage.setItem(KEYS.cards, JSON.stringify(list));
  }

  function cardRecord(item) {
    return {
      id: item.id || ("card-" + Date.now().toString(36)),
      title: item.title || (item.question || "Untitled").slice(0, 48),
      question: item.question || "",
      answer: item.answer || "",
      type: item.type || "debate",
      highlight: "",
      set: "My cards",
      display: item.display === "crawl" ? "crawl" : "card",
      clip: /^blob:/.test(item.clip || "") ? "" : (item.clip || ""),
      series: (item.series || []).map(function (step) {
        return {
          id: step.id || "",
          title: step.title || "",
          question: step.question || "",
          answer: step.answer || "",
          clip: /^blob:/.test(step.clip || "") ? "" : (step.clip || ""),
        };
      }),
    };
  }

  function connect() {
    if (source) source.close();
    clearTimeout(reconnectTimer);
    var topic = ensureTopic();
    listen.textContent = "Listening";
    source = new EventSource("https://ntfy.sh/" + encodeURIComponent(topic) + "/sse");
    source.onmessage = function (ev) {
      var data;
      try { data = JSON.parse(ev.data); } catch (err) { return; }
      if (!data || data.event !== "message" || !data.message) return;
      takeText(data.message, true);
    };
    source.onerror = function () {
      listen.textContent = "Reconnecting";
      if (source) source.close();
      reconnectTimer = setTimeout(connect, 3000);
    };
  }

  function openSheet() {
    var cfg = settings();
    topicInput.value = cfg.topic || ensureTopic();
    inviteSetting.value = cfg.invite;
    inviteSeconds.value = String(cfg.inviteSeconds);
    riddleSetting.value = cfg.briefings.riddle;
    debateSetting.value = cfg.briefings.debate;
    missionSetting.value = cfg.briefings.mission;
    gameSetting.value = cfg.briefings.game;
    interviewSetting.value = cfg.briefings.interview;
    crawlSpeedInput.value = String(cfg.crawlSpeed);
    briefingSeconds.value = String(cfg.briefingSeconds);
    postRead.value = String(cfg.postRead);
    curl.textContent = curlText(topicInput.value.trim());
    show(sheet);
  }

  function keepAwake() {
    awake.volume = 0.01;
    var play = awake.play();
    if (play && play.catch) play.catch(function () {});
    if (!navigator.wakeLock) return;
    navigator.wakeLock.request("screen").then(function (lock) {
      wakeLock = lock;
    }).catch(function () {});
  }

  function loadLists() {
    function read(url) {
      return fetch(url).then(function (response) { return response.ok ? response.json() : []; }).catch(function () { return []; });
    }
    return Promise.all([read("cue_questions.json"), read("studies_questions.json"), read("interview_questions.json")]).then(function (pair) {
      return pair.reduce(function (all, data) {
        var parsed = CueParse.parseCue(JSON.stringify(data));
        return all.concat(parsed && parsed.kind === "list" ? parsed.items : []);
      }, []);
    });
  }

  function loadBuiltin(openNow) {
    loadLists().then(function (items) {
      builtin = items;
      if (openNow && (builtin.length || myCards().length)) showPicker(builtin.concat(myCards()));
    });
  }

  function cleanCrawlLines(text) {
    return String(text || "").split(/\n+/).map(function (line) {
      return line.replace(/^\s*\d+[.)]\s*/, "").trim();
    }).filter(Boolean);
  }

  function crawlFromPaste() {
    var lines = cleanCrawlLines(document.getElementById("paste-lines").value);
    if (!lines.length) return null;
    var title = document.getElementById("paste-title").value.trim() || lines[0].slice(0, 48);
    return {
      title: title,
      question: lines[0],
      answer: "",
      type: "interview",
      display: "crawl",
      highlight: "",
      series: lines.map(function (question) {
        return { id: "", title: "", question: question, answer: "", clip: "" };
      }),
      clip: "",
    };
  }

  function openPaste() {
    var box = document.getElementById("paste-lines");
    document.getElementById("paste-save").textContent = "Save to my cards";
    show(document.getElementById("paste-sheet"));
    box.focus();
    if (navigator.clipboard && navigator.clipboard.readText) {
      navigator.clipboard.readText().then(function (text) {
        if (text && text.trim()) box.value = text;
      }).catch(function () {});
    }
  }

  document.getElementById("paste-scroll").addEventListener("click", openPaste);
  document.getElementById("paste-close").addEventListener("click", function () {
    hide(document.getElementById("paste-sheet"));
  });
  document.getElementById("paste-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var item = crawlFromPaste();
    if (!item) return;
    applyItem(item, { custom: true });
    hide(document.getElementById("paste-sheet"));
    unlockAudio();
    begin();
  });
  document.getElementById("paste-save").addEventListener("click", function () {
    var item = crawlFromPaste();
    if (!item) return;
    var cards = myCards();
    cards.push(cardRecord(item));
    writeCards(cards);
    document.getElementById("paste-save").textContent = "Saved";
  });

  drop.addEventListener("click", function () { show(composer); document.getElementById("typed").focus(); });
  document.getElementById("builtin").addEventListener("click", function () {
    if (builtin.length || myCards().length) showPicker(builtin.concat(myCards()));
  });
  document.getElementById("pick").addEventListener("click", function () { fileInput.click(); });
  document.getElementById("composer-close").addEventListener("click", function () { hide(composer); });
  document.getElementById("picker-close").addEventListener("click", function () { hide(document.getElementById("picker")); });
  document.getElementById("type-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var text = document.getElementById("typed").value;
    var crawlOn = document.getElementById("typed-crawl").checked;
    var kind = document.getElementById("typed-type").value;
    document.getElementById("typed").value = "";
    hide(composer);
    takeText(text, false, { crawl: crawlOn, type: kind });
  });
  document.getElementById("typed-crawl").addEventListener("change", function () {
    var kind = document.getElementById("typed-type");
    if (document.getElementById("typed-crawl").checked && kind.value === "debate") kind.value = "interview";
  });
  document.getElementById("save-typed").addEventListener("click", function () {
    var text = document.getElementById("typed").value;
    if (!text.trim()) return;
    var crawlOn = document.getElementById("typed-crawl").checked;
    var kind = document.getElementById("typed-type").value;
    var parsed = CueParse.parseCue(crawlOn ? "crawl\n" + text.replace(/^crawl\s*\n/i, "") : text);
    if (!parsed || parsed.kind !== "question") return;
    parsed.type = kind || parsed.type;
    parsed.title = (parsed.display === "crawl" ? parsed.question : parsed.question).slice(0, 48);
    var cards = myCards();
    cards.push(cardRecord(parsed));
    writeCards(cards);
    document.getElementById("save-typed").textContent = "Saved";
  });

  fileInput.addEventListener("change", function () {
    var file = fileInput.files && fileInput.files[0];
    fileInput.value = "";
    hide(composer);
    takeFile(file, false);
  });

  ["dragenter", "dragover"].forEach(function (name) {
    window.addEventListener(name, function (ev) {
      ev.preventDefault();
      drop.classList.add("hot");
    });
  });
  window.addEventListener("dragleave", function () { drop.classList.remove("hot"); });
  window.addEventListener("drop", function (ev) {
    ev.preventDefault();
    drop.classList.remove("hot");
    var file = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
    hide(composer);
    takeFile(file, false);
  });

  function goFullscreen() {
    try {
      var root = document.documentElement;
      if (document.fullscreenElement || !root.requestFullscreen) return;
      var p = root.requestFullscreen({ navigationUI: "hide" });
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  start.addEventListener("click", function () {
    goFullscreen();
    unlockAudio();
    begin();
  });
  document.addEventListener("pointerdown", goFullscreen, { once: true, capture: true });
  document.getElementById("fullscreen").addEventListener("click", function (ev) {
    ev.stopPropagation();
    if (document.fullscreenElement) {
      try { var q = document.exitFullscreen(); if (q && q.catch) q.catch(function () {}); } catch (e) {}
      return;
    }
    goFullscreen();
  });
  document.addEventListener("fullscreenchange", function () {
    var b = document.getElementById("fullscreen");
    b.textContent = document.fullscreenElement ? "Exit full screen" : "Full screen";
  });
  invite.addEventListener("pointerdown", unlockAudio);
  briefing.addEventListener("pointerdown", unlockAudio);
  document.getElementById("save-card").addEventListener("click", function () {
    if (!loaded.custom) return;
    var cards = myCards();
    cards.push(cardRecord(loaded));
    writeCards(cards);
    loaded.custom = false;
    document.getElementById("save-card").hidden = true;
    preview.textContent = "Saved on this phone";
  });
  document.getElementById("replay").addEventListener("click", function () {
    unlockAudio();
    clearTimers();
    var finishing = !loaded.series.length || loaded.step >= loaded.series.length - 1;
    playClip(currentClip(), finishing);
  });
  document.getElementById("crawl-view").addEventListener("pointerdown", function () {
    crawlState.paused = !crawlState.paused;
  });
  document.getElementById("crawl-next").addEventListener("click", function () {
    var view = document.getElementById("crawl-view");
    var nodes = document.querySelectorAll("#crawl-track p");
    var readY = view.clientHeight * 0.28;
    var current = 0;
    for (var i = 0; i < nodes.length; i++) {
      if (crawlState.offset + nodes[i].offsetTop <= readY + 4) current = i;
    }
    if (current >= nodes.length - 1) {
      stopCrawl();
      showBlack();
      return;
    }
    placeLine(current + 1);
  });
  document.getElementById("next-step").addEventListener("click", function () {
    if (loaded.step >= loaded.series.length - 1) return;
    clearTimers();
    loaded.step += 1;
    showQuestion();
  });
  black.addEventListener("click", function () {
    resetLoaded();
    showIdle();
  });

  gear.addEventListener("click", openSheet);
  document.getElementById("sheet-close").addEventListener("click", function () { hide(sheet); });
  document.getElementById("settings").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var topic = topicInput.value.trim();
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(topic)) {
      topicInput.setCustomValidity("Use letters, numbers, _ or - (up to 64).");
      topicInput.reportValidity();
      return;
    }
    topicInput.setCustomValidity("");
    localStorage.setItem(KEYS.topic, topic);
    localStorage.setItem(KEYS.invite, inviteSetting.value.trim() || DEFAULT_INVITE);
    localStorage.setItem(KEYS.inviteSeconds, String(inviteSeconds.value));
    localStorage.setItem(KEYS.riddle, riddleSetting.value.trim() || DEFAULT_RIDDLE);
    localStorage.setItem(KEYS.debate, debateSetting.value.trim() || DEFAULT_DEBATE);
    localStorage.setItem(KEYS.mission, missionSetting.value.trim() || DEFAULT_MISSION);
    localStorage.setItem(KEYS.game, gameSetting.value.trim() || DEFAULT_GAME);
    localStorage.setItem(KEYS.interview, interviewSetting.value.trim() || DEFAULT_INTERVIEW);
    localStorage.setItem(KEYS.crawlSpeed, String(crawlSpeedInput.value));
    localStorage.setItem(KEYS.briefingSeconds, String(briefingSeconds.value));
    localStorage.setItem(KEYS.postRead, String(postRead.value));
    localStorage.setItem(KEYS.seen, "1");
    localStorage.setItem("cueBriefingVersion", BRIEFING_VERSION);
    hide(sheet);
    connect();
  });
  topicInput.addEventListener("input", function () {
    curl.textContent = curlText(topicInput.value.trim() || "TOPIC");
  });
  copy.addEventListener("click", function () {
    var text = curl.textContent.split("\n\n")[0];
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(function () {});
    }
  });

  function ensureBriefing() {
    if (localStorage.getItem("cueBriefingVersion") === BRIEFING_VERSION) return;
    localStorage.removeItem("cueBriefing");
    localStorage.removeItem(KEYS.riddle);
    localStorage.removeItem(KEYS.debate);
    localStorage.removeItem(KEYS.mission);
    localStorage.removeItem(KEYS.game);
    localStorage.removeItem(KEYS.interview);
    localStorage.removeItem(KEYS.briefingSeconds);
    localStorage.setItem("cueBriefingVersion", BRIEFING_VERSION);
  }

  window.addEventListener("resize", function () { requestAnimationFrame(fitVisible); });
  document.addEventListener("pointerdown", keepAwake, { once: true });
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") keepAwake();
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(function () {});
  }

  var shot = new URLSearchParams(location.search).get("shot");
  if (shot === "invite") {
    showInvite(DEFAULT_INVITE);
  } else if (shot === "briefing") {
    loaded.text = "Say the word mayonnaise... without saying it.";
    var kind = new URLSearchParams(location.search).get("kind") || "riddle";
    var masters = { riddle: DEFAULT_RIDDLE, debate: DEFAULT_DEBATE, mission: DEFAULT_MISSION, game: DEFAULT_GAME, interview: DEFAULT_INTERVIEW };
    showBriefing(masters[kind] || DEFAULT_RIDDLE);
  } else if (shot === "question") {
    loadLists().then(function (items) {
      var want = new URLSearchParams(location.search).get("id") || "V2-11";
      var item = items.filter(function (row) { return row.id === want; })[0];
      applyItem(item);
      if (item.display === "crawl") showCrawl();
      else showQuestion();
    });
  } else if (shot === "crawl") {
    loadLists().then(function (items) {
      var item = items.filter(function (row) { return row.id === "INT-01"; })[0];
      applyItem(item);
      showCrawl(4);
    });
  } else if (shot === "paste") {
    setChrome(false);
    hide(idle);
    document.getElementById("paste-title").value = "Friday script";
    document.getElementById("paste-lines").value = "1. Where are you right now?\n2) What can you see around you?\n3. Why did you walk away?";
    show(document.getElementById("paste-sheet"));
  } else if (shot === "clip") {
    loaded = blankLoaded();
    loaded.text = "Say this line back to me.";
    loaded.clip = SILENT_WAV;
    loaded.type = "game";
    showQuestion();
  } else if (shot === "picker") {
    setChrome(false);
    loadLists().then(function (items) {
      showPicker(items);
      var focus = new URLSearchParams(location.search).get("focus");
      if (focus) {
        var heads = document.querySelectorAll("#picker-list h3");
        for (var i = 0; i < heads.length; i++) {
          if (heads[i].textContent === focus) heads[i].scrollIntoView();
        }
      }
    });
  } else if (shot === "idle") {
    show(idle);
    setChrome(true);
    show(drop);
  } else {
    ensureBriefing();
    ensureTopic();
    showIdle();
    loadBuiltin(true);
    connect();
    if (!localStorage.getItem(KEYS.seen)) {
      localStorage.setItem(KEYS.seen, "1");
      openSheet();
    }
  }
})();

/* Full screen support */
(function () {
  function goFull() {
    try {
      var el = document.documentElement;
      if (document.fullscreenElement) return;
      var p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: "hide" }) : (el.webkitRequestFullscreen && el.webkitRequestFullscreen());
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }
  document.addEventListener("pointerdown", function once() { goFull(); document.removeEventListener("pointerdown", once, true); }, true);
  var b = document.getElementById("fsbtn");
  if (b) {
    b.addEventListener("click", function (e) { e.stopPropagation(); goFull(); });
    document.addEventListener("fullscreenchange", function () { b.style.display = document.fullscreenElement ? "none" : ""; });
  }
})();
