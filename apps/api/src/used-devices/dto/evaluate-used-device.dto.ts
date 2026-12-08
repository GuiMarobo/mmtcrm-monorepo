import {
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
} from 'class-validator';

export const MAX_ESTIMATED_VALUE = 9_999_999_999.99;

export enum DeviceConditionEnum {
  EXCELENTE = 'EXCELENTE',
  BOM = 'BOM',
  REGULAR = 'REGULAR',
  RUIM = 'RUIM',
}

export class EvaluateUsedDeviceDto {
  @IsEnum(DeviceConditionEnum)
  condition!: DeviceConditionEnum;

  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @Max(MAX_ESTIMATED_VALUE)
  estimatedValue!: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  report?: string;

  @IsOptional()
  @IsBoolean()
  icloudUnlocked?: boolean;
}
