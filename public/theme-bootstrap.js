// Pre-paint UI theme bootstrap: reads the visitor's choice from localStorage and
// sets data-ui / data-look / data-cockpit-tone on <html> before React hydrates
// to avoid a flash of the wrong palette or unstyled text. Loaded as a static
// external script so it does not require 'unsafe-inline' under strict CSP.
try {
  var theme = localStorage.getItem('simdream_ui_theme');
  var tone = localStorage.getItem('simdream_cockpit_tone');
  var root = document.documentElement;
  var isCockpit = theme === 'cockpit';
  var resolvedTone = tone === 'cobalt' || tone === 'squadron' ? tone : 'classic';
  var themeColor = isCockpit
    ? resolvedTone === 'cobalt'
      ? '#0C1A33'
      : resolvedTone === 'squadron'
        ? '#102547'
        : '#070b14'
    : theme === 'studio'
      ? '#ffffff'
      : '#f8fafc';
  root.setAttribute('data-ui', isCockpit ? 'cockpit' : 'brand');
  var colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
  if (colorSchemeMeta) colorSchemeMeta.setAttribute('content', isCockpit ? 'dark' : 'light');
  var themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) themeColorMeta.setAttribute('content', themeColor);
  if (theme === 'studio') root.setAttribute('data-look', 'studio');
  if (isCockpit) {
    root.setAttribute('data-cockpit-tone', resolvedTone);
  }
} catch (e) {}
