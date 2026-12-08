import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { NOT_DELETED, PrismaService } from '../prisma/prisma.service';
import {
  INSTALLMENT_OPTIONS,
  MAX_RATE_PERCENT,
  MIN_RATE_PERCENT,
  SettingsService,
} from '../settings/settings.service';
import { priceItem } from '../negotiations/negotiation-item-pricing';
import {
  fromCents,
  negotiationItemsSelect,
  toItemResponse,
} from '../negotiations/negotiation-item-response';
import { frozenAmountDue } from '../used-devices/amount-due';
import {
  assertAmountDueNotNegative,
  assertNoPendingTradeIn,
  findTradeIns,
} from '../used-devices/trade-in-guard';
import { IssueQuotationDto } from './dto/issue-quotation.dto';
import {
  splitInstallments,
  totalWithInterestCents,
} from './installment-pricing';
import { storeToday } from '../common/store-time';

const MAX_VALIDITY_AHEAD_DAYS = 90;

const toDate = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`);

const toIsoDate = (date: Date) => date.toISOString().slice(0, 10);

const addDays = (isoDate: string, days: number) => {
  const date = toDate(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  return toIsoDate(date);
};

const isRealDate = (isoDate: string) => {
  const date = toDate(isoDate);
  return !Number.isNaN(date.getTime()) && toIsoDate(date) === isoDate;
};

const toBrazilianDate = (isoDate: string) =>
  isoDate.split('-').reverse().join('/');

const toCents = (value: number) => Math.round(value * 100);

const quotationSelect = {
  id: true,
  negotiationId: true,
  code: true,
  totalValue: true,
  installments: true,
  ratePercent: true,
  totalWithInterest: true,
  validUntil: true,
  createdAt: true,
  author: { select: { id: true, name: true } },
} satisfies Prisma.QuotationSelect;

type QuotationRow = Prisma.QuotationGetPayload<{
  select: typeof quotationSelect;
}>;

const quotationWithItemsSelect = {
  ...quotationSelect,
  items: {
    select: negotiationItemsSelect.select,
    orderBy: { id: 'asc' },
  },
  tradeIns: {
    select: {
      id: true,
      usedDeviceId: true,
      model: true,
      serialNumber: true,
      tradeInValue: true,
    },
    orderBy: { id: 'asc' },
  },
} satisfies Prisma.QuotationSelect;

type QuotationWithItemsRow = Prisma.QuotationGetPayload<{
  select: typeof quotationWithItemsSelect;
}>;

const quotationDetailSelect = {
  ...quotationWithItemsSelect,
  negotiation: {
    select: {
      client: { select: { id: true, name: true, anonymizedAt: true } },
      vendedor: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.QuotationSelect;

@Injectable()
export class QuotationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  private toResponse(quotation: QuotationRow) {
    const totalWithInterest = Number(quotation.totalWithInterest);
    const { installmentCents, firstInstallmentCents } = splitInstallments(
      toCents(totalWithInterest),
      quotation.installments,
    );
    const validUntil = toIsoDate(quotation.validUntil);
    return {
      id: quotation.id,
      negotiationId: quotation.negotiationId,
      code: quotation.code,
      totalValue: Number(quotation.totalValue),
      installments: quotation.installments,
      ratePercent: Number(quotation.ratePercent),
      totalWithInterest,
      installmentValue: fromCents(installmentCents),
      firstInstallmentValue: fromCents(firstInstallmentCents),
      validUntil,
      expired: validUntil < storeToday(),
      createdAt: quotation.createdAt,
      author: quotation.author,
    };
  }

  private toResponseWithItems(quotation: QuotationWithItemsRow) {
    const { items, tradeIns, ...rest } = quotation;
    const { tradeInTotalCents, amountDueCents } = frozenAmountDue(
      rest.totalValue,
      tradeIns.map((tradeIn) => tradeIn.tradeInValue),
    );
    return {
      ...this.toResponse(rest),
      tradeInTotal: fromCents(tradeInTotalCents),
      amountDue: fromCents(amountDueCents),
      items: items.map(toItemResponse),
      tradeIns: tradeIns.map((tradeIn) => ({
        ...tradeIn,
        tradeInValue: Number(tradeIn.tradeInValue),
      })),
    };
  }

  private async ensureNegotiationExists(
    id: number,
    client: Prisma.TransactionClient = this.prisma,
  ) {
    const negotiation = await client.negotiation.findFirst({
      where: { ...NOT_DELETED, id },
      select: { id: true, status: true },
    });
    if (!negotiation) throw new NotFoundException('Negociação não encontrada');
    return negotiation;
  }

  private async resolveTradeInsForIssue(
    tx: Prisma.TransactionClient,
    negotiationId: number,
    cashCents: number,
  ) {
    const devices = await findTradeIns(tx, negotiationId);
    assertNoPendingTradeIn(devices, 'emitir o orçamento');
    const { amountDueCents } = assertAmountDueNotNegative(
      fromCents(cashCents),
      devices,
      'emitir o orçamento',
    );

    const evaluatedDevices = devices.flatMap((device) =>
      device.evaluationStatus === 'AVALIADO' && device.estimatedValue !== null
        ? [{ ...device, estimatedValue: device.estimatedValue }]
        : [],
    );
    return { amountDueCents, evaluatedDevices };
  }

  private assertValidPayload(dto: IssueQuotationDto) {
    if (
      !Number.isInteger(dto.installments) ||
      dto.installments < 1 ||
      dto.installments > INSTALLMENT_OPTIONS
    ) {
      throw new BadRequestException(
        `O parcelamento deve ser de 1x a ${INSTALLMENT_OPTIONS}x`,
      );
    }
    if (
      dto.ratePercent !== undefined &&
      (dto.ratePercent < MIN_RATE_PERCENT || dto.ratePercent > MAX_RATE_PERCENT)
    ) {
      throw new BadRequestException(
        `A taxa deve ser de ${MIN_RATE_PERCENT} a ${MAX_RATE_PERCENT}%`,
      );
    }
    if (dto.validUntil !== undefined) {
      const today = storeToday();
      const earliest = addDays(today, 1);
      const latest = addDays(today, MAX_VALIDITY_AHEAD_DAYS);
      if (
        !isRealDate(dto.validUntil) ||
        dto.validUntil < earliest ||
        dto.validUntil > latest
      ) {
        throw new BadRequestException(
          `A validade deve ser de ${toBrazilianDate(earliest)} a ${toBrazilianDate(latest)}`,
        );
      }
    }
  }

  async issue(negotiationId: number, dto: IssueQuotationDto, authorId: number) {
    this.assertValidPayload(dto);

    const settings = await this.settings.find();
    const ratePercent =
      dto.ratePercent ??
      settings.installmentRates.find(
        (rate) => rate.installments === dto.installments,
      )?.ratePercent ??
      0;
    const validUntil =
      dto.validUntil ??
      addDays(storeToday(), settings.company.defaultValidityDays);

    const quotation = await this.prisma.$transaction(async (tx) => {
      const negotiation = await this.ensureNegotiationExists(negotiationId, tx);
      if (negotiation.status !== 'ABERTA') {
        throw new ConflictException(
          'Só é possível emitir orçamento de uma negociação em aberto',
        );
      }

      const items = await tx.negotiationItem.findMany({
        where: { ...NOT_DELETED, negotiationId },
        select: {
          productId: true,
          quantity: true,
          unitPrice: true,
          discountType: true,
          discountValue: true,
        },
        orderBy: { id: 'asc' },
      });
      if (items.length === 0) {
        throw new ConflictException(
          'Adicione ao menos um item à negociação antes de emitir o orçamento',
        );
      }

      const cashCents = items.reduce(
        (total, item) => total + priceItem(item).subtotalCents,
        0,
      );
      const { amountDueCents, evaluatedDevices } =
        await this.resolveTradeInsForIssue(tx, negotiationId, cashCents);
      const totalCents = totalWithInterestCents(
        amountDueCents,
        toCents(ratePercent),
      );

      const { id } = await tx.quotation.create({
        data: {
          negotiationId,
          code: '',
          totalValue: fromCents(cashCents),
          installments: dto.installments,
          ratePercent,
          totalWithInterest: fromCents(totalCents),
          validUntil: toDate(validUntil),
          authorId,
          items: {
            create: items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              discountType: item.discountType,
              discountValue: item.discountValue,
            })),
          },
          tradeIns: {
            create: evaluatedDevices.map((device) => ({
              usedDeviceId: device.id,
              model: device.model,
              serialNumber: device.serialNumber,
              tradeInValue: device.estimatedValue,
            })),
          },
        },
        select: { id: true },
      });

      return tx.quotation.update({
        where: { id },
        data: { code: `ORC-${id}` },
        select: quotationWithItemsSelect,
      });
    });

    return this.toResponseWithItems(quotation);
  }

  async findOne(id: number) {
    const quotation = await this.prisma.quotation.findFirst({
      where: { id, negotiation: NOT_DELETED },
      select: quotationDetailSelect,
    });
    if (!quotation) throw new NotFoundException('Orçamento não encontrado');

    const { negotiation, ...rest } = quotation;
    return {
      ...this.toResponseWithItems(rest),
      client: {
        id: negotiation.client.id,
        name: negotiation.client.name,
        anonymized: negotiation.client.anonymizedAt !== null,
      },
      seller: negotiation.vendedor,
    };
  }

  async findByNegotiation(negotiationId: number) {
    await this.ensureNegotiationExists(negotiationId);

    const quotations = await this.prisma.quotation.findMany({
      where: { negotiationId },
      select: quotationSelect,
      orderBy: { id: 'desc' },
    });

    return quotations.map((quotation) => this.toResponse(quotation));
  }
}
