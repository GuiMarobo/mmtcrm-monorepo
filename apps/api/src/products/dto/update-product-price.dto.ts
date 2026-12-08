import { PickType } from '@nestjs/mapped-types';
import { CreateProductDto } from './create-product.dto';

export class UpdateProductPriceDto extends PickType(CreateProductDto, [
  'price',
]) {}
