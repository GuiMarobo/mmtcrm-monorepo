import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateUsedDeviceDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  model!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  serialNumber!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  imei?: string;
}
