import { EvaluationStatus } from '../../generated/prisma/enums';

export type Numeric = number | { toString(): string };

export interface TradeInInput {
  evaluationStatus: EvaluationStatus;
  estimatedValue: Numeric | null;
}

export interface AmountDue {
  tradeInTotalCents: number;
  amountDueCents: number;
}

const toCents = (value: Numeric) => Math.round(Number(value) * 100);

export const tradeInValueCents = (device: TradeInInput) =>
  device.evaluationStatus === 'AVALIADO' && device.estimatedValue !== null
    ? toCents(device.estimatedValue)
    : 0;

export function amountDue(
  totalValue: Numeric,
  devices: TradeInInput[],
): AmountDue {
  return balance(totalValue, devices.map(tradeInValueCents));
}

export function frozenAmountDue(
  totalValue: Numeric,
  tradeInValues: Numeric[],
): AmountDue {
  return balance(totalValue, tradeInValues.map(toCents));
}

function balance(totalValue: Numeric, tradeInCents: number[]): AmountDue {
  const tradeInTotalCents = tradeInCents.reduce(
    (total, cents) => total + cents,
    0,
  );
  return {
    tradeInTotalCents,
    amountDueCents: toCents(totalValue) - tradeInTotalCents,
  };
}
