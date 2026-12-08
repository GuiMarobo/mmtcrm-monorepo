import { Type } from 'class-transformer';
import {
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { CreateNegotiationItemDto } from './create-negotiation-item.dto';

export enum PaymentMethodEnum {
  PIX = 'PIX',
  DINHEIRO = 'DINHEIRO',
  CARTAO_CREDITO = 'CARTAO_CREDITO',
  CARTAO_DEBITO = 'CARTAO_DEBITO',
  BOLETO = 'BOLETO',
  TRANSFERENCIA = 'TRANSFERENCIA',
}

export class CreateNegotiationDto {
  @IsUUID()
  @IsNotEmpty()
  clientId!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateNegotiationItemDto)
  items!: CreateNegotiationItemDto[];

  @IsString()
  @IsOptional()
  @MaxLength(1000)
  notes?: string;
}
