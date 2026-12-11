/* Turn a dropped file or an ntfy body into one question or a pick-list. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.CueParse = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function stepFromQuestion(question) {
    return { id: "", title: "", question: question, answer: "", clip: "" };
  }

  function stepsFrom(raw) {
    var list = raw.questions || raw.series;
    if (!Array.isArray(list)) return [];
    return list.map(function (step) {
      if (typeof step === "string" && step.trim()) return stepFromQuestion(step.trim());
      if (!step || typeof step.question !== "string" || !step.question.trim()) {
        if (step && typeof step.clip === "string" && step.clip.trim()) {
          return { id: "", title: "", question: "", answer: "", clip: step.clip.trim() };
        }
        return null;
      }
      return {
        id: step.id == null ? "" : String(step.id),
        title: typeof step.title === "string" ? step.title.trim() : "",
        question: step.question.trim(),
        answer: typeof step.answer === "string" ? step.answer.trim() : "",
        clip: typeof step.clip === "string" ? step.clip.trim() : "",
      };
    }).filter(Boolean);
  }

  function cueType(raw) {
    var value = String((raw && (raw.briefing_type || raw.type)) || "").trim().toLowerCase();
    if (value === "riddle" || value === "debate" || value === "mission" || value === "game" || value === "interview") return value;
    return "debate";
  }

  function displayOf(raw) {
    return String((raw && raw.display) || "").trim().toLowerCase() === "crawl" ? "crawl" : "card";
  }

  function itemFrom(raw) {
    if (!raw || typeof raw !== "object") return null;
    var series = stepsFrom(raw);
    var question = typeof raw.question === "string" ? raw.question.trim() : "";
    var clip = typeof raw.clip === "string" ? raw.clip.trim() : "";
    var display = displayOf(raw);
    if (display === "crawl" && !series.length && question.indexOf("\n") !== -1) {
      series = linesOf(question).map(stepFromQuestion);
    }
    if (!question && !series.length && !clip) return null;
    return {
      id: raw.id == null ? "" : String(raw.id),
      title: typeof raw.title === "string" ? raw.title.trim() : "",
      question: question,
      answer: typeof raw.answer === "string" ? raw.answer.trim() : "",
      type: cueType(raw),
      highlight: typeof raw.highlight === "string" ? raw.highlight : "",
      set: typeof raw.set === "string" && raw.set.trim() ? raw.set.trim() : "Originals",
      series: series,
      display: display,
      clip: clip,
    };
  }

  function linesOf(body) {
    return String(body || "").split(/\n+/).map(function (line) {
      return line.replace(/^\s*\d+[.)]\s*/, "").trim();
    }).filter(Boolean);
  }

  function crawlItem(lines) {
    return {
      kind: "question",
      question: lines[0] || "",
      answer: "",
      briefing: null,
      type: "interview",
      highlight: "",
      set: "Originals",
      series: lines.map(stepFromQuestion),
      display: "crawl",
      clip: "",
    };
  }

  function oneItem(data) {
    var one = itemFrom(data);
    if (!one) return null;
    return {
      kind: "question",
      question: one.question,
      answer: one.answer,
      briefing: typeof data.briefing === "string" ? data.briefing : null,
      type: one.type,
      highlight: one.highlight,
      set: one.set,
      series: one.series,
      display: one.display,
      clip: one.clip,
    };
  }

  function parseCue(raw) {
    var body = String(raw || "").trim();
    if (!body) return null;
    if (/^crawl\s*(?:\n|$)/i.test(body)) {
      var lines = linesOf(body.replace(/^crawl\s*/i, ""));
      if (lines.length) return crawlItem(lines);
    }
    if (body.charAt(0) === "{" || body.charAt(0) === "[") {
      try {
        var data = JSON.parse(body);
        if (Array.isArray(data)) {
          var items = data.map(itemFrom).filter(Boolean);
          if (items.length) return { kind: "list", items: items };
        } else if (data && (typeof data.question === "string" || typeof data.clip === "string" || Array.isArray(data.questions) || Array.isArray(data.series))) {
          var one = oneItem(data);
          if (one) return one;
        }
      } catch (err) { /* a note that merely starts with a brace */ }
    }
    return { kind: "question", question: body, answer: "", briefing: null, type: "debate", highlight: "", set: "Originals", series: [], display: "card", clip: "" };
  }

  return { parseCue: parseCue };
});
