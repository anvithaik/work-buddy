const BEGIN = '-----BEGIN PRIVATE KEY-----';
const END = '-----END PRIVATE KEY-----';

// Hosting dashboards (Render, Vercel…) mangle pasted keys in different ways:
// surrounding quotes, "\n" written as text, real line breaks, spaces, a stray
// trailing comma from the JSON file. We keep only the base64 body between the
// BEGIN/END markers and rebuild a clean PEM key from it.
export function normalizePrivateKey(raw: string): string {
  const text = raw.replace(/\\n/g, '\n');
  const start = text.indexOf(BEGIN);
  const end = text.indexOf(END);
  if (start === -1 || end === -1 || end < start) return text;

  const body = text.slice(start + BEGIN.length, end).replace(/\s+/g, '');
  const lines = body.match(/.{1,64}/g) ?? [];
  return `${BEGIN}\n${lines.join('\n')}\n${END}\n`;
}
