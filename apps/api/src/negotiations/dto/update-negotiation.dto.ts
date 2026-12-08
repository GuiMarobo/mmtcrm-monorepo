import {
  Equals,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class UpdateNegotiationDto {
  @IsUUID()
  @IsOptional()
  clientId?: string;

  @Equals(undefined, {
    message:
      'totalValue não é editável: o valor da Negociação vem da soma dos itens',
  })
  totalValue?: never;

  @IsString()
  @IsOptional()
  @MaxLength(1000)
  notes?: string;
}
