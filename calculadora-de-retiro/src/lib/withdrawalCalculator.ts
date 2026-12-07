export const FEE_RATE_PERCENT = '0.30%';
export const MIN_FEE_CENTS = 1400n;
export const FEE_RATE_NUM = 3n;
export const FEE_RATE_DEN = 1000n;

export type WithdrawalErrorCode =
  | 'invalid_number'
  | 'negative_number'
  | 'insufficient_balance';

export type FeeType = 'minimum' | 'percentage';

export interface WithdrawalResult {
  balanceCents: bigint;
  transferCents: bigint;
  pctFeeCents: bigint;
  feeCents: bigint;
  totalDeductedCents: bigint;
  remainingCents: bigint;
  feeType: FeeType;
  balancePlain: string;
  transferPlain: string;
  feePlain: string;
  totalDeductedPlain: string;
  remainingPlain: string;
  transferPercentWidth: number;
  feePercentWidth: number;
}

export type CalculationOutcome =
  | { status: 'empty' }
  | { status: 'error'; code: WithdrawalErrorCode }
  | { status: 'ok'; data: WithdrawalResult };

function divRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;
  return remainder * 2n >= denominator ? quotient + 1n : quotient;
}

/**
 * Parses a decimal string into quantized cents (10^-2) using ROUND_HALF_UP,
 * matching Python's Decimal(raw).quantize(Decimal("0.01"), ROUND_HALF_UP).
 */
function parseDecimalToCents(rawInput: string):
  | { ok: true; cents: bigint }
  | { ok: false; code: 'invalid_number' | 'negative_number' } {
  const normalized = rawInput.trim().replace(/,/g, '.');
  if (normalized.length === 0) {
    return { ok: false, code: 'invalid_number' };
  }

  const match = /^([+-])?(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(
    normalized
  );
  if (!match) {
    return { ok: false, code: 'invalid_number' };
  }

  const sign = match[1] === '-' ? -1 : 1;
  const intPart = match[2] ?? '';
  const fracPart = match[3] ?? match[4] ?? '';
  const expPart = match[5] ? Number.parseInt(match[5], 10) : 0;

  if (!Number.isSafeInteger(expPart) || Math.abs(expPart) > 1000) {
    return { ok: false, code: 'invalid_number' };
  }

  const combinedDigits = (intPart + fracPart).replace(/^0+/, '') || '0';
  const isZero = combinedDigits === '0';

  if (sign < 0 && !isZero) {
    return { ok: false, code: 'negative_number' };
  }

  if (isZero) {
    return { ok: true, cents: 0n };
  }

  // Value = BigInt(combinedDigits) * 10^(expPart - fracPart.length)
  // In cents: Value * 100 = BigInt(combinedDigits) * 10^(expPart - fracPart.length + 2)
  const shift = expPart - fracPart.length + 2;
  const rawDigits = BigInt(combinedDigits);

  if (shift >= 0) {
    const scale = 10n ** BigInt(shift);
    return { ok: true, cents: rawDigits * scale };
  }

  const divisor = 10n ** BigInt(-shift);
  return { ok: true, cents: divRoundHalfUp(rawDigits, divisor) };
}

export function formatCentsPlain(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  return `${negative ? '-' : ''}${whole.toString()}.${frac}`;
}

export function formatCentsDisplay(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  const wholeFormatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}${wholeFormatted}.${frac}`;
}

export function calculateWithdrawal(rawInput: string): CalculationOutcome {
  if (rawInput.trim() === '') {
    return { status: 'empty' };
  }

  const parsed = parseDecimalToCents(rawInput);
  if (!parsed.ok) {
    return { status: 'error', code: parsed.code };
  }

  const balanceCents = parsed.cents;
  if (balanceCents <= MIN_FEE_CENTS) {
    return { status: 'error', code: 'insufficient_balance' };
  }

  // transfer_amount = min(round_half_up(balance / (1 + FEE_RATE)), balance - MIN_FEE)
  // 1 + 0.003 = 1003 / 1000
  const idealTransferCents = divRoundHalfUp(balanceCents * 1000n, 1003n);
  const maxWithMinFeeCents = balanceCents - MIN_FEE_CENTS;
  let transferCents =
    idealTransferCents < maxWithMinFeeCents
      ? idealTransferCents
      : maxWithMinFeeCents;

  let pctFeeCents = divRoundHalfUp(transferCents * FEE_RATE_NUM, FEE_RATE_DEN);
  let feeCents = pctFeeCents > MIN_FEE_CENTS ? pctFeeCents : MIN_FEE_CENTS;

  if (transferCents + feeCents > balanceCents) {
    transferCents -= 1n;
    pctFeeCents = divRoundHalfUp(transferCents * FEE_RATE_NUM, FEE_RATE_DEN);
    feeCents = pctFeeCents > MIN_FEE_CENTS ? pctFeeCents : MIN_FEE_CENTS;
  }

  const totalDeductedCents = transferCents + feeCents;
  const remainingCents = balanceCents - totalDeductedCents;
  const feeType: FeeType =
    pctFeeCents < MIN_FEE_CENTS ? 'minimum' : 'percentage';

  // Compute safe visual share percentages for the proportion bar
  const balanceNumber = Number(balanceCents);
  const transferPercentWidth =
    balanceNumber > 0 && Number.isFinite(balanceNumber)
      ? Math.max(0, Math.min(100, (Number(transferCents) / balanceNumber) * 100))
      : 99.7;
  const feePercentWidth =
    balanceNumber > 0 && Number.isFinite(balanceNumber)
      ? Math.max(0, Math.min(100 - transferPercentWidth, (Number(feeCents) / balanceNumber) * 100))
      : 0.3;

  return {
    status: 'ok',
    data: {
      balanceCents,
      transferCents,
      pctFeeCents,
      feeCents,
      totalDeductedCents,
      remainingCents,
      feeType,
      balancePlain: formatCentsPlain(balanceCents),
      transferPlain: formatCentsPlain(transferCents),
      feePlain: formatCentsPlain(feeCents),
      totalDeductedPlain: formatCentsPlain(totalDeductedCents),
      remainingPlain: formatCentsPlain(remainingCents),
      transferPercentWidth,
      feePercentWidth,
    },
  };
}
