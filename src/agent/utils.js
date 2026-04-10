export function uid(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function normalize(text) {
  return (text ?? "").toLowerCase();
}

export function titleCase(value) {
  return String(value ?? "")
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function splitClauses(text) {
  return String(text ?? "")
    .split(/[.\n,;:]/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function unique(items) {
  return [...new Set(items.filter(Boolean))];
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function average(numbers) {
  if (!numbers.length) return 0;
  return numbers.reduce((sum, value) => sum + value, 0) / numbers.length;
}

export function keywordMatches(text, keywords) {
  const body = normalize(text);
  return keywords.filter((keyword) => body.includes(normalize(keyword)));
}

export function extractYears(text) {
  const matches = [...String(text ?? "").matchAll(/(\d+)\+?\s+years?/gi)];
  if (!matches.length) return 0;
  return Math.max(...matches.map((match) => Number(match[1])));
}
