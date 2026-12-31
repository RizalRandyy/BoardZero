/** Treats "/review" and "/review/" as the same route. */
export function normalizePath(pathname: string): string {
  return pathname.replace(/\/+$/, '') || '/'
}
