/**
 * Resolve a public asset under Fairway's Vite base.
 *
 * Fairway is served from /fairway/ inside Threadwise, so root-relative public
 * URLs must not leak into Threadwise's own asset namespace.
 */
export function assetUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`
}
