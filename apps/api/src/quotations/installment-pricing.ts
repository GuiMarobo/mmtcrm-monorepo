export interface InstallmentPricing {
  totalWithInterestCents: number;
  installmentCents: number;
  firstInstallmentCents: number;
}

export function totalWithInterestCents(
  cashCents: number,
  rateHundredths: number,
): number {
  return Math.floor((cashCents * (10_000 + rateHundredths) + 5_000) / 10_000);
}

export function splitInstallments(
  totalCents: number,
  installments: number,
): Omit<InstallmentPricing, 'totalWithInterestCents'> {
  const installmentCents = Math.floor(totalCents / installments);
  return {
    installmentCents,
    firstInstallmentCents:
      installmentCents + (totalCents - installmentCents * installments),
  };
}
