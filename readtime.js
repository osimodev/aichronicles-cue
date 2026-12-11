/* How long the question card stays up.
   0.45s per word (about 133 words a minute), never under 6 seconds.
   The card then holds for an extra post-read gap, 5 seconds unless changed. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.CueRead = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var SECONDS_PER_WORD = 0.45;
  var MIN_SECONDS = 6;

  function wordCount(text) {
    var words = String(text || "").trim().split(/\s+/).filter(Boolean);
    return words.length;
  }

  function estimateReadSeconds(text) {
    var tenths = Math.max(MIN_SECONDS * 10, Math.round(wordCount(text) * SECONDS_PER_WORD * 10));
    return tenths / 10;
  }

  function questionHoldSeconds(text, postReadSeconds) {
    var post = Number(postReadSeconds);
    if (!Number.isFinite(post) || post < 0) post = 5;
    return (Math.round(estimateReadSeconds(text) * 10) + Math.round(post * 10)) / 10;
  }

  return {
    SECONDS_PER_WORD: SECONDS_PER_WORD,
    MIN_SECONDS: MIN_SECONDS,
    wordCount: wordCount,
    estimateReadSeconds: estimateReadSeconds,
    questionHoldSeconds: questionHoldSeconds,
  };
});
