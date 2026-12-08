import { IsInt, IsNumber, IsOptional, Matches } from 'class-validator';

export class IssueQuotationDto {
  @IsInt()
  installments!: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  ratePercent?: number;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'validUntil deve ser uma data no formato AAAA-MM-DD',
  })
  validUntil?: string;
}
