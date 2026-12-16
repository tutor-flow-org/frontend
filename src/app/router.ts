import { useSyncExternalStore } from "react";
import { useLocation } from "react-router-dom";
import type { createBrowserRouter } from "react-router-dom";

let router: ReturnType<typeof createBrowserRouter> | undefined;

export function bindRouter(value: ReturnType<typeof createBrowserRouter>) {
  router = value;
  value.subscribe(() => window.dispatchEvent(new Event("app:navigate")));
}

export function usePathname() {
  return useLocation().pathname;
}

function subscribeHash(listener: () => void) {
  window.addEventListener("hashchange", listener);
  window.addEventListener("app:navigate", listener);
  return () => {
    window.removeEventListener("hashchange", listener);
    window.removeEventListener("app:navigate", listener);
  };
}

function readHash() {
  return window.location.hash;
}

export function useHash() {
  return useSyncExternalStore(subscribeHash, readHash);
}

export function useSearch() {
  return useLocation().search;
}

/** replace не оставляет в истории ссылку-приглашение с секретом. */
export function navigate(path: string, options: { scroll?: boolean; replace?: boolean } = {}) {
  const { scroll = true, replace = false } = options;
  if (!router) throw new Error("Router is not initialized");
  const { pathname, search, hash } = router.state.location;
  if (path === pathname + search + hash) return;
  void router.navigate(path, { replace }).then(() => {
    if (scroll) window.scrollTo(0, 0);
  });
}
