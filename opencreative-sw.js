"use strict";
const CACHE_PREFIX = "opencreative-productivity-";
const CACHE_NAME = CACHE_PREFIX + "v11";
const APP_SHELL = [
  "./productivity.html",
  "./creative-workbench.html",
  "./studio-pro.html",
  "./scene-studio.html",
  "./video-studio.html",
  "./storyboard-studio.html",
  "./creative-lab.html",
  "./creative-api-integration.html",
  "./opencreative-command-center.html",
  "./character-3d-studio.html",
  "./productivity-sheet-engine.js",
  "./productivity-interoperability.js",
  "./productivity-backup.js",
  "./opencreative.webmanifest",
  "./opencreative-icon.svg"
];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then(response => {
      if (response.ok) { const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put(request, copy)); }
      return response;
    }).catch(async () => (await caches.match(request)) || (await caches.match("./productivity.html"))));
    return;
  }
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response.ok) { const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put(request, copy)); }
    return response;
  })));
});
