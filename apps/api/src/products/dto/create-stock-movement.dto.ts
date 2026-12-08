import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export enum StockMovementTypeEnum {
  ENTRADA = 'ENTRADA',
  SAIDA = 'SAIDA',
}

export const MAX_STOCK_QUANTITY = 2_147_483_647;

export class CreateStockMovementDto {
  @IsEnum(StockMovementTypeEnum)
  @IsNotEmpty()
  type!: StockMovementTypeEnum;

  @IsInt()
  @Min(1)
  @Max(MAX_STOCK_QUANTITY)
  quantity!: number;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  note?: string;
}
