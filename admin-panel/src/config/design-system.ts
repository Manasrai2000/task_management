export type TokenCategory = 'colors' | 'typography' | 'spacing' | 'radius';

export interface DesignTokenDefinition {
  key: keyof DesignTokens;
  cssVar: `--ds-${string}`;
  label: string;
  category: TokenCategory;
  inputType: 'color' | 'text';
  description: string;
}

export interface DesignTokens {
  // Colors
  primary: string;
  primaryHover: string;
  primaryForeground: string;
  accent: string;
  accentForeground: string;
  background: string;
  foreground: string;
  card: string;
  muted: string;
  mutedForeground: string;
  border: string;
  input: string;
  destructive: string;

  // Typography
  fontSizeBase: string;
  fontSizeXs: string;
  fontSizeSm: string;
  fontSizeMd: string;
  fontSizeTitle: string;
  lineHeightBase: string;

  // Spacing & Control Heights
  padPage: string;
  gapSection: string;
  padCardX: string;
  padCardY: string;
  padDialog: string;
  padCellX: string;
  padCellY: string;
  heightTableHead: string;
  heightBtn: string;
  heightBtnSm: string;
  heightBtnLg: string;
  padBtnX: string;
  heightInput: string;
  padInputX: string;
  widthSidebar: string;
  heightTopbar: string;
  heightLoader: string;

  // Radius
  radius: string;
  radiusSm: string;
  radiusLg: string;
  radiusBadge: string;
  radiusLogo: string;
}

export const DEFAULT_DESIGN_TOKENS: DesignTokens = {
  // Colors
  primary: '#0158ff',
  primaryHover: '#0046cc',
  primaryForeground: '#ffffff',
  accent: '#eff4ff',
  accentForeground: '#0158ff',
  background: '#f8fafc',
  foreground: '#0f172a',
  card: '#ffffff',
  muted: '#f1f5f9',
  mutedForeground: '#64748b',
  border: '#e2e8f0',
  input: '#cbd5e1',
  destructive: '#dc2626',

  // Typography
  fontSizeBase: '16px',
  fontSizeXs: '13px',
  fontSizeSm: '14px',
  fontSizeMd: '16px',
  fontSizeTitle: '19px',
  lineHeightBase: '1.5',

  // Spacing & Control Heights (Comfortable default)
  padPage: '16px',
  gapSection: '14px',
  padCardX: '14px',
  padCardY: '10px',
  padDialog: '16px',
  padCellX: '12px',
  padCellY: '8px',
  heightTableHead: '38px',
  heightBtn: '38px',
  heightBtnSm: '32px',
  heightBtnLg: '42px',
  padBtnX: '14px',
  heightInput: '40px',
  padInputX: '12px',
  widthSidebar: '248px',
  heightTopbar: '54px',
  heightLoader: '2px',

  // Radius
  radius: '6px',
  radiusSm: '4px',
  radiusLg: '8px',
  radiusBadge: '4px',
  radiusLogo: '6px',
};

export type ColorTokenKey =
  | 'primary'
  | 'primaryHover'
  | 'primaryForeground'
  | 'accent'
  | 'accentForeground'
  | 'background'
  | 'foreground'
  | 'card'
  | 'muted'
  | 'mutedForeground'
  | 'border'
  | 'input'
  | 'destructive';

export const DARK_COLOR_TOKENS: Record<ColorTokenKey, string> = {
  primary: '#3b82f6',
  primaryHover: '#2563eb',
  primaryForeground: '#ffffff',
  accent: '#172554',
  accentForeground: '#93c5fd',
  background: '#0b1120',
  foreground: '#f1f5f9',
  card: '#111827',
  muted: '#1e293b',
  mutedForeground: '#94a3b8',
  border: '#1e293b',
  input: '#334155',
  destructive: '#ef4444',
};

export const DESIGN_TOKEN_DEFINITIONS: DesignTokenDefinition[] = [
  // Colors
  { key: 'primary', cssVar: '--ds-primary', label: 'Primary Color', category: 'colors', inputType: 'color', description: 'Brand primary & active CTA color' },
  { key: 'primaryHover', cssVar: '--ds-primary-hover', label: 'Primary Hover', category: 'colors', inputType: 'color', description: 'Hover state for primary buttons' },
  { key: 'primaryForeground', cssVar: '--ds-primary-foreground', label: 'Primary Text', category: 'colors', inputType: 'color', description: 'Text on primary background' },
  { key: 'accent', cssVar: '--ds-accent', label: 'Accent Tint', category: 'colors', inputType: 'color', description: 'Soft active item highlight' },
  { key: 'accentForeground', cssVar: '--ds-accent-foreground', label: 'Accent Text', category: 'colors', inputType: 'color', description: 'Text inside active tint' },
  { key: 'background', cssVar: '--ds-background', label: 'App Canvas', category: 'colors', inputType: 'color', description: 'Main viewport background' },
  { key: 'card', cssVar: '--ds-card', label: 'Card Surface', category: 'colors', inputType: 'color', description: 'Cards, sidebar, topbar & dialogs' },
  { key: 'foreground', cssVar: '--ds-foreground', label: 'Primary Ink', category: 'colors', inputType: 'color', description: 'Default text color' },
  { key: 'muted', cssVar: '--ds-muted', label: 'Muted Surface', category: 'colors', inputType: 'color', description: 'Table headers & subtle pills' },
  { key: 'mutedForeground', cssVar: '--ds-muted-foreground', label: 'Muted Text', category: 'colors', inputType: 'color', description: 'Helper & secondary labels' },
  { key: 'border', cssVar: '--ds-border', label: 'Hairline Border', category: 'colors', inputType: 'color', description: '1px dividers & card strokes' },
  { key: 'input', cssVar: '--ds-input', label: 'Input Border', category: 'colors', inputType: 'color', description: 'Form field border color' },
  { key: 'destructive', cssVar: '--ds-destructive', label: 'Destructive', category: 'colors', inputType: 'color', description: 'Error & dangerous action color' },

  // Typography
  { key: 'fontSizeBase', cssVar: '--ds-font-size-base', label: 'Base Font Size', category: 'typography', inputType: 'text', description: 'Document root body text size' },
  { key: 'fontSizeXs', cssVar: '--ds-font-size-xs', label: 'XS Text / Labels', category: 'typography', inputType: 'text', description: 'Table heads, badges & labels' },
  { key: 'fontSizeSm', cssVar: '--ds-font-size-sm', label: 'SM Text / Controls', category: 'typography', inputType: 'text', description: 'Inputs, buttons & table cells' },
  { key: 'fontSizeMd', cssVar: '--ds-font-size-md', label: 'Card Title Size', category: 'typography', inputType: 'text', description: 'Card headings & dialog titles' },
  { key: 'fontSizeTitle', cssVar: '--ds-font-size-title', label: 'Page Title Size', category: 'typography', inputType: 'text', description: 'Top H1 page heading size' },
  { key: 'lineHeightBase', cssVar: '--ds-line-height-base', label: 'Base Line Height', category: 'typography', inputType: 'text', description: 'Global body line-height ratio' },

  // Spacing & Control Heights
  { key: 'padPage', cssVar: '--ds-pad-page', label: 'Page Padding', category: 'spacing', inputType: 'text', description: 'Main content outer padding' },
  { key: 'gapSection', cssVar: '--ds-gap-section', label: 'Section Gap', category: 'spacing', inputType: 'text', description: 'Vertical gap between cards/blocks' },
  { key: 'padCardX', cssVar: '--ds-pad-card-x', label: 'Card Padding X', category: 'spacing', inputType: 'text', description: 'Horizontal padding inside cards' },
  { key: 'padCardY', cssVar: '--ds-pad-card-y', label: 'Card Padding Y', category: 'spacing', inputType: 'text', description: 'Vertical padding inside cards' },
  { key: 'padDialog', cssVar: '--ds-pad-dialog', label: 'Dialog Padding', category: 'spacing', inputType: 'text', description: 'Inner padding of modals' },
  { key: 'padCellX', cssVar: '--ds-pad-cell-x', label: 'Table Cell X', category: 'spacing', inputType: 'text', description: 'Horizontal table cell padding' },
  { key: 'padCellY', cssVar: '--ds-pad-cell-y', label: 'Table Cell Y', category: 'spacing', inputType: 'text', description: 'Vertical table cell padding' },
  { key: 'heightTableHead', cssVar: '--ds-h-table-head', label: 'Table Head Height', category: 'spacing', inputType: 'text', description: 'Height of table header row' },
  { key: 'heightBtn', cssVar: '--ds-h-btn', label: 'Button Height', category: 'spacing', inputType: 'text', description: 'Default button & icon height' },
  { key: 'heightBtnSm', cssVar: '--ds-h-btn-sm', label: 'Small Button Height', category: 'spacing', inputType: 'text', description: 'Compact inline table button height' },
  { key: 'heightBtnLg', cssVar: '--ds-h-btn-lg', label: 'Large Button Height', category: 'spacing', inputType: 'text', description: 'Primary submit button height' },
  { key: 'padBtnX', cssVar: '--ds-pad-btn-x', label: 'Button Padding X', category: 'spacing', inputType: 'text', description: 'Horizontal padding on buttons' },
  { key: 'heightInput', cssVar: '--ds-h-input', label: 'Input / Select Height', category: 'spacing', inputType: 'text', description: 'Height of text inputs & selects' },
  { key: 'padInputX', cssVar: '--ds-pad-input-x', label: 'Input Padding X', category: 'spacing', inputType: 'text', description: 'Horizontal padding inside inputs' },
  { key: 'widthSidebar', cssVar: '--ds-w-sidebar', label: 'Sidebar Width', category: 'spacing', inputType: 'text', description: 'Desktop navigation rail width' },
  { key: 'heightTopbar', cssVar: '--ds-h-topbar', label: 'Topbar Height', category: 'spacing', inputType: 'text', description: 'Top header bar height' },
  { key: 'heightLoader', cssVar: '--ds-h-loader', label: 'Linear Loader Height', category: 'spacing', inputType: 'text', description: 'Top progress bar thickness' },

  // Radius
  { key: 'radius', cssVar: '--ds-radius', label: 'Control Radius', category: 'radius', inputType: 'text', description: 'Buttons, inputs & nav links' },
  { key: 'radiusSm', cssVar: '--ds-radius-sm', label: 'Small Radius', category: 'radius', inputType: 'text', description: 'Dropdown items & inner tags' },
  { key: 'radiusLg', cssVar: '--ds-radius-lg', label: 'Card / Modal Radius', category: 'radius', inputType: 'text', description: 'Cards & dialog containers' },
  { key: 'radiusBadge', cssVar: '--ds-radius-badge', label: 'Badge Radius', category: 'radius', inputType: 'text', description: 'Role & status badge rounding' },
  { key: 'radiusLogo', cssVar: '--ds-radius-logo', label: 'Logo Radius', category: 'radius', inputType: 'text', description: 'Corner rounding of app icon' },
];

export const DENSITY_PRESETS: Record<string, Partial<DesignTokens>> = {
  ultraCompact: {
    fontSizeBase: '14px',
    fontSizeXs: '12px',
    fontSizeSm: '13px',
    fontSizeMd: '14px',
    fontSizeTitle: '16px',
    lineHeightBase: '1.45',
    padPage: '10px',
    gapSection: '10px',
    padCardX: '10px',
    padCardY: '8px',
    padDialog: '12px',
    padCellX: '8px',
    padCellY: '5px',
    heightTableHead: '34px',
    heightBtn: '34px',
    heightBtnSm: '28px',
    heightBtnLg: '36px',
    padBtnX: '10px',
    heightInput: '36px',
    padInputX: '10px',
    widthSidebar: '232px',
    heightTopbar: '48px',
  },
  compact: {
    fontSizeBase: '15px',
    fontSizeXs: '12px',
    fontSizeSm: '14px',
    fontSizeMd: '15px',
    fontSizeTitle: '17px',
    lineHeightBase: '1.45',
    padPage: '14px',
    gapSection: '12px',
    padCardX: '12px',
    padCardY: '9px',
    padDialog: '14px',
    padCellX: '10px',
    padCellY: '7px',
    heightTableHead: '36px',
    heightBtn: '36px',
    heightBtnSm: '30px',
    heightBtnLg: '38px',
    padBtnX: '12px',
    heightInput: '38px',
    padInputX: '11px',
    widthSidebar: '240px',
    heightTopbar: '52px',
  },
  comfortable: {
    fontSizeBase: DEFAULT_DESIGN_TOKENS.fontSizeBase,
    fontSizeXs: DEFAULT_DESIGN_TOKENS.fontSizeXs,
    fontSizeSm: DEFAULT_DESIGN_TOKENS.fontSizeSm,
    fontSizeMd: DEFAULT_DESIGN_TOKENS.fontSizeMd,
    fontSizeTitle: DEFAULT_DESIGN_TOKENS.fontSizeTitle,
    lineHeightBase: DEFAULT_DESIGN_TOKENS.lineHeightBase,
    padPage: DEFAULT_DESIGN_TOKENS.padPage,
    gapSection: DEFAULT_DESIGN_TOKENS.gapSection,
    padCardX: DEFAULT_DESIGN_TOKENS.padCardX,
    padCardY: DEFAULT_DESIGN_TOKENS.padCardY,
    padDialog: DEFAULT_DESIGN_TOKENS.padDialog,
    padCellX: DEFAULT_DESIGN_TOKENS.padCellX,
    padCellY: DEFAULT_DESIGN_TOKENS.padCellY,
    heightTableHead: DEFAULT_DESIGN_TOKENS.heightTableHead,
    heightBtn: DEFAULT_DESIGN_TOKENS.heightBtn,
    heightBtnSm: DEFAULT_DESIGN_TOKENS.heightBtnSm,
    heightBtnLg: DEFAULT_DESIGN_TOKENS.heightBtnLg,
    padBtnX: DEFAULT_DESIGN_TOKENS.padBtnX,
    heightInput: DEFAULT_DESIGN_TOKENS.heightInput,
    padInputX: DEFAULT_DESIGN_TOKENS.padInputX,
    widthSidebar: DEFAULT_DESIGN_TOKENS.widthSidebar,
    heightTopbar: DEFAULT_DESIGN_TOKENS.heightTopbar,
  },
};

export function applyTokensToDocument(
  tokens: DesignTokens,
  resolvedTheme: 'light' | 'dark' = 'light',
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  for (const def of DESIGN_TOKEN_DEFINITIONS) {
    const isColorToken = def.category === 'colors';
    const value =
      resolvedTheme === 'dark' &&
      isColorToken &&
      tokens[def.key] === DEFAULT_DESIGN_TOKENS[def.key]
        ? DARK_COLOR_TOKENS[def.key as ColorTokenKey]
        : tokens[def.key];
    if (root.style.getPropertyValue(def.cssVar) !== value) {
      root.style.setProperty(def.cssVar, value);
    }
  }
}
