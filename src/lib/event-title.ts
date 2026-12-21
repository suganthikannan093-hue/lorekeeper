/**
 * Keep a draft event's title in sync when its year changes.
 *
 * Prose-compiled drafts are titled like
 *   `Draft: Battle Scene at Ashfield Basin (AS 405)`
 * so moving the event to Year 401 must also rewrite the year tag in the title,
 * otherwise the dropdown, conflicting record, and fix labels keep showing the old year.
 *
 * Only the *old* year is replaced, and only when it appears as a year tag:
 * inside parentheses — `(AS 405)`, `(Year 405)`, `(405)` — or directly after an
 * era label / "Year" token — `AS 405`, `Year 405`. Unrelated numbers are untouched.
 */
export function syncTitleYear(
  title: string | null | undefined,
  oldYear: number | null | undefined,
  newYear: number | null | undefined,
  eraLabel?: string | null
): string {
  const original = title ?? "";
  if (
    !original ||
    typeof oldYear !== "number" ||
    typeof newYear !== "number" ||
    !Number.isFinite(oldYear) ||
    !Number.isFinite(newYear) ||
    oldYear === newYear
  ) {
    return original;
  }

  const oldStr = String(oldYear);
  const newStr = String(newYear);
  const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // 1) Year tag inside parentheses, e.g. "(AS 405)", "(Year 405)", "(405)".
  let next = original.replace(/\(([^()]*)\)/g, (whole, inner: string) => {
    const rewritten = inner.replace(
      new RegExp(`(?<!\\d)${escapeRegExp(oldStr)}(?!\\d)`, "g"),
      newStr
    );
    return rewritten === inner ? whole : `(${rewritten})`;
  });

  // 2) Year tag after an era label or "Year" outside parentheses, e.g. "... AS 405".
  const prefixes = Array.from(
    new Set(["Year", "AS", eraLabel?.trim()].filter((p): p is string => Boolean(p)))
  ).map(escapeRegExp);
  if (prefixes.length > 0) {
    next = next.replace(
      new RegExp(
        `\\b(${prefixes.join("|")})(\\s+)${escapeRegExp(oldStr)}(?!\\d)`,
        "gi"
      ),
      (_whole, prefix: string, gap: string) => `${prefix}${gap}${newStr}`
    );
  }

  return next;
}
