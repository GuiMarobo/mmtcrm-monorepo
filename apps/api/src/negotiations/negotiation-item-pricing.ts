import { DiscountType } from '../../generated/prisma/enums';

type Numeric = number | { toString(): string };

export interface ItemPricingInput {
  quantity: number;
  unitPrice: Numeric;
  discountType: DiscountType;
  discountValue: Numeric;
}

export interface ItemPricing {
  lineCents: number;
  discountCents: number;
  subtotalCents: number;
}

const toCents = (value: Numeric) => Math.round(Number(value) * 100);

export function priceItem(item: ItemPricingInput): ItemPricing {
  const lineCents = toCents(item.unitPrice) * item.quantity;
  const discountCents =
    item.discountType === 'PERCENTUAL'
      ? Math.floor((lineCents * toCents(item.discountValue) + 5_000) / 10_000)
      : toCents(item.discountValue);
  return {
    lineCents,
    discountCents,
    subtotalCents: lineCents - discountCents,
  };
}

export const SELLER_DISCOUNT_LIMIT_PERCENT = 15;

export function exceedsSellerDiscountLimit(item: ItemPricingInput): boolean {
  const { lineCents, discountCents } = priceItem(item);
  return discountCents * 100 > lineCents * SELLER_DISCOUNT_LIMIT_PERCENT;
}
