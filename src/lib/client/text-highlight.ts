export interface HighlightSegment {
  text: string;
  match: boolean;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function splitHighlightSegments(
  text: string,
  query: string,
): HighlightSegment[] {
  const trimmed = query.trim();
  if (!trimmed || !text) {
    return [{ text, match: false }];
  }

  const regex = new RegExp(`(${escapeRegExp(trimmed)})`, "gi");
  const parts = text.split(regex);
  const lowerQuery = trimmed.toLowerCase();
  const segments: HighlightSegment[] = [];

  for (const part of parts) {
    if (!part) continue;
    segments.push({
      text: part,
      match: part.toLowerCase() === lowerQuery,
    });
  }

  return segments.length > 0 ? segments : [{ text, match: false }];
}
