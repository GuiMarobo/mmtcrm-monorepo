import { IsEnum, IsOptional } from 'class-validator';

export enum UsedDeviceQueueFilter {
  AGUARDANDO = 'AGUARDANDO',
  AVALIADO = 'AVALIADO',
  RECUSADO = 'RECUSADO',
  TODOS = 'TODOS',
}

export class ListUsedDevicesQueryDto {
  @IsOptional()
  @IsEnum(UsedDeviceQueueFilter)
  status?: UsedDeviceQueueFilter;
}
