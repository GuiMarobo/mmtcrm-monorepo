import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ProductStatus } from '../../generated/prisma/client';
import { NOT_DELETED, PrismaService } from '../prisma/prisma.service';
import { CreateProductDto, MAX_PRICE } from './dto/create-product.dto';
import {
  CreateStockMovementDto,
  MAX_STOCK_QUANTITY,
  StockMovementTypeEnum,
} from './dto/create-stock-movement.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { UpdateProductPriceDto } from './dto/update-product-price.dto';

const productSelect = {
  id: true,
  name: true,
  sku: true,
  description: true,
  category: true,
  price: true,
  stock: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ProductSelect;

type ProductRow = Prisma.ProductGetPayload<{ select: typeof productSelect }>;

const productDetailSelect = {
  ...productSelect,
  stockMovements: {
    where: NOT_DELETED,
    select: {
      id: true,
      type: true,
      quantity: true,
      note: true,
      createdAt: true,
      user: { select: { id: true, name: true } },
      order: { select: { id: true, code: true } },
    },
    orderBy: { createdAt: 'desc' },
  },
} satisfies Prisma.ProductSelect;

type ProductDetailRow = Prisma.ProductGetPayload<{
  select: typeof productDetailSelect;
}>;

export const normalizeSku = (sku: string) => sku.trim().toUpperCase();

const INITIAL_LOAD_NOTE = 'Carga inicial de estoque';

const SKU_TAKEN = 'Já existe um produto com este código de referência';

const NOT_FOUND = 'Produto não encontrado';

const INVALID_QUANTITY =
  'A quantidade deve ser um número inteiro maior que zero';

const INVALID_PRICE =
  'O preço de venda deve ser um valor entre 0 e 9.999.999.999,99';

const ALREADY_INACTIVE = 'Este produto já está descontinuado';

const ALREADY_ACTIVE = 'Este produto já está ativo';

const insufficientStock = (stock: number) =>
  `Saldo insuficiente: há ${stock} unidade(s) disponível(is)`;

const isSkuConflict = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  private toResponse(product: ProductRow) {
    return { ...product, price: Number(product.price) };
  }

  private async ensureSkuAvailable(sku: string, exceptId?: string) {
    const existing = await this.prisma.product.findFirst({
      where: {
        ...NOT_DELETED,
        sku,
        ...(exceptId !== undefined && { id: { not: exceptId } }),
      },
      select: { id: true },
    });
    if (existing) throw new ConflictException(SKU_TAKEN);
  }

  private toDetailResponse(product: ProductDetailRow) {
    const { stockMovements, ...rest } = product;
    return { ...this.toResponse(rest), stockMovements };
  }

  async create(dto: CreateProductDto, userId: number) {
    const sku = normalizeSku(dto.sku);
    await this.ensureSkuAvailable(sku);

    const initialStock = dto.initialStock ?? 0;

    try {
      const product = await this.prisma.$transaction(async (tx) => {
        const created = await tx.product.create({
          data: {
            name: dto.name,
            sku,
            description: dto.description,
            category: dto.category,
            price: dto.price,
            stock: initialStock,
            status: 'ATIVO',
          },
          select: productSelect,
        });

        if (initialStock > 0) {
          await tx.stockMovement.create({
            data: {
              productId: created.id,
              type: 'ENTRADA',
              quantity: initialStock,
              note: INITIAL_LOAD_NOTE,
              userId,
            },
          });
        }

        return created;
      });

      return this.toResponse(product);
    } catch (err) {
      if (isSkuConflict(err)) throw new ConflictException(SKU_TAKEN);
      throw err;
    }
  }

  async findAll() {
    const products = await this.prisma.product.findMany({
      where: { ...NOT_DELETED },
      select: productSelect,
      orderBy: { createdAt: 'desc' },
    });

    return products.map((product) => this.toResponse(product));
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findFirst({
      where: { ...NOT_DELETED, id },
      select: productDetailSelect,
    });
    if (!product) throw new NotFoundException(NOT_FOUND);

    return this.toDetailResponse(product);
  }

  async recordStockMovement(
    tx: Prisma.TransactionClient,
    params: {
      productId: string;
      type: StockMovementTypeEnum;
      quantity: number;
      note?: string;
      userId?: number;
      orderId?: number;
      includeDeleted?: boolean;
    },
  ) {
    const { productId, type, quantity, note, userId, orderId, includeDeleted } =
      params;
    const isOut = type === StockMovementTypeEnum.SAIDA;
    const scope = includeDeleted ? {} : NOT_DELETED;

    const { count } = await tx.product.updateMany({
      where: {
        ...scope,
        id: productId,
        ...(isOut && { stock: { gte: quantity } }),
      },
      data: {
        stock: isOut ? { decrement: quantity } : { increment: quantity },
      },
    });

    if (count === 0) {
      const product = await tx.product.findFirst({
        where: { ...scope, id: productId },
        select: { stock: true },
      });
      if (!product) throw new NotFoundException(NOT_FOUND);
      throw new ConflictException(insufficientStock(product.stock));
    }

    await tx.stockMovement.create({
      data: {
        productId,
        type,
        quantity,
        note,
        userId,
        orderId,
      },
    });
  }

  async moveStock(id: string, dto: CreateStockMovementDto, userId: number) {
    if (
      !Number.isInteger(dto.quantity) ||
      dto.quantity <= 0 ||
      dto.quantity > MAX_STOCK_QUANTITY
    ) {
      throw new BadRequestException(INVALID_QUANTITY);
    }

    await this.prisma.$transaction((tx) =>
      this.recordStockMovement(tx, {
        productId: id,
        type: dto.type,
        quantity: dto.quantity,
        note: dto.note,
        userId,
      }),
    );

    return this.findOne(id);
  }

  async update(id: string, dto: UpdateProductDto) {
    const sku = dto.sku == null ? undefined : normalizeSku(dto.sku);

    if (sku !== undefined) await this.ensureSkuAvailable(sku, id);

    const data = {
      ...(dto.name != null && { name: dto.name }),
      ...(sku !== undefined && { sku }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.category != null && { category: dto.category }),
    } satisfies Prisma.ProductUpdateManyMutationInput;

    try {
      const { count } = await this.prisma.product.updateMany({
        where: { ...NOT_DELETED, id },
        data,
      });
      if (count === 0) throw new NotFoundException(NOT_FOUND);
    } catch (err) {
      if (isSkuConflict(err)) throw new ConflictException(SKU_TAKEN);
      throw err;
    }

    return this.findOne(id);
  }

  async updatePrice(id: string, dto: UpdateProductPriceDto) {
    if (!Number.isFinite(dto.price) || dto.price < 0 || dto.price > MAX_PRICE) {
      throw new BadRequestException(INVALID_PRICE);
    }

    const { count } = await this.prisma.product.updateMany({
      where: { ...NOT_DELETED, id },
      data: { price: dto.price },
    });
    if (count === 0) throw new NotFoundException(NOT_FOUND);

    return this.findOne(id);
  }

  discontinue(id: string) {
    return this.changeStatus(id, 'ATIVO', 'INATIVO', ALREADY_INACTIVE);
  }

  reactivate(id: string) {
    return this.changeStatus(id, 'INATIVO', 'ATIVO', ALREADY_ACTIVE);
  }

  private async changeStatus(
    id: string,
    from: ProductStatus,
    to: ProductStatus,
    alreadyMessage: string,
  ) {
    const { count } = await this.prisma.product.updateMany({
      where: { ...NOT_DELETED, id, status: from },
      data: { status: to },
    });

    if (count === 0) {
      const product = await this.prisma.product.findFirst({
        where: { ...NOT_DELETED, id },
        select: { id: true },
      });
      if (!product) throw new NotFoundException(NOT_FOUND);
      throw new ConflictException(alreadyMessage);
    }

    return this.findOne(id);
  }

  async remove(id: string) {
    const { count } = await this.prisma.product.updateMany({
      where: { ...NOT_DELETED, id },
      data: { deletedAt: new Date() },
    });
    if (count === 0) throw new NotFoundException(NOT_FOUND);
  }
}
