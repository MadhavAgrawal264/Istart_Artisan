/**
 * ARTISAN MARKETPLACE: CLIENT-SIDE HISTORY ROUTER
 * File: src/router.ts
 *
 * Maps clean URLs (/, /explore, /product/:id, /about, /contact, /login, /register,
 * /artisan/dashboard, /buyer/dashboard) while respecting Vite's BASE_URL for
 * subpath hosting (e.g. GitHub Pages /Istart_Artisan/).
 */

export type RouteName =
  | "home"
  | "explore"
  | "artisans-directory"
  | "artisan-store"
  | "product"
  | "public-artisan"
  | "about"
  | "contact"
  | "login"
  | "register"
  | "verify"
  | "artisan-dashboard"
  | "buyer-dashboard"
  | "admin-login"
  | "admin"
  | "not-found";

export interface ParsedRoute {
  name: RouteName;
  path: string;
  params: Record<string, string>;
  query: URLSearchParams;
}

export function getBasePath(): string {
  try {
    const raw = import.meta.env.BASE_URL || "/";
    if (raw === "./" || raw === "") return "/";
    return raw.endsWith("/") ? raw : `${raw}/`;
  } catch {
    return "/";
  }
}

export function stripBasePath(pathname: string): string {
  const base = getBasePath();
  if (base !== "/" && pathname.startsWith(base.slice(0, -1))) {
    const stripped = pathname.slice(base.length - 1);
    return stripped || "/";
  }
  return pathname || "/";
}

export function buildFullPath(appPath: string): string {
  const base = getBasePath();
  const clean = appPath.startsWith("/") ? appPath : `/${appPath}`;
  if (base === "/") return clean;
  return `${base.slice(0, -1)}${clean}`;
}

/**
 * Resolves a local static asset path (e.g. "./assets/logo.svg" or "assets/hero.webp")
 * against Vite's BASE_URL so nested SPA routes (/artisan/dashboard, /product/1)
 * never fetch assets relative to a subpath directory.
 */
export function assetUrl(path: string): string {
  if (!path) return path;
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const cleaned = path.replace(/^\.\//, "").replace(/^\/+/, "");
  return buildFullPath(`/${cleaned}`);
}

/**
 * Resolves a backend API path (/api/...) against optional VITE_API_BASE_URL
 * so standalone static deployments can connect to a hosted Express API server.
 */
export function resolveApiUrl(apiPath: string): string {
  const clean = apiPath.startsWith("/") ? apiPath : `/${apiPath}`;
  try {
    const rawBase = String(import.meta.env.VITE_API_BASE_URL || "").trim();
    if (rawBase) {
      return `${rawBase.replace(/\/+$/, "")}${clean}`;
    }
  } catch {
    // Ignore env read errors
  }
  return clean;
}

/**
 * Returns true only when an Express API backend is configured or running at root origin
 * (prevents spurious 404/500 console noise on static GitHub Pages / Vite subpath previews).
 */
export function hasExpressApiBackend(): boolean {
  try {
    const rawBase = String((import.meta as any)?.env?.VITE_API_BASE_URL || "").trim();
    if (rawBase) return true;
    if (getBasePath() !== "/") return false;
    if (typeof window !== "undefined") {
      const port = window.location.port;
      if (port === "4173" || port === "4179") return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function isJsonResponse(res: Response): boolean {
  const ct = res.headers.get("content-type") || "";
  return ct.toLowerCase().includes("application/json");
}

export function parseCurrentLocation(): ParsedRoute {
  // Recover GitHub Pages 404 redirect if present
  try {
    const redirected = sessionStorage.getItem("artisan_spa_redirect");
    if (redirected) {
      sessionStorage.removeItem("artisan_spa_redirect");
      window.history.replaceState(null, "", redirected);
    }
  } catch {
    // Ignore storage issues
  }

  const rawPath = stripBasePath(window.location.pathname);
  const path = rawPath.length > 1 && rawPath.endsWith("/") ? rawPath.slice(0, -1) : rawPath;
  const query = new URLSearchParams(window.location.search);

  if (path === "/" || path === "/index.html") {
    return { name: "home", path: "/", params: {}, query };
  }
  if (path === "/explore") {
    return { name: "explore", path, params: {}, query };
  }
  if (path === "/artisans") {
    return { name: "artisans-directory", path, params: {}, query };
  }
  if (path.startsWith("/product/") && path.length > "/product/".length) {
    const id = decodeURIComponent(path.slice("/product/".length));
    return { name: "product", path, params: { id }, query };
  }
  if (path.startsWith("/store/") && path.length > "/store/".length) {
    const id = decodeURIComponent(path.slice("/store/".length));
    return { name: "artisan-store", path, params: { id }, query };
  }
  if (path.startsWith("/artisan/") && path !== "/artisan/dashboard" && path.length > "/artisan/".length) {
    const id = decodeURIComponent(path.slice("/artisan/".length));
    return { name: "artisan-store", path, params: { id }, query };
  }
  if (path === "/about") {
    return { name: "about", path, params: {}, query };
  }
  if (path === "/contact") {
    return { name: "contact", path, params: {}, query };
  }
  if (path === "/login") {
    return { name: "login", path, params: {}, query };
  }
  if (path === "/register") {
    return { name: "register", path, params: {}, query };
  }
  if (path.startsWith("/verify/") && path.length > "/verify/".length) {
    const id = decodeURIComponent(path.slice("/verify/".length));
    return { name: "verify", path, params: { id }, query };
  }
  if (path === "/artisan/dashboard") {
    return { name: "artisan-dashboard", path, params: {}, query };
  }
  if (path === "/buyer/dashboard" || path === "/buyer" || path.startsWith("/buyer/")) {
    return { name: "buyer-dashboard", path, params: {}, query };
  }
  if (path === "/admin/login") {
    return { name: "admin-login", path, params: {}, query };
  }
  if (path === "/admin" || path.startsWith("/admin/")) {
    return { name: "admin", path, params: {}, query };
  }

  return { name: "not-found", path, params: {}, query };
}

export function navigateTo(appPath: string, replace = false): ParsedRoute {
  const targetUrl = buildFullPath(appPath);
  if (replace) {
    window.history.replaceState(null, "", targetUrl);
  } else {
    window.history.pushState(null, "", targetUrl);
  }
  return parseCurrentLocation();
}
