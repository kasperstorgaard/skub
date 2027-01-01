const NAME_MAX_LENGTH = 30;

/** Control characters, line breaks and bidi controls: they fake lines and reorder text. */
const UNSAFE = /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/gu;

/** A typed player name as stored: unsafe characters removed, trimmed, cut to 30. */
export function parsePlayerName(typed: string): string {
  return typed.replace(UNSAFE, "").trim().slice(0, NAME_MAX_LENGTH);
}
