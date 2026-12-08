import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral';

const KOREAN_SANS_STACK =
  "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";

export const paperInkTheme = defineTheme({
  name: 'paper-ink',
  extends: neutralTheme,
  tokens: {
    // Korean CJK typography: Pretendard Variable + comfortable Hangul line-height
    '--font-family-body': KOREAN_SANS_STACK,
    '--font-family-heading': KOREAN_SANS_STACK,
    '--text-body-leading': '1.55',
    '--text-label-leading': '1.45',
    '--text-heading-1-leading': '1.35',
    '--text-heading-2-leading': '1.42',

    // Subtle warm paper-and-ink neutral ramp (quiet for all-day administrative work)
    '--color-background-body': ['#f6f4ef', '#161513'],
    '--color-background-surface': ['#fdfcfa', '#1f1d1b'],
    '--color-background-card': ['#ffffff', '#1b1917'],
    '--color-background-popover': ['#ffffff', '#22201d'],
    '--color-background-muted': ['#f1eee8', '#191816'],

    // Charcoal ink text & 8% hairlines
    '--color-text-primary': ['#1b1917', '#efeae2'],
    '--color-text-secondary': ['#57524a', '#aba499'],
    '--color-icon-primary': ['#1b1917', '#efeae2'],
    '--color-icon-secondary': ['#6e685f', '#9a9389'],
    '--color-border': ['#1b191714', '#efeae21A'],
    '--color-border-emphasized': ['#d8d3c9', '#4a4640'],
    '--color-border-control': ['#8c857b', '#767066'],

    // Fountain-pen ink blue accent (high contrast on both light and dark modes)
    '--color-accent': ['#1c4a73', '#7cb0e0'],
    '--color-on-accent': ['#ffffff', '#111519'],
    '--color-accent-muted': ['#dce8f3', '#25384b'],
    '--color-text-accent': ['#19446b', '#8ec0ee'],
    '--color-icon-accent': ['#19446b', '#8ec0ee'],
  },
});
