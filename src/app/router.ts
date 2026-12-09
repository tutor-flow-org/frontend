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

export function useSearch() {
  return useLocation().search;
}

/** replace не оставляет в истории ссылку-приглашение с секретом. */
export function navigate(path: string, options: { scroll?: boolean; replace?: boolean } = {}) {
  const { scroll = true, replace = false } = options;
  if (path === window.location.pathname + window.location.search + window.location.hash) return;
  if (!router) throw new Error("Router is not initialized");
  void router.navigate(path, { replace }).then(() => {
    if (scroll) window.scrollTo(0, 0);
  });
}
