import React from 'react';

/**
 * Isolates mixed-direction aviation designations, FAA citations, brand marks, currency figures,
 * multipliers, durations, percentages, and time ranges in `<bdi dir="ltr">` so RTL locales
 * (`he`, `ar`) never invert punctuation or digits (AGENTS.md §2).
 */
const LTR_TOKEN_PATTERN =
  /(Simulation\s+Systems\s+\(Israel\)\s+Sim\s+Dream\s+LTD|The\s+Boeing\s+Company|Boeing®|بوينغ®|Boeing\s+737\s+MAX(?:-8)?|737\s+MAX(?:-8)?|14\s+CFR(?:\s+Parts?)?\s+\d+(?:\.\d+)?|FAA-[A-Z0-9]+(?:-[A-Z0-9]+)*|Cold\s*&\s*Dark|X-Wind\/IFR|Raw\s+Data|World\s+Trios?|EL\s+AL|Arkia|Ryanair|Sim\s*Dream\s+Crew\s+Club|Sim\s*Dream|Crew\s+Club|Flight\s+Points|Flight\s+Tracks?|Flight\s+Deck|Wingman|Instagram|Facebook|YouTube|TikTok|WhatsApp|Google|GOOGLE|BRAVO15|\d{4}-\d{2}-\d{2}|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|(?:\+?972|05\d)(?:-\d{2,4}){2,3}|60m→90m|\d+(?:\.\d+)?\s*★|\d+\s*×\s*\d+|\d{1,2}:\d{2}(?:\s*[–-]\s*\d{1,2}:\d{2})?|\b24\/7\b|\b3DoF\b|\b(?:IST|IDT)\b|₪[\d,]+\s*→\s*₪[\d,]+|₪[\d,]+(?:[–-]₪?[\d,]+)?(?:\s*\/\s*\w+)?|\$\d+(?:,\d+)*(?:[–-]\$?\d+(?:,\d+)*)?|[+]?\d+(?:%?[–-]\d+)?%|\d+(?:\.\d+)?×|[+]?\d[\d,]*(?:\.\d+)?(?:m\+?|h)|\d[\d,]*(?:\.\d+)?[–-]\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)?\+|\b\d+:\d+\b|\bV1\b|\bILS\b|\bPRO\b|\bpts\b|\+\d[\d,]*(?:\.\d+)?\b|\b\d[\d,]*(?:\.\d+)?\b)/g;

export function BidiText({ text }: { text: string }) {
  const parts = text.split(LTR_TOKEN_PATTERN);
  return (
    <span>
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
    </span>
  );
}
