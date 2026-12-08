import { IsString, MaxLength } from 'class-validator';

export class RefuseUsedDeviceDto {
  @IsString()
  @MaxLength(2000)
  report!: string;
}
