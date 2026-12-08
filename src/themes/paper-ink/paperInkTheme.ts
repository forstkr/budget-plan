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
    '--text-heading-1-leading': '1.32',
    '--text-heading-2-leading': '1.4',

    // Modern Toss x Linear surface ramp: crisp cool mist light + deep obsidian dark
    '--color-background-body': ['#f3f5f8', '#0f1115'],
    '--color-background-surface': ['#ffffff', '#15181f'],
    '--color-background-card': ['#ffffff', '#1a1e26'],
    '--color-background-popover': ['#ffffff', '#1e232d'],
    '--color-background-muted': ['#eef1f6', '#13161c'],

    // High-clarity slate ink text & razor-thin hairlines
    '--color-text-primary': ['#191f28', '#f2f4f8'],
    '--color-text-secondary': ['#4e5968', '#94a0b4'],
    '--color-icon-primary': ['#191f28', '#f2f4f8'],
    '--color-icon-secondary': ['#6b7684', '#7c889c'],
    '--color-border': ['#191f2814', '#ffffff14'],
    '--color-border-emphasized': ['#d5dce6', '#2b313e'],
    '--color-border-control': ['#c2cbd8', '#3a4252'],

    // Vibrant Toss/Linear cobalt blue accent (WCAG AA/AAA contrast in both modes)
    '--color-accent': ['#2563eb', '#4f8cff'],
    '--color-on-accent': ['#ffffff', '#09111f'],
    '--color-accent-muted': ['#e8f1ff', '#1b2b4a'],
    '--color-text-accent': ['#1d56d8', '#6da3ff'],
    '--color-icon-accent': ['#1d56d8', '#6da3ff'],

    // Crisp modern radii
    '--radius-element': '0.625rem',
    '--radius-container': '1rem',
  },
});
