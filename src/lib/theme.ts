const FONT_SCALES: Record<string, number> = { small: 1, medium: 1.125, large: 1.25 };
const FONT_FAMILIES: Record<string, string> = {
  sans: '"Inter Variable", "Inter", system-ui, sans-serif',
  serif: '"Merriweather Variable", "Merriweather", Georgia, serif',
  monospace: '"JetBrains Mono Variable", "JetBrains Mono", monospace',
};

export function validHexColor(value: unknown, fallback: string) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(trimmed) ? trimmed : fallback;
}

export function desktopSize(preferences: any) {
  const source = preferences?.interface || preferences || {};
  return 16 * (FONT_SCALES[source.fontSize] || FONT_SCALES.medium);
}

export function applyInterfacePreferences(preferences: any) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const source = preferences?.interface || preferences || {};
  root.style.setProperty('--app-accent', validHexColor(source.accentColor, '#FBCB2D'));
  root.style.setProperty('--interface-font-scale', String(desktopSize(preferences) / 16));
  const family = source.fontFamily === 'mono' ? 'monospace' : source.fontFamily;
  const resolvedFont = FONT_FAMILIES[family] || FONT_FAMILIES.sans;
  root.style.setProperty('--app-font', resolvedFont);
  root.style.fontFamily = resolvedFont;
  if (document.body) document.body.style.fontFamily = resolvedFont;
  root.dataset.layout = source.layout === 'document' ? 'document' : 'bubbles';
  root.dataset.blur = source.blur === false ? 'off' : 'on';
  root.dataset.lineNumbers = source.lineNumbers ? 'on' : 'off';
  root.dataset.codeTheme = ['atom-one-dark', 'tokyo-night-dark'].includes(source.codeTheme) ? source.codeTheme : 'github-dark';
  const markers = Array.isArray(source.dialogueMarkers) ? source.dialogueMarkers : ['quotes', 'dash'];
  for (const marker of ['quotes', 'dash', 'guillemets']) root.classList.toggle(`dialogue-${marker}`, Boolean(source.coloredDialogue && markers.includes(marker)));
  root.style.setProperty('--dialogue-color', validHexColor(source.dialogueColor, '#F9E29A'));
}
