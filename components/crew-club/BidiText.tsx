import React from 'react';

/**
 * Isolates mixed-direction aviation designations, shekel figures, multipliers,
 * durations, percentages, and time ranges in `<bdi dir="ltr">` so RTL locales
 * (`he`, `ar`) never invert punctuation or digits (AGENTS.md §5).
 */
const LTR_TOKEN_PATTERN =
  /(Boeing\s+737\s+MAX|737\s+MAX|Cold\s*&\s*Dark|X-Wind\/IFR|60m→90m|\d{1,2}:\d{2}[–-]\d{1,2}:\d{2}|₪[\d,]+\s*→\s*₪[\d,]+|₪[\d,]+(?:[–-]₪?[\d,]+)?(?:\s*\/\s*\w+)?|\d+(?:\.\d+)?×|\d+(?:[–-]\d+)?(?:m\+?|h|%)|1:1|\bPRO\b|\b\d[\d,]*(?:\.\d+)?\b)/g;

export function BidiText({ text }: { text: string }) {
  const parts = text.split(LTR_TOKEN_PATTERN);
  return (
    <>
      {parts.map((part, index) => {
        if (!part) return null;
        return index % 2 === 1 ? (
          <bdi key={index} dir="ltr">
            {part}
          </bdi>
        ) : (
          <React.Fragment key={index}>{part}</React.Fragment>
        );
      })}
    </>
  );
}
