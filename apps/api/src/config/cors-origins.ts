// Turns the CORS_ORIGIN setting into a clean list of website addresses.
// A browser sends its Origin as "https://site.app" exactly: no quotes, no
// trailing "/", no path. Values typed into a hosting dashboard often have
// those extras, so we remove them here instead of silently blocking the site.
// Several addresses can be given, separated by commas, spaces or new lines.
export function parseCorsOrigins(value: string): string[] {
  return value
    .split(/[\s,]+/)
    .map((o) => o.replace(/^["']+|["']+$/g, '').replace(/\/+$/, ''))
    .filter((o) => o.length > 0);
}
