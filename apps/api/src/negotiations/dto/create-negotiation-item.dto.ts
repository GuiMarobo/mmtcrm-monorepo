import { IsEnum, IsNumber, IsOptional, IsUUID, Max } from 'class-validator';

export const MAX_ITEM_QUANTITY = 2_147_483_647;

export const MAX_DISCOUNT_VALUE = 9_999_999_999.99;

export enum DiscountTypeEnum {
  PERCENTUAL = 'PERCENTUAL',
  VALOR = 'VALOR',
}

export class CreateNegotiationItemDto {
  @IsUUID()
  productId!: string;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Max(MAX_ITEM_QUANTITY)
  quantity!: number;

  @IsOptional()
  @IsEnum(DiscountTypeEnum)
  discountType?: DiscountTypeEnum;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @Max(MAX_DISCOUNT_VALUE)
  discountValue?: number;
}
