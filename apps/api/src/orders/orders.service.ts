import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { NOT_DELETED, PrismaService } from '../prisma/prisma.service';
import {
  fromCents,
  negotiationItemsSelect,
  toItemResponse,
} from '../negotiations/negotiation-item-response';
import { amountDue, tradeInValueCents } from '../used-devices/amount-due';

const orderSelect = {
  id: true,
  code: true,
  status: true,
  paymentMethod: true,
  totalValue: true,
  statusChangedAt: true,
  negotiation: {
    select: {
      id: true,
      notes: true,
      client: {
        select: { id: true, name: true, status: true, anonymizedAt: true },
      },
      vendedor: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.OrderSelect;

type OrderRow = Prisma.OrderGetPayload<{ select: typeof orderSelect }>;

const orderDetailSelect = {
  ...orderSelect,
  negotiation: {
    select: {
      ...orderSelect.negotiation.select,
      items: negotiationItemsSelect,
      usedDevices: {
        where: NOT_DELETED,
        select: {
          id: true,
          model: true,
          serialNumber: true,
          evaluationStatus: true,
          estimatedValue: true,
        },
        orderBy: { id: 'asc' },
      },
    },
  },
} satisfies Prisma.OrderSelect;

type OrderDetailRow = Prisma.OrderGetPayload<{
  select: typeof orderDetailSelect;
}>;

const QUEUE_PRIORITY: Record<string, number> = {
  EM_NEGOCIACAO: 0,
  COMPRA_APROVADA: 1,
  DESISTENCIA: 2,
};
const QUEUE_LAST = Number.MAX_SAFE_INTEGER;

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  private toResponse(order: OrderRow) {
    const { negotiation, ...rest } = order;
    return {
      ...rest,
      totalValue: Number(order.totalValue),
      negotiationId: negotiation.id,
      notes: negotiation.notes,
      client: negotiation.client,
      vendedor: negotiation.vendedor,
    };
  }

  private toDetailResponse(order: OrderDetailRow) {
    const {
      negotiation: { items, usedDevices, ...negotiation },
      ...rest
    } = order;
    const balance = amountDue(order.totalValue, usedDevices);
    return {
      ...this.toResponse({ ...rest, negotiation }),
      items: items.map(toItemResponse),
      tradeIns: usedDevices
        .filter((device) => device.evaluationStatus === 'AVALIADO')
        .map((device) => ({
          id: device.id,
          model: device.model,
          serialNumber: device.serialNumber,
          tradeInValue: fromCents(tradeInValueCents(device)),
        })),
      tradeInTotal: fromCents(balance.tradeInTotalCents),
      amountDue: fromCents(balance.amountDueCents),
    };
  }

  private async ensureExists(id: number) {
    const order = await this.prisma.order.findFirst({
      where: { ...NOT_DELETED, id },
      select: orderSelect,
    });
    if (!order) throw new NotFoundException('Pedido não encontrado');
    return order;
  }

  async findAll() {
    const orders = await this.prisma.order.findMany({
      where: { ...NOT_DELETED },
      select: orderSelect,
    });

    return orders
      .sort((a, b) => {
        const byQueue =
          (QUEUE_PRIORITY[a.status] ?? QUEUE_LAST) -
          (QUEUE_PRIORITY[b.status] ?? QUEUE_LAST);
        if (byQueue !== 0) return byQueue;
        return a.statusChangedAt.getTime() - b.statusChangedAt.getTime();
      })
      .map((order) => this.toResponse(order));
  }

  async findOne(id: number) {
    const order = await this.prisma.order.findFirst({
      where: { ...NOT_DELETED, id },
      select: orderDetailSelect,
    });
    if (!order) throw new NotFoundException('Pedido não encontrado');
    return this.toDetailResponse(order);
  }

  async markAsPaid(id: number) {
    const order = await this.ensureExists(id);

    if (order.status !== 'EM_NEGOCIACAO') {
      throw new ConflictException(
        'Só é possível aprovar um pedido aguardando pagamento',
      );
    }

    const updated = await this.prisma.order.update({
      where: { id },
      data: { status: 'COMPRA_APROVADA', statusChangedAt: new Date() },
      select: orderSelect,
    });

    return this.toResponse(updated);
  }
}
