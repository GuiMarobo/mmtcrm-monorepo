import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsNumber,
  ValidateNested,
} from 'class-validator';

export class InstallmentRateDto {
  @IsInt()
  installments!: number;

  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  ratePercent!: number;
}

export class ReplaceInstallmentRatesDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => InstallmentRateDto)
  rates!: InstallmentRateDto[];
}
