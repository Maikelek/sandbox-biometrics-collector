import { alpha, createTheme } from '@mui/material/styles';

export const fontFamily = [
  '"Inter Variable"',
  'Inter',
  'system-ui',
  '-apple-system',
  '"Segoe UI"',
  'Roboto',
  '"Helvetica Neue"',
  'Arial',
  'sans-serif',
].join(',');

export const monoFontFamily = [
  'ui-monospace',
  '"Cascadia Code"',
  '"SF Mono"',
  'Menlo',
  'Consolas',
  '"Liberation Mono"',
  'monospace',
].join(',');

const RADIUS = 10;

const palettes = {
  light: {
    primary: { main: '#2563eb', light: '#3b82f6', dark: '#1d4ed8', contrastText: '#ffffff' },
    secondary: { main: '#0f766e', light: '#14b8a6', dark: '#115e59', contrastText: '#ffffff' },
    success: { main: '#15803d', light: '#22c55e', dark: '#166534', contrastText: '#ffffff' },
    warning: { main: '#b45309', light: '#f59e0b', dark: '#92400e', contrastText: '#ffffff' },
    error: { main: '#dc2626', light: '#ef4444', dark: '#b91c1c', contrastText: '#ffffff' },
    info: { main: '#0369a1', light: '#0ea5e9', dark: '#075985', contrastText: '#ffffff' },
    background: { default: '#f6f7fb', paper: '#ffffff', subtle: '#f1f3f9' },
    text: { primary: '#111827', secondary: '#4b5563', disabled: '#9ca3af' },
    divider: '#e4e7ef',
  },
  dark: {
    primary: { main: '#60a5fa', light: '#93c5fd', dark: '#3b82f6', contrastText: '#04122b' },
    secondary: { main: '#2dd4bf', light: '#5eead4', dark: '#14b8a6', contrastText: '#04201c' },
    success: { main: '#4ade80', light: '#86efac', dark: '#22c55e', contrastText: '#052e16' },
    warning: { main: '#fbbf24', light: '#fcd34d', dark: '#f59e0b', contrastText: '#2a1a02' },
    error: { main: '#f87171', light: '#fca5a5', dark: '#ef4444', contrastText: '#2b0707' },
    info: { main: '#38bdf8', light: '#7dd3fc', dark: '#0ea5e9', contrastText: '#03202e' },
    background: { default: '#0d1117', paper: '#161b22', subtle: '#1c222b' },
    text: { primary: '#e6edf3', secondary: '#9aa5b4', disabled: '#6b7380' },
    divider: '#2a313c',
  },
};

const buildShadows = (mode) => {
  const c = mode === 'dark' ? '0, 0, 0' : '16, 24, 40';
  const k = mode === 'dark' ? 2.4 : 1;
  const a = (v) => Math.min(v * k, 0.6).toFixed(3);
  const levels = [
    'none',
    `0 1px 2px rgba(${c}, ${a(0.05)})`,
    `0 1px 3px rgba(${c}, ${a(0.08)}), 0 1px 2px rgba(${c}, ${a(0.04)})`,
    `0 4px 8px -2px rgba(${c}, ${a(0.08)}), 0 2px 4px -2px rgba(${c}, ${a(0.04)})`,
    `0 8px 16px -4px rgba(${c}, ${a(0.08)}), 0 3px 6px -2px rgba(${c}, ${a(0.04)})`,
    `0 12px 24px -6px rgba(${c}, ${a(0.10)}), 0 4px 8px -4px rgba(${c}, ${a(0.05)})`,
    `0 20px 32px -8px rgba(${c}, ${a(0.12)}), 0 6px 12px -6px rgba(${c}, ${a(0.06)})`,
    `0 24px 48px -12px rgba(${c}, ${a(0.18)})`,
  ];
  return Array.from({ length: 25 }, (_, i) => levels[Math.min(i, levels.length - 1)]);
};

export const createAppTheme = (mode) => {
  const p = palettes[mode];
  const isDark = mode === 'dark';
  const shadows = buildShadows(mode);

  return createTheme({
    palette: {
      mode,
      ...p,
      action: {
        hover: alpha(p.primary.main, isDark ? 0.08 : 0.05),
        selected: alpha(p.primary.main, isDark ? 0.16 : 0.1),
      },
    },
    shape: { borderRadius: RADIUS },
    shadows,
    typography: {
      fontFamily,
      h1: { fontWeight: 800, letterSpacing: '-0.025em' },
      h2: { fontWeight: 750, letterSpacing: '-0.02em' },
      h3: { fontWeight: 700, letterSpacing: '-0.02em', fontSize: '2.5rem' },
      h4: { fontWeight: 700, letterSpacing: '-0.015em', fontSize: '1.875rem' },
      h5: { fontWeight: 650, letterSpacing: '-0.01em', fontSize: '1.375rem' },
      h6: { fontWeight: 600, letterSpacing: '-0.005em', fontSize: '1.125rem' },
      subtitle1: { fontWeight: 500 },
      subtitle2: { fontWeight: 600 },
      body1: { lineHeight: 1.6 },
      body2: { lineHeight: 1.55 },
      button: { fontWeight: 600, textTransform: 'none', letterSpacing: 0 },
      overline: { fontWeight: 600, letterSpacing: '0.08em' },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            WebkitFontSmoothing: 'antialiased',
            MozOsxFontSmoothing: 'grayscale',
            transition: 'background-color 0.2s ease',
          },
          '::selection': { backgroundColor: alpha(p.primary.main, 0.25) },
          'code, kbd, pre, samp': { fontFamily: monoFontFamily },
        },
      },
      MuiAppBar: {
        defaultProps: { elevation: 0, color: 'inherit' },
        styleOverrides: {
          root: {
            backgroundColor: alpha(p.background.paper, isDark ? 0.85 : 0.9),
            backgroundImage: 'none',
            backdropFilter: 'saturate(180%) blur(8px)',
            color: p.text.primary,
            boxShadow: `inset 0 -1px 0 ${p.divider}`,
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: { backgroundImage: 'none' },
          outlined: { borderColor: p.divider },
          rounded: { borderRadius: RADIUS + 2 },
        },
      },
      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: {
            border: `1px solid ${p.divider}`,
            borderRadius: RADIUS + 4,
            boxShadow: shadows[1],
          },
        },
      },
      MuiCardContent: {
        styleOverrides: { root: { padding: 20, '&:last-child': { paddingBottom: 20 } } },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { borderRadius: RADIUS - 2, transition: 'background-color 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease' },
          sizeLarge: { padding: '10px 22px', fontSize: '0.975rem' },
          outlined: { borderColor: p.divider, '&:hover': { borderColor: p.primary.main } },
        },
      },
      MuiIconButton: {
        styleOverrides: { root: { transition: 'background-color 0.15s ease, color 0.15s ease' } },
      },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 600,
            borderColor: p.divider,
            '&.Mui-selected': {
              color: p.primary.main,
              backgroundColor: alpha(p.primary.main, isDark ? 0.16 : 0.1),
            },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { fontWeight: 500, borderRadius: RADIUS - 2 },
          outlined: { borderColor: p.divider },
          sizeSmall: { borderRadius: RADIUS - 4 },
        },
      },
      MuiTextField: { defaultProps: { variant: 'outlined' } },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: RADIUS - 2,
            backgroundColor: p.background.paper,
            transition: 'box-shadow 0.15s ease',
            '& .MuiOutlinedInput-notchedOutline': { borderColor: isDark ? '#3a4250' : '#d5d9e2' },
            '&:hover:not(.Mui-disabled):not(.Mui-error) .MuiOutlinedInput-notchedOutline': { borderColor: p.text.secondary },
            '&.Mui-focused:not(.Mui-error)': { boxShadow: `0 0 0 3px ${alpha(p.primary.main, 0.18)}` },
            '&.Mui-disabled': { backgroundColor: p.background.subtle },
          },
        },
      },
      MuiTableContainer: {
        styleOverrides: { root: { borderRadius: RADIUS + 2 } },
      },
      MuiTableCell: {
        styleOverrides: {
          root: { borderBottomColor: p.divider },
          head: {
            fontWeight: 600,
            fontSize: '0.75rem',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            color: p.text.secondary,
            backgroundColor: p.background.subtle,
            whiteSpace: 'nowrap',
          },
        },
      },
      MuiTableRow: {
        styleOverrides: {
          root: {
            '&:last-child td': { borderBottom: 0 },
            '&.MuiTableRow-hover:hover': { backgroundColor: alpha(p.primary.main, isDark ? 0.06 : 0.035) },
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: { borderRadius: RADIUS + 6, boxShadow: shadows[7] },
        },
      },
      MuiDialogTitle: {
        styleOverrides: { root: { fontSize: '1.125rem', fontWeight: 650, padding: '20px 24px 12px' } },
      },
      MuiDialogContent: {
        styleOverrides: { dividers: { borderColor: p.divider } },
      },
      MuiDialogActions: {
        styleOverrides: { root: { padding: '12px 24px 20px', gap: 4 } },
      },
      MuiTabs: {
        styleOverrides: {
          indicator: { height: 3, borderRadius: '3px 3px 0 0' },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: { textTransform: 'none', fontWeight: 600, minHeight: 56 },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: { backgroundColor: p.background.paper, borderColor: p.divider, backgroundImage: 'none' },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            borderRadius: RADIUS - 2,
            '&.Mui-selected': {
              backgroundColor: alpha(p.primary.main, isDark ? 0.16 : 0.1),
              color: p.primary.main,
              '& .MuiListItemIcon-root': { color: p.primary.main },
              '&:hover': { backgroundColor: alpha(p.primary.main, isDark ? 0.22 : 0.14) },
            },
          },
        },
      },
      MuiListItemIcon: {
        styleOverrides: { root: { minWidth: 40, color: p.text.secondary } },
      },
      MuiMenu: {
        styleOverrides: {
          paper: { border: `1px solid ${p.divider}`, boxShadow: shadows[4], marginTop: 4 },
          list: { padding: 6 },
        },
      },
      MuiMenuItem: {
        styleOverrides: { root: { borderRadius: RADIUS - 4, minHeight: 40 } },
      },
      MuiAccordion: {
        defaultProps: { disableGutters: true, elevation: 0 },
        styleOverrides: {
          root: {
            border: `1px solid ${p.divider}`,
            '&:before': { display: 'none' },
            '&:not(:last-of-type)': { borderBottom: 0 },
            '&:first-of-type': { borderTopLeftRadius: RADIUS + 2, borderTopRightRadius: RADIUS + 2 },
            '&:last-of-type': { borderBottomLeftRadius: RADIUS + 2, borderBottomRightRadius: RADIUS + 2 },
          },
        },
      },
      MuiAccordionSummary: {
        styleOverrides: { root: { padding: '4px 20px' } },
      },
      MuiAccordionDetails: {
        styleOverrides: { root: { padding: '0 20px 20px', color: p.text.secondary } },
      },
      MuiAlert: {
        styleOverrides: { root: { borderRadius: RADIUS, alignItems: 'center' } },
      },
      MuiTooltip: {
        defaultProps: { arrow: true },
        styleOverrides: {
          tooltip: {
            fontSize: '0.75rem',
            fontWeight: 500,
            borderRadius: RADIUS - 4,
            backgroundColor: isDark ? '#2d3440' : '#1f2937',
            color: '#f9fafb',
          },
          arrow: { color: isDark ? '#2d3440' : '#1f2937' },
        },
      },
      MuiAvatar: {
        styleOverrides: { root: { fontWeight: 600 } },
      },
      MuiPaginationItem: {
        styleOverrides: { root: { borderRadius: RADIUS - 2, fontWeight: 500 } },
      },
      MuiDivider: {
        styleOverrides: { root: { borderColor: p.divider } },
      },
      MuiLink: {
        defaultProps: { underline: 'hover' },
      },
    },
  });
};
