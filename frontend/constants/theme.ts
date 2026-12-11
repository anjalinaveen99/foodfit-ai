
// =====================================================
// FOODFIT AI - GLOBAL ACCESSIBLE DESIGN THEME
// =====================================================
//
// Design goals:
// - Color vision deficiency friendly
// - High contrast and readable text
// - Responsive laptop and mobile layouts
// - Consistent colors across all screens
// - Preserve existing theme keys
// - Never communicate assessment results by color alone
//

export const C = {
  // ===================================================
  // 1. MAIN APPLICATION COLORS
  // ===================================================

  bg: '#E6F5EC',
  card: '#FFFFFF',

  ink: '#173127',
  muted: '#40584D',

  // FoodFit AI brand
  green: '#116B43',
  greenSoft: '#E6F5EC',

  // Visible borders and input fields
  line: '#788B80',

  // ===================================================
  // 2. GENERAL FEEDBACK COLORS
  // ===================================================

  amber: '#795000',
  amberSoft: '#FFF4D6',

  red: '#A52632',
  redSoft: '#FDE8E8',

  blue: '#18558F',
  blueSoft: '#E8F2FF',

  // Keyboard and input focus
  focus: '#18558F',

  // Neutral colors
  gray: '#475569',
  graySoft: '#E9EDF1',

  white: '#FFFFFF',
  black: '#17211C',

  // ===================================================
  // 3. ACCESSIBLE ASSESSMENT COLORS
  // ===================================================

  // Suitable based on available information
  suitable: '#174D89',
  suitableSoft: '#E8F2FF',

  // Consume with caution
  caution: '#805000',
  cautionSoft: '#FFF4D6',

  // Potential concern
  concern: '#9C2046',
  concernSoft: '#FCE8ED',

  // Insufficient information
  unknown: '#334155',
  unknownSoft: '#E9EDF1',
};


// =====================================================
// 4. RESPONSIVE SCREEN SIZES
// =====================================================

export const BREAKPOINTS = {
  mobile: 480,
  tablet: 768,
  laptop: 1024,
  desktop: 1440,
};


// =====================================================
// 5. APPLICATION LAYOUT
// =====================================================

export const LAYOUT = {
  maxContentWidth: 1200,
  authMaxWidth: 1100,
  mobileAuthWidth: 480,

  mobilePadding: 20,
  desktopPadding: 40,

  cardRadius: 24,
  inputRadius: 12,
  buttonRadius: 12,

  // Comfortable touch targets
  minTouchTarget: 48,
};


// =====================================================
// 6. READABLE TYPOGRAPHY
// =====================================================

export const FONT = {
  small: 14,
  body: 16,
  input: 16,
  button: 16,
  subtitle: 18,
  section: 22,
  heading: 30,
  title: 36,
  desktopTitle: 42,
};


// =====================================================
// 7. CONSISTENT SPACING
// =====================================================

export const SPACE = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};


// =====================================================
// 8. ACCESSIBLE ASSESSMENT PRESENTATION
// =====================================================
//
// Each assessment has a distinct color, symbol,
// and text label.
//
// These labels preserve the backend assessment values.
// They do not change the verified medical rules.
//

export const ASSESSMENT_THEME = {
  'Suitable based on available information': {
    color: C.suitable,
    background: C.suitableSoft,
    icon: 'check-circle',
    label: 'Suitable based on available information',
  },

  'Consume with caution': {
    color: C.caution,
    background: C.cautionSoft,
    icon: 'alert-triangle',
    label: 'Consume with caution',
  },

  'Potential concern': {
    color: C.concern,
    background: C.concernSoft,
    icon: 'alert-octagon',
    label: 'Potential concern',
  },

  'Insufficient information': {
    color: C.unknown,
    background: C.unknownSoft,
    icon: 'help-circle',
    label: 'Not enough information',
  },
};
