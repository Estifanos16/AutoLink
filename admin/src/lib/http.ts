/** Status codes that must not carry a response body (RFC 9110). */
export function isBodylessStatus(status: number): boolean {
  return status === 204 || status === 205 || status === 304;
}
