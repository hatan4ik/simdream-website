// Pre-paint UI theme bootstrap: reads the visitor's choice from localStorage or
// resolves auto mode (Night Shift / OS Dark Mode OR 19:00-06:00 local clock ->
// Squadron Mid-Navy; otherwise Clean Studio everywhere) before React hydrates
// to avoid a flash of the wrong palette. Loaded as a static external script so
// it does not require 'unsafe-inline' under strict CSP.
try {
  var savedTheme = localStorage.getItem('simdream_ui_theme');
  var savedTone = localStorage.getItem('simdream_cockpit_tone');
  var hasManualTheme =
    savedTheme === 'cockpit' || savedTheme === 'brand' || savedTheme === 'studio';
  var prefersDark = false;
  try {
    prefersDark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  } catch (err) {}
  var hour = new Date().getHours();
  var isNight = prefersDark || hour >= 19 || hour < 6;
  var theme = hasManualTheme ? savedTheme : isNight ? 'cockpit' : 'studio';
  var isCockpit = theme === 'cockpit';
  // Classic Night was retired from the switcher; migrate saved 'classic'/invalid to Squadron Mid-Navy.
  var resolvedTone = hasManualTheme && savedTone === 'cobalt' ? 'cobalt' : 'squadron';
  var themeColor = isCockpit
    ? resolvedTone === 'cobalt'
      ? '#0C1A33'
      : '#102547'
    : theme === 'studio'
      ? '#ffffff'
      : '#f8fafc';
  var root = document.documentElement;
  root.setAttribute('data-ui', isCockpit ? 'cockpit' : 'brand');
  if (theme === 'studio') root.setAttribute('data-look', 'studio');
  else root.removeAttribute('data-look');
  if (isCockpit) root.setAttribute('data-cockpit-tone', resolvedTone);
  else root.removeAttribute('data-cockpit-tone');
  var colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
  if (colorSchemeMeta) colorSchemeMeta.setAttribute('content', isCockpit ? 'dark' : 'light');
  var themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) themeColorMeta.setAttribute('content', themeColor);
} catch (e) {}

// Restore saved IS 5568 / WCAG display preferences before first paint (no attributes when absent/default).
try {
  var rawA11y = localStorage.getItem('simdream_a11y_prefs');
  if (rawA11y) {
    var a11y = JSON.parse(rawA11y);
    if (a11y && typeof a11y === 'object') {
      var a11yRoot = document.documentElement;
      if (a11y.textScale === 'lg' || a11y.textScale === 'xl') a11yRoot.setAttribute('data-a11y-text', a11y.textScale);
      if (a11y.contrast === 'high') a11yRoot.setAttribute('data-a11y-contrast', 'high');
      if (a11y.reduceMotion === true) a11yRoot.setAttribute('data-a11y-motion', 'reduce');
      if (a11y.underlineLinks === true) a11yRoot.setAttribute('data-a11y-links', 'underline');
      if (a11y.readableSpacing === true) a11yRoot.setAttribute('data-a11y-spacing', 'wide');
      if (a11y.focusHighlight === true) a11yRoot.setAttribute('data-a11y-focus', 'strong');
    }
  }
} catch (a11yErr) {}
