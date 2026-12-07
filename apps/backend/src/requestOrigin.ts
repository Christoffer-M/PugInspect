import type { IncomingHttpHeaders } from "node:http";

/**
 * Where a request comes from, as coarsely as is useful for telling a scraper
 * apart from real visitors: the country Cloudflare resolved at the edge and the
 * browser's preferred language. Never the address itself — telemetry.ts strips
 * client.address from spans for the same reason.
 *
 * country is Cloudflare's CF-IPCountry: ISO 3166-1 alpha-2, plus its own "XX"
 * (unknown) and "T1" (Tor). language is only the primary subtag of the first
 * Accept-Language entry ("zh-CN,zh;q=0.9" → "zh"), the same granularity Umami
 * reports.
 */
export function requestOrigin(headers: IncomingHttpHeaders): { country?: string; language?: string } {
  const cc = headers["cf-ipcountry"];
  const country = typeof cc === "string" && /^[A-Z][A-Z0-9]$/.test(cc) ? cc : undefined;

  const al = headers["accept-language"];
  const language = typeof al === "string" ? /^\s*([a-z]{2,3})(?=[-;,\s]|$)/i.exec(al)?.[1]?.toLowerCase() : undefined;

  return { country, language };
}
