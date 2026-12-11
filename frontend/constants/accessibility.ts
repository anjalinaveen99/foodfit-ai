
/**
 * FoodFit AI accessibility configuration
 *
 * Design target: WCAG 2.2 Level AA
 * All status information must include text.
 * Colors are supplementary, never the only indicator.
 */

export const AccessibleColors = {
  background: '#F7F9F8',
  surface: '#FFFFFF',

  primaryText: '#172B25',
  secondaryText: '#40544C',

  primary: '#126B49',
  primaryTextOnColor: '#FFFFFF',

  border: '#64756D',

  error: '#A61B29',
  errorBackground: '#FFF1F2',

  warning: '#805000',
  warningBackground: '#FFF4D6',

  info: '#164F91',
  infoBackground: '#EDF5FF',

  focus: '#164F91',
};

export const AssessmentAccessibility = {
  'Suitable based on available information': {
    icon: 'check-circle',
    symbol: '✓',
    label: 'Suitable based on available information',
    description:
      'No concern identified by implemented rules. ' +
      'This does not guarantee food safety.',
  },

  'Consume with caution': {
    icon: 'alert-triangle',
    symbol: '!',
    label: 'Consume with caution',
    description:
      'A relevant dietary consideration requires review.',
  },

  'Potential concern': {
    icon: 'alert-octagon',
    symbol: '!!',
    label: 'Potential concern',
    description:
      'A verified rule identified a potential issue ' +
      'for your saved profile.',
  },

  'Insufficient information': {
    icon: 'help-circle',
    symbol: '?',
    label: 'Insufficient information',
    description:
      'Available product data is insufficient ' +
      'for a reliable assessment.',
  },
} as const;
