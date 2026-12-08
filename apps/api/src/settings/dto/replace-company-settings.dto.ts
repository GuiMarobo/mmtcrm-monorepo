import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { IsBrazilianPhone, IsCnpj } from '../../common/br-validators';

export class ReplaceCompanySettingsDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  @IsCnpj()
  cnpj?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  @IsBrazilianPhone()
  phone?: string | null;

  @IsInt()
  defaultValidityDays!: number;
}
