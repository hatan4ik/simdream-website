import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import blogSlugMap from '../lib/data/blog-slug-map.json';
import { LANGUAGES } from '../lib/i18n/languages';
import { COPY_NAMESPACES, resolveNamespaceCopy } from '../lib/i18n/namespace-registry';
import { MISSION_ADDONS_TRANSLATIONS, PROMO_45_TRANSLATIONS, translations } from '../lib/i18n/translations';
import PRIVACY_HE from '../lib/legal/content/privacy.he';
import RULES_CORE_HE from '../lib/legal/content/rules-core.he.json';
import RULES_EXTRA_HE from '../lib/legal/content/rules-extra.he';

const dataDir = path.join(process.cwd(), 'public', 'data');
const outDir = path.join(dataDir, 'i18n');
const legalDir = path.join(dataDir, 'legal');
mkdirSync(outDir, { recursive: true });
mkdirSync(legalDir, { recursive: true });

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

writeFileSync(path.join(dataDir, 'blog-slug-map.json'), JSON.stringify(blogSlugMap), 'utf8');

const hebrewLegalBundles = [
  ['rules-core.he.json', RULES_CORE_HE],
  ['rules-extra.he.json', RULES_EXTRA_HE],
  ['privacy.he.json', PRIVACY_HE],
] as const;

for (const [fileName, payload] of hebrewLegalBundles) {
  writeFileSync(path.join(legalDir, fileName), JSON.stringify(payload), 'utf8');
}

console.log(
  `Generated ${LANGUAGES.length} per-language JSON bundles in public/data/i18n/, ${namespaceFileCount} namespace JSON bundles in public/data/i18n/ns/, public/data/blog-slug-map.json, and ${hebrewLegalBundles.length} Hebrew legal JSON bundles in public/data/legal/.`
);
