import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const MAX_PRICE = 9_999_999_999.99;

export enum ProductCategoryEnum {
  IPHONE = 'IPHONE',
  IPAD = 'IPAD',
  MAC = 'MAC',
  APPLE_WATCH = 'APPLE_WATCH',
  AUDIO = 'AUDIO',
  ACESSORIOS = 'ACESSORIOS',
}

export class CreateProductDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  sku!: string;

  @IsString()
  @IsOptional()
  @MaxLength(1000)
  description?: string;

  @IsEnum(ProductCategoryEnum)
  @IsNotEmpty()
  category!: ProductCategoryEnum;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MAX_PRICE)
  price!: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  initialStock?: number;
}
