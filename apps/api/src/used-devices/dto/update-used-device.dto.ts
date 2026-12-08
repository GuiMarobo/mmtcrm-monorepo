import { PartialType } from '@nestjs/mapped-types';
import { CreateUsedDeviceDto } from './create-used-device.dto';

export class UpdateUsedDeviceDto extends PartialType(CreateUsedDeviceDto) {}
