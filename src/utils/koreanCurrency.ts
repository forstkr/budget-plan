/**
 * 금액 숫자 포맷팅 및 한글 금액 변환 유틸리티 (BigInt 기반 정밀 처리)
 * 기존 금액_한글_변환기(v1.1).html 로직을 확장·고도화했습니다.
 */

const KOR_DIGITS = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'] as const;
const SMALL_UNITS = ['', '십', '백', '천'] as const;
const LARGE_UNITS = ['', '만', '억', '조', '경', '해'] as const;

export const MAX_AMOUNT_DIGITS = 16;

/**
 * 입력 문자열에서 숫자만 추출 (최대 16자리 제한)
 */
export function sanitizeNumericInput(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return '';
  const trimmed = digits.slice(0, MAX_AMOUNT_DIGITS);
  // 선행 0 정리 (단, '0' 자체는 유지)
  const normalized = trimmed.replace(/^0+(?=\d)/, '');
  return normalized;
}

/**
 * 숫자 또는 숫자 문자열에 천 단위 콤마 추가 (음수·BigInt 대응)
 */
export function formatWithCommas(value: number | bigint | string): string {
  if (typeof value === 'bigint') {
    const isNeg = value < 0n;
    const absStr = (isNeg ? -value : value).toString();
    const withComma = absStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return isNeg ? `-${withComma}` : withComma;
  }

  if (typeof value === 'string') {
    const cleaned = value.replace(/,/g, '').trim();
    if (cleaned === '' || cleaned === '-') return '';
    if (/^-?\d+$/.test(cleaned)) {
      return formatWithCommas(BigInt(cleaned));
    }
    return '';
  }

  if (!Number.isFinite(value)) return '';
  return formatWithCommas(BigInt(Math.trunc(value)));
}

/**
 * 콤마가 포함된 문자열을 number로 파싱 (빈 값이면 null)
 */
export function parseAmountOrNull(raw: string): number | null {
  const cleaned = raw.replace(/,/g, '').trim();
  if (cleaned === '') return null;
  if (!/^-?\d+$/.test(cleaned)) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * 콤마가 포함된 문자열을 BigInt로 파싱 (빈 값이면 null)
 */
export function parseBigIntOrNull(raw: string): bigint | null {
  const cleaned = raw.replace(/,/g, '').trim();
  if (cleaned === '') return null;
  if (!/^-?\d+$/.test(cleaned)) return null;
  return BigInt(cleaned);
}

/**
 * 정수(number | bigint)를 공문서용 한글 금액 문자열로 변환 (예: 6600000 -> "육백육십만")
 */
export function numberToKorean(value: number | bigint): string {
  const big = typeof value === 'bigint' ? value : BigInt(Math.trunc(value));
  if (big === 0n) return '영';

  const isNegative = big < 0n;
  const absStr = (isNegative ? -big : big).toString();
  const reversed = absStr.split('').reverse();

  let result = '';

  for (let i = 0; i < reversed.length; i += 4) {
    const chunk = reversed.slice(i, i + 4);
    let chunkResult = '';

    for (let j = 0; j < chunk.length; j += 1) {
      const digit = Number(chunk[j]);
      if (digit !== 0) {
        chunkResult = KOR_DIGITS[digit] + SMALL_UNITS[j] + chunkResult;
      }
    }

    if (chunkResult !== '') {
      const unitIndex = Math.floor(i / 4);
      const largeUnit = LARGE_UNITS[unitIndex] ?? '';
      result = chunkResult + largeUnit + result;
    }
  }

  return (isNegative ? '마이너스 ' : '') + result;
}

/**
 * 공문서 표준 금액 표기 생성
 * 예: 금6,600,000원(금육백육십만원) 또는 금6,600,000원(금육백육십만원정)
 */
export function formatKoreanCurrency(
  value: number | bigint,
  appendJeong = false,
): string {
  const suffix = appendJeong ? '원정' : '원';
  const formattedNum = formatWithCommas(value);
  const koreanStr = numberToKorean(value);
  return `금${formattedNum}원(금${koreanStr}${suffix})`;
}

/**
 * 3글자 라벨('소요액', '예산액')을 공문서 4글자 폭에 맞춰 자간 정렬
 */
export function alignOfficialLabel(label: string): string {
  const trimmed = label.trim();
  if (trimmed === '예산액' || trimmed === '예 산 액') return '예 산 액';
  if (trimmed === '소요액' || trimmed === '소 요 액') return '소 요 액';
  return trimmed;
}

/**
 * 4항목 요약 텍스트 생성 (기존 v1.1 전체 복사 호환)
 */
export function formatFourLineSummary(params: {
  budget: number | bigint;
  spent: number | bigint;
  required: number | bigint;
  appendJeong: boolean;
  budgetLabel: '예 산 액' | '사업예산';
}): string {
  const b = typeof params.budget === 'bigint' ? params.budget : BigInt(Math.trunc(params.budget));
  const s = typeof params.spent === 'bigint' ? params.spent : BigInt(Math.trunc(params.spent));
  const r = typeof params.required === 'bigint' ? params.required : BigInt(Math.trunc(params.required));
  const diff = b - s - r;

  return [
    `1. ${params.budgetLabel}: ${formatKoreanCurrency(b, params.appendJeong)}`,
    `2. 기지출액: ${formatKoreanCurrency(s, params.appendJeong)}`,
    `3. 소 요 액: ${formatKoreanCurrency(r, params.appendJeong)}`,
    `4. 지출잔액: ${formatKoreanCurrency(diff, params.appendJeong)}`,
  ].join('\n');
}
