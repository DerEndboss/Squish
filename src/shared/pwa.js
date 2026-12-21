// Progressive web app glue: service worker registration (production only), the install prompt, the "update ready"
// state and the Web Share Target hand-off. Everything stays on the device; the worker never talks to a server of ours.
import { useSyncExternalStore } from "react";
import { sendTo } from "./handoff.js";
import { initLaunch } from "./launch.js";

const listeners = new Set();
let state = { canInstall: false, installed: isStandalone(), updateReady: false };
let deferredPrompt = null;
let waitingWorker = null;
let reloadOnChange = false;
let started = false;

function set(patch) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
}

export function isStandalone() {
  if (typeof window === "undefined") return false;
  const media = typeof matchMedia === "function" && matchMedia("(display-mode: standalone)").matches;
  return media || navigator.standalone === true;
}

/** iPhone and iPad (iPadOS reports itself as a Mac with a touch screen): no install event there, only the Share sheet. */
export function isIos(nav = typeof navigator === "undefined" ? {} : navigator) {
  const ua = nav.userAgent || "";
  return /iPad|iPhone|iPod/.test(ua) || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1);
}

export function usePwa() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state,
  );
}

/** Shows the browser's install dialog. Returns true when the person accepted. */
export async function promptInstall() {
  if (!deferredPrompt) return false;
  const prompt = deferredPrompt;
  deferredPrompt = null;
  set({ canInstall: false });
  await prompt.prompt();
  const { outcome } = await prompt.userChoice;
  return outcome === "accepted";
}

/** Activates the waiting version and reloads once it has taken over. */
export function applyUpdate() {
  if (!waitingWorker) return;
  reloadOnChange = true;
  waitingWorker.postMessage("SKIP_WAITING");
}

function markWaiting(worker) {
  waitingWorker = worker;
  set({ updateReady: true });
}

function watchInstalling(registration) {
  const worker = registration.installing;
  if (!worker) return;
  worker.addEventListener("statechange", () => {
    // a first install has no active worker yet; anything installed next to an active one is an update
    if (worker.state === "installed" && registration.active) markWaiting(worker);
  });
}

async function registerWorker() {
  const registration = await navigator.serviceWorker.register("./sw.js", { scope: "./", updateViaCache: "none" });
  if (registration.waiting) markWaiting(registration.waiting);
  registration.addEventListener("updatefound", () => watchInstalling(registration));
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloadOnChange) location.reload();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") registration.update().catch(() => {});
  });
}

/** Files that the share target parked in the cache, as File objects; clears the cache. */
export async function takeSharedFiles(store = typeof caches === "undefined" ? null : caches) {
  if (!store) return [];
  const cache = await store.open("squish-share");
  const requests = await cache.keys();
  const files = [];
  for (const request of requests) {
    const response = await cache.match(request);
    const name = decodeURIComponent(response.headers.get("x-file-name") || "shared-image");
    files.push(new File([await response.blob()], name, { type: response.headers.get("content-type") || "" }));
    await cache.delete(request);
  }
  return files;
}

async function openSharedImages() {
  const files = await takeSharedFiles().catch(() => []);
  history.replaceState(null, "", `${location.pathname}#/convert`);
  if (files.length) sendTo("convert", files);
}

/** Wire everything up once. Safe to call twice; the service worker is only registered in production builds. */
export function initPwa() {
  if (started || typeof window === "undefined") return;
  started = true;
  addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    set({ canInstall: true });
  });
  addEventListener("appinstalled", () => {
    deferredPrompt = null;
    set({ canInstall: false, installed: true });
  });
  initLaunch();
  if (new URLSearchParams(location.search).has("shared")) openSharedImages();
  if (import.meta.env.PROD && "serviceWorker" in navigator) {
    const start = () => registerWorker().catch(() => {});
    if (document.readyState === "complete") start();
    else addEventListener("load", start, { once: true });
  }
}

initPwa();
