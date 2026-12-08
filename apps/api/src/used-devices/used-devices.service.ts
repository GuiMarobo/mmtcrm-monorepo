import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { NOT_DELETED, PrismaService } from '../prisma/prisma.service';
import { CreateUsedDeviceDto } from './dto/create-used-device.dto';
import { UpdateUsedDeviceDto } from './dto/update-used-device.dto';
import { EvaluateUsedDeviceDto } from './dto/evaluate-used-device.dto';
import { RefuseUsedDeviceDto } from './dto/refuse-used-device.dto';
import {
  ListUsedDevicesQueryDto,
  UsedDeviceQueueFilter,
} from './dto/list-used-devices-query.dto';
import { fromCents } from '../negotiations/negotiation-item-response';
import { amountDue } from './amount-due';
import { currentStoreMonth } from '../common/store-time';

export const normalizeSerialNumber = (serialNumber: string) =>
  serialNumber.trim().toUpperCase();

const IMEI_PATTERN = /^\d{15}$/;

const LIVE_DEVICE = {
  ...NOT_DELETED,
  negotiation: NOT_DELETED,
} satisfies Prisma.UsedDeviceWhereInput;

const usedDeviceSelect = {
  id: true,
  negotiationId: true,
  model: true,
  serialNumber: true,
  imei: true,
  evaluationStatus: true,
  condition: true,
  estimatedValue: true,
  report: true,
  icloudUnlocked: true,
  evaluatedAt: true,
  createdAt: true,
  evaluator: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } },
} satisfies Prisma.UsedDeviceSelect;

type UsedDeviceRow = Prisma.UsedDeviceGetPayload<{
  select: typeof usedDeviceSelect;
}>;

const toResponse = (device: UsedDeviceRow) => ({
  id: device.id,
  negotiationId: device.negotiationId,
  model: device.model,
  serialNumber: device.serialNumber,
  imei: device.imei,
  evaluationStatus: device.evaluationStatus,
  condition: device.condition,
  estimatedValue:
    device.estimatedValue === null ? null : Number(device.estimatedValue),
  report: device.report,
  icloudUnlocked: device.icloudUnlocked,
  evaluatedAt: device.evaluatedAt,
  evaluator: device.evaluator,
  createdAt: device.createdAt,
  createdBy: device.createdBy,
});

const queueDeviceSelect = {
  ...usedDeviceSelect,
  negotiation: {
    select: {
      id: true,
      status: true,
      client: { select: { id: true, name: true } },
      vendedor: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.UsedDeviceSelect;

type QueueDeviceRow = Prisma.UsedDeviceGetPayload<{
  select: typeof queueDeviceSelect;
}>;

const toQueueResponse = ({ negotiation, ...device }: QueueDeviceRow) => ({
  ...toResponse(device),
  negotiation,
});

const serialHistorySelect = {
  id: true,
  createdAt: true,
  evaluatedAt: true,
  evaluationStatus: true,
  condition: true,
  estimatedValue: true,
} satisfies Prisma.UsedDeviceSelect;

const queueWhere = (
  status: UsedDeviceQueueFilter,
): Prisma.UsedDeviceWhereInput => {
  if (status === UsedDeviceQueueFilter.AGUARDANDO) {
    return {
      ...LIVE_DEVICE,
      evaluationStatus: 'AGUARDANDO',
      negotiation: { ...LIVE_DEVICE.negotiation, status: 'ABERTA' },
    };
  }
  if (status === UsedDeviceQueueFilter.TODOS) return LIVE_DEVICE;
  return { ...LIVE_DEVICE, evaluationStatus: status };
};

const OLDEST_FIRST = [
  { createdAt: 'asc' },
  { id: 'asc' },
] satisfies Prisma.UsedDeviceOrderByWithRelationInput[];

const NEWEST_FIRST = [
  { createdAt: 'desc' },
  { id: 'desc' },
] satisfies Prisma.UsedDeviceOrderByWithRelationInput[];

const optionalText = (value: string | null | undefined) =>
  value?.trim() || null;

const requiredText = (value: string, field: string) => {
  const trimmed = value.trim();
  if (!trimmed) throw new BadRequestException(`Informe ${field} do aparelho`);
  return trimmed;
};

const normalizeImei = (imei: string | null | undefined) => {
  const trimmed = imei?.trim();
  if (!trimmed) return null;
  if (!IMEI_PATTERN.test(trimmed)) {
    throw new BadRequestException('O IMEI deve ter 15 dígitos');
  }
  return trimmed;
};

const ensureOpen = (
  status: string,
  message = 'Só é possível alterar os aparelhos na troca de uma negociação em aberto',
) => {
  if (status !== 'ABERTA') throw new ConflictException(message);
};

@Injectable()
export class UsedDevicesService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensureNegotiationExists(
    id: number,
    client: Prisma.TransactionClient = this.prisma,
  ) {
    const negotiation = await client.negotiation.findFirst({
      where: { ...NOT_DELETED, id },
      select: { id: true, status: true, totalValue: true },
    });
    if (!negotiation) throw new NotFoundException('Negociação não encontrada');
    return negotiation;
  }

  private async ensureExists(id: number, client: Prisma.TransactionClient) {
    const device = await client.usedDevice.findFirst({
      where: { id, ...LIVE_DEVICE },
      select: {
        ...usedDeviceSelect,
        negotiation: { select: { status: true } },
      },
    });
    if (!device) throw new NotFoundException('Aparelho não encontrado');
    return device;
  }

  async create(
    negotiationId: number,
    dto: CreateUsedDeviceDto,
    createdById: number,
  ) {
    const model = requiredText(dto.model, 'o modelo');
    const serialNumber = normalizeSerialNumber(
      requiredText(dto.serialNumber, 'o número de série'),
    );
    const imei = normalizeImei(dto.imei);

    return this.prisma.$transaction(async (tx) => {
      const negotiation = await this.ensureNegotiationExists(negotiationId, tx);
      ensureOpen(negotiation.status);

      const serialSeenBefore = await tx.usedDevice.count({
        where: { ...LIVE_DEVICE, serialNumber },
      });

      const device = await tx.usedDevice.create({
        data: { negotiationId, model, serialNumber, imei, createdById },
        select: usedDeviceSelect,
      });

      return { ...toResponse(device), serialSeenBefore };
    });
  }

  async findByNegotiation(negotiationId: number) {
    const negotiation = await this.ensureNegotiationExists(negotiationId);

    const devices = await this.prisma.usedDevice.findMany({
      where: { ...NOT_DELETED, negotiationId },
      select: usedDeviceSelect,
      orderBy: { id: 'asc' },
    });

    const balance = amountDue(negotiation.totalValue, devices);
    return {
      devices: devices.map(toResponse),
      tradeInTotal: fromCents(balance.tradeInTotalCents),
      amountDue: fromCents(balance.amountDueCents),
    };
  }

  async update(id: number, dto: UpdateUsedDeviceDto) {
    const data: Prisma.UsedDeviceUpdateInput = {};
    if (dto.model != null) data.model = requiredText(dto.model, 'o modelo');
    if (dto.serialNumber != null) {
      data.serialNumber = normalizeSerialNumber(
        requiredText(dto.serialNumber, 'o número de série'),
      );
    }
    if (dto.imei !== undefined) data.imei = normalizeImei(dto.imei);

    const updated = await this.prisma.$transaction(async (tx) => {
      const device = await this.ensureExists(id, tx);
      ensureOpen(device.negotiation.status);
      if (device.evaluationStatus !== 'AGUARDANDO') {
        throw new ConflictException(
          'O aparelho já foi avaliado: só é possível corrigir os dados enquanto aguarda avaliação',
        );
      }
      return tx.usedDevice.update({
        where: { id },
        data,
        select: usedDeviceSelect,
      });
    });
    return toResponse(updated);
  }

  async remove(id: number) {
    const removed = await this.prisma.$transaction(async (tx) => {
      const device = await this.ensureExists(id, tx);
      ensureOpen(device.negotiation.status);
      return tx.usedDevice.update({
        where: { id },
        data: { deletedAt: new Date() },
        select: usedDeviceSelect,
      });
    });
    return toResponse(removed);
  }

  async findQueue(query: ListUsedDevicesQueryDto) {
    const status = query.status ?? UsedDeviceQueueFilter.AGUARDANDO;
    const devices = await this.prisma.usedDevice.findMany({
      where: queueWhere(status),
      select: queueDeviceSelect,
      orderBy:
        status === UsedDeviceQueueFilter.AGUARDANDO
          ? OLDEST_FIRST
          : NEWEST_FIRST,
    });
    return { devices: devices.map(toQueueResponse) };
  }

  async summary() {
    const [awaiting, received] = await Promise.all([
      this.prisma.usedDevice.count({
        where: queueWhere(UsedDeviceQueueFilter.AGUARDANDO),
      }),
      this.prisma.usedDevice.aggregate({
        where: {
          ...LIVE_DEVICE,
          evaluationStatus: 'AVALIADO',
          negotiation: {
            ...LIVE_DEVICE.negotiation,
            status: 'GANHA',
            closedAt: currentStoreMonth(),
          },
        },
        _count: true,
        _sum: { estimatedValue: true },
      }),
    ]);

    return {
      awaiting,
      receivedThisMonth: {
        count: received._count,
        value: Number(received._sum.estimatedValue ?? 0),
      },
    };
  }

  async findOne(id: number) {
    const device = await this.prisma.usedDevice.findFirst({
      where: { id, ...LIVE_DEVICE },
      select: queueDeviceSelect,
    });
    if (!device) throw new NotFoundException('Aparelho não encontrado');

    const history = await this.prisma.usedDevice.findMany({
      where: {
        ...LIVE_DEVICE,
        serialNumber: device.serialNumber,
        id: { not: id },
      },
      select: serialHistorySelect,
      orderBy: NEWEST_FIRST,
    });

    return {
      ...toQueueResponse(device),
      serialHistory: history.map((entry) => ({
        ...entry,
        estimatedValue:
          entry.estimatedValue === null ? null : Number(entry.estimatedValue),
      })),
    };
  }

  async evaluate(id: number, dto: EvaluateUsedDeviceDto, evaluatorId: number) {
    if (dto.icloudUnlocked !== true) {
      throw new BadRequestException(
        'Confirme que o iCloud está liberado. Com o iCloud bloqueado, recuse o aparelho',
      );
    }
    if (!(dto.estimatedValue > 0)) {
      throw new BadRequestException(
        'O valor estimado deve ser maior que zero. Aparelho sem valor é recusado',
      );
    }

    return this.recordEvaluation(id, {
      evaluationStatus: 'AVALIADO',
      condition: dto.condition,
      estimatedValue: dto.estimatedValue,
      report: optionalText(dto.report),
      icloudUnlocked: true,
      evaluatedAt: new Date(),
      evaluatorId,
    });
  }

  async refuse(id: number, dto: RefuseUsedDeviceDto, evaluatorId: number) {
    const report = optionalText(dto.report);
    if (!report) {
      throw new BadRequestException('Informe no laudo o motivo da recusa');
    }

    return this.recordEvaluation(id, {
      evaluationStatus: 'RECUSADO',
      condition: null,
      estimatedValue: null,
      report,
      icloudUnlocked: null,
      evaluatedAt: new Date(),
      evaluatorId,
    });
  }

  private async recordEvaluation(
    id: number,
    data: Prisma.UsedDeviceUncheckedUpdateInput,
  ) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const device = await this.ensureExists(id, tx);
      ensureOpen(
        device.negotiation.status,
        'Só é possível avaliar aparelhos de uma negociação em aberto. Reabra a negociação para alterar a avaliação',
      );
      return tx.usedDevice.update({
        where: { id },
        data,
        select: usedDeviceSelect,
      });
    });
    return toResponse(updated);
  }
}
