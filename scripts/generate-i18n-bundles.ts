import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { LANGUAGES } from '../lib/i18n/languages';
import { COPY_NAMESPACES, resolveNamespaceCopy } from '../lib/i18n/namespace-registry';
import { MISSION_ADDONS_TRANSLATIONS, PROMO_45_TRANSLATIONS, translations } from '../lib/i18n/translations';

const outDir = path.join(process.cwd(), 'public', 'data', 'i18n');
mkdirSync(outDir, { recursive: true });

for (const { code } of LANGUAGES) {
  const bundle = {
    t: translations[code] || translations.en,
    promo45: PROMO_45_TRANSLATIONS[code] || PROMO_45_TRANSLATIONS.en,
    missionAddons: MISSION_ADDONS_TRANSLATIONS[code] || MISSION_ADDONS_TRANSLATIONS.en,
  };
  writeFileSync(path.join(outDir, `${code}.json`), JSON.stringify(bundle), 'utf8');
}

let namespaceFileCount = 0;
for (const namespace of COPY_NAMESPACES) {
  const nsDir = path.join(outDir, 'ns', namespace);
  mkdirSync(nsDir, { recursive: true });
  for (const { code } of LANGUAGES) {
    const payload = resolveNamespaceCopy(namespace, code);
    writeFileSync(path.join(nsDir, `${code}.json`), JSON.stringify(payload), 'utf8');
    namespaceFileCount += 1;
  }
}

console.log(
  `Generated ${LANGUAGES.length} per-language JSON bundles in public/data/i18n/ and ${namespaceFileCount} namespace JSON bundles in public/data/i18n/ns/.`
);
