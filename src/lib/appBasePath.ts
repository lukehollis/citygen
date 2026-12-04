// Optional deployment base path (e.g. "/city/cXNFjbGOE44r/rome" when hosted on mused.com).
// Empty string in local development so /rome and /api/rome/* work at root.

export const APP_BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");

/** Prefix a root-relative path with APP_BASE_PATH without double-prefixing or touching full URLs. */
export function withBasePath(path: string): string {
  if (!path || /^(?:https?:)?\/\//.test(path) || path.startsWith("data:") || path.startsWith("blob:")) {
    return path;
  }
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (!APP_BASE_PATH || normalized === APP_BASE_PATH || normalized.startsWith(`${APP_BASE_PATH}/`)) {
    return normalized;
  }
  return `${APP_BASE_PATH}${normalized}`;
}
