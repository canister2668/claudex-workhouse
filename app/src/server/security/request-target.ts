// The router (find-my-way) matches on the percent-decoded path and also accepts
// absolute-form request lines (`GET http://host/api/... HTTP/1.1`), but the
// authentication, mutation-guard, rate-limit and response hooks decide whether
// a request is an API call from the raw `request.url` prefix. A target such as
// `/%61pi/tasks` or `http://x/api/tasks` therefore reached `/api/...` handlers
// while every one of those hooks saw "not an API request" and stepped aside.
//
// Rather than teach each hook to decode, reject such targets before any other
// hook runs, so the raw prefix test stays an exact description of the route.

const API_PREFIX = "/api/";

function decodedPath(path: string) {
  try { return decodeURIComponent(path); } catch { return null; }
}

function apiLike(path: string) {
  return path === "/api" || path.startsWith(API_PREFIX);
}

/**
 * Returns a short reason when the request target must be refused, or null when
 * it is in canonical origin-form. Only targets whose API-ness changes once the
 * router decodes them are refused; ordinary encoded characters inside an
 * `/api/...` path or a static asset path are left alone.
 */
export function nonCanonicalRequestTarget(url: string | undefined | null): string | null {
  const target = String(url ?? "");
  if (!target.startsWith("/")) return "absolute-form";
  const path = target.split(/[?#]/, 1)[0] ?? target;
  if (path.startsWith(API_PREFIX)) return null;
  const decoded = decodedPath(path);
  if (decoded === null) return path.toLowerCase().includes("api") ? "undecodable" : null;
  return apiLike(decoded) ? "encoded-api-prefix" : null;
}
