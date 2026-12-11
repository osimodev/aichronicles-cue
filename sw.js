/* Offline shell for the cue screen. ntfy.sh is left on the network. */
var CACHE = "cue-v17";
var ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./readtime.js",
  "./parse.js",
  "./cue_questions.json",
  "./studies_questions.json",
  "./interview_questions.json",
  "./manifest.webmanifest",
  "./awake.mp4",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/mic.png",
  "./fonts/Limelight-Regular.ttf",
  "./fonts/CinzelDecorative-Regular.ttf",
  "./fonts/IMFellEnglish-Regular.ttf",
  "./fonts/PoiretOne-Regular.ttf",
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (key) { return key !== CACHE; }).map(function (key) {
          return caches.delete(key);
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener("fetch", function (event) {
  var url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (/\.(mp3|m4a|wav|mp4)$/i.test(url.pathname)) {
    event.respondWith(fetch(event.request));
    return;
  }
  event.respondWith(
    caches.match(event.request).then(function (hit) {
      if (hit) return hit;
      return fetch(event.request).then(function (response) {
        if (response && response.ok && event.request.method === "GET") {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
        }
        return response;
      }).catch(function () {
        return caches.match("./index.html");
      });
    })
  );
});
