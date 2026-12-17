/**
 * Validates catch-all proxy path segments before they are joined into the
 * backend URL. Next.js decodes each segment, so traversal attempts arrive as
 * literal '.', '..' or embedded separators/percent signs.
 */
const FORBIDDEN_CHARS = /[\\/%\x00-\x1f]/;

export function isValidProxyPath(segments: string[]): boolean {
  return segments.every(
    (segment) =>
      segment.length > 0 &&
      segment !== '.' &&
      segment !== '..' &&
      !FORBIDDEN_CHARS.test(segment),
  );
}
