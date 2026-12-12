import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CheckZoneDto, CreateAddressDto, UpdateAddressDto } from './delivery.dto.js';
import {
  haversineDistanceKm,
  isValidCoordinatePair,
  isValidIndianPincode,
} from './haversine.utils.js';

@Injectable()
export class DeliveryService {
  constructor(private readonly prisma: PrismaService) {}

  async getDeliverySettings() {
    return this.prisma.restaurantDeliverySettings.upsert({
      where: { id: 'default' },
      create: {
        id: 'default',
        restaurantLat: 11.9328,
        restaurantLng: 79.8315,
        maxRadiusKm: 7,
      },
      update: {},
    });
  }

  evaluateZone(
    settings: Awaited<ReturnType<DeliveryService['getDeliverySettings']>>,
    params: {
      latitude?: number | null;
      longitude?: number | null;
      postalCode?: string | null;
      subtotalPaise?: number;
    },
  ) {
    if (!settings.onlineOrderingEnabled) {
      return {
        serviceable: false,
        distanceKm: null,
        maxRadiusKm: settings.maxRadiusKm,
        deliveryFeePaise: 0,
        packagingChargePaise: settings.packagingChargePaise,
        minOrderPaise: settings.minOrderPaise,
        freeDeliveryThresholdPaise: settings.freeDeliveryThresholdPaise,
        onlineOrderingEnabled: false,
        busyMode: settings.busyMode,
        reason: 'Online delivery is temporarily paused by the restaurant.',
      };
    }

    if (params.postalCode && !isValidIndianPincode(params.postalCode)) {
      return {
        serviceable: false,
        distanceKm: null,
        maxRadiusKm: settings.maxRadiusKm,
        deliveryFeePaise: 0,
        packagingChargePaise: settings.packagingChargePaise,
        minOrderPaise: settings.minOrderPaise,
        freeDeliveryThresholdPaise: settings.freeDeliveryThresholdPaise,
        onlineOrderingEnabled: true,
        busyMode: settings.busyMode,
        reason: 'Please enter a valid 6-digit Indian pincode.',
      };
    }

    let distanceKm: number | null = null;
    if (isValidCoordinatePair(params.latitude, params.longitude)) {
      distanceKm = haversineDistanceKm(
        settings.restaurantLat,
        settings.restaurantLng,
        params.latitude!,
        params.longitude!,
      );
      if (distanceKm > settings.maxRadiusKm) {
        return {
          serviceable: false,
          distanceKm,
          maxRadiusKm: settings.maxRadiusKm,
          deliveryFeePaise: 0,
          packagingChargePaise: settings.packagingChargePaise,
          minOrderPaise: settings.minOrderPaise,
          freeDeliveryThresholdPaise: settings.freeDeliveryThresholdPaise,
          onlineOrderingEnabled: true,
          busyMode: settings.busyMode,
          reason: `This location is ${distanceKm.toFixed(1)} km away (maximum delivery radius is ${settings.maxRadiusKm} km).`,
        };
      }
    } else if (!params.postalCode) {
      return {
        serviceable: false,
        distanceKm: null,
        maxRadiusKm: settings.maxRadiusKm,
        deliveryFeePaise: 0,
        packagingChargePaise: settings.packagingChargePaise,
        minOrderPaise: settings.minOrderPaise,
        freeDeliveryThresholdPaise: settings.freeDeliveryThresholdPaise,
        onlineOrderingEnabled: true,
        busyMode: settings.busyMode,
        reason: 'Provide delivery coordinates or a valid pincode to check delivery availability.',
      };
    }

    const subtotal = params.subtotalPaise ?? 0;
    const isFree =
      settings.freeDeliveryThresholdPaise > 0 && subtotal >= settings.freeDeliveryThresholdPaise;
    const deliveryFeePaise = isFree ? 0 : settings.deliveryFeePaise;

    return {
      serviceable: true,
      distanceKm,
      maxRadiusKm: settings.maxRadiusKm,
      deliveryFeePaise,
      packagingChargePaise: settings.packagingChargePaise,
      minOrderPaise: settings.minOrderPaise,
      freeDeliveryThresholdPaise: settings.freeDeliveryThresholdPaise,
      onlineOrderingEnabled: true,
      busyMode: settings.busyMode,
      reason: null,
    };
  }

  async checkZone(dto: CheckZoneDto, userId?: string) {
    const settings = await this.getDeliverySettings();
    if (dto.addressId) {
      const address = await this.prisma.userAddress.findUnique({ where: { id: dto.addressId } });
      if (!address) throw new NotFoundException('Saved address not found.');
      if (userId && address.userId !== userId) {
        throw new ForbiddenException('You do not have access to this address.');
      }
      return this.evaluateZone(settings, {
        latitude: address.latitude,
        longitude: address.longitude,
        postalCode: address.postalCode,
        subtotalPaise: dto.subtotalPaise,
      });
    }
    return this.evaluateZone(settings, {
      latitude: dto.latitude,
      longitude: dto.longitude,
      postalCode: dto.postalCode,
      subtotalPaise: dto.subtotalPaise,
    });
  }

  async listAddresses(userId: string) {
    const [addresses, settings] = await Promise.all([
      this.prisma.userAddress.findMany({
        where: { userId },
        orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }],
      }),
      this.getDeliverySettings(),
    ]);

    return addresses.map((addr) => {
      const zone = this.evaluateZone(settings, {
        latitude: addr.latitude,
        longitude: addr.longitude,
        postalCode: addr.postalCode,
      });
      return {
        ...addr,
        distanceKm: zone.distanceKm,
        isServiceable: zone.serviceable,
        unserviceableReason: zone.reason,
      };
    });
  }

  async createAddress(userId: string, dto: CreateAddressDto) {
    if (
      (dto.latitude !== undefined || dto.longitude !== undefined) &&
      !isValidCoordinatePair(dto.latitude, dto.longitude)
    ) {
      throw new BadRequestException('Invalid latitude or longitude coordinates.');
    }

    const existingCount = await this.prisma.userAddress.count({ where: { userId } });
    const shouldBeDefault = dto.isDefault === true || existingCount === 0;

    const created = await this.prisma.$transaction(async (tx) => {
      if (shouldBeDefault) {
        await tx.userAddress.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }
      return tx.userAddress.create({
        data: {
          userId,
          label: dto.label ?? 'HOME',
          recipient: dto.recipient.trim(),
          phone: dto.phone.trim(),
          line1: dto.line1.trim(),
          line2: dto.line2?.trim() || null,
          landmark: dto.landmark?.trim() || null,
          city: dto.city.trim(),
          state: dto.state.trim(),
          postalCode: dto.postalCode.trim(),
          latitude: dto.latitude ?? null,
          longitude: dto.longitude ?? null,
          isDefault: shouldBeDefault,
        },
      });
    });

    const settings = await this.getDeliverySettings();
    const zone = this.evaluateZone(settings, {
      latitude: created.latitude,
      longitude: created.longitude,
      postalCode: created.postalCode,
    });

    return {
      ...created,
      distanceKm: zone.distanceKm,
      isServiceable: zone.serviceable,
      unserviceableReason: zone.reason,
    };
  }

  async updateAddress(userId: string, addressId: string, dto: UpdateAddressDto) {
    const existing = await this.prisma.userAddress.findUnique({ where: { id: addressId } });
    if (!existing) throw new NotFoundException('Address not found.');
    if (existing.userId !== userId) {
      throw new ForbiddenException('You can only edit your own saved addresses.');
    }

    const nextLat = dto.latitude !== undefined ? dto.latitude : existing.latitude;
    const nextLng = dto.longitude !== undefined ? dto.longitude : existing.longitude;
    if (
      (dto.latitude !== undefined || dto.longitude !== undefined) &&
      !isValidCoordinatePair(nextLat, nextLng)
    ) {
      throw new BadRequestException('Invalid latitude or longitude coordinates.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.isDefault === true) {
        await tx.userAddress.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }
      return tx.userAddress.update({
        where: { id: addressId },
        data: {
          ...(dto.label !== undefined ? { label: dto.label } : {}),
          ...(dto.recipient !== undefined ? { recipient: dto.recipient.trim() } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
          ...(dto.line1 !== undefined ? { line1: dto.line1.trim() } : {}),
          ...(dto.line2 !== undefined ? { line2: dto.line2?.trim() || null } : {}),
          ...(dto.landmark !== undefined ? { landmark: dto.landmark?.trim() || null } : {}),
          ...(dto.city !== undefined ? { city: dto.city.trim() } : {}),
          ...(dto.state !== undefined ? { state: dto.state.trim() } : {}),
          ...(dto.postalCode !== undefined ? { postalCode: dto.postalCode.trim() } : {}),
          ...(dto.latitude !== undefined ? { latitude: dto.latitude } : {}),
          ...(dto.longitude !== undefined ? { longitude: dto.longitude } : {}),
          ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
        },
      });
    });

    const settings = await this.getDeliverySettings();
    const zone = this.evaluateZone(settings, {
      latitude: updated.latitude,
      longitude: updated.longitude,
      postalCode: updated.postalCode,
    });

    return {
      ...updated,
      distanceKm: zone.distanceKm,
      isServiceable: zone.serviceable,
      unserviceableReason: zone.reason,
    };
  }

  async setDefaultAddress(userId: string, addressId: string) {
    const existing = await this.prisma.userAddress.findUnique({ where: { id: addressId } });
    if (!existing) throw new NotFoundException('Address not found.');
    if (existing.userId !== userId) {
      throw new ForbiddenException('You can only update your own saved addresses.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.userAddress.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
      return tx.userAddress.update({
        where: { id: addressId },
        data: { isDefault: true },
      });
    });

    return updated;
  }

  async deleteAddress(userId: string, addressId: string) {
    const existing = await this.prisma.userAddress.findUnique({ where: { id: addressId } });
    if (!existing) throw new NotFoundException('Address not found.');
    if (existing.userId !== userId) {
      throw new ForbiddenException('You can only delete your own saved addresses.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.userAddress.delete({ where: { id: addressId } });
      if (existing.isDefault) {
        const next = await tx.userAddress.findFirst({
          where: { userId },
          orderBy: { updatedAt: 'desc' },
        });
        if (next) {
          await tx.userAddress.update({
            where: { id: next.id },
            data: { isDefault: true },
          });
        }
      }
    });

    return { deleted: true, id: addressId };
  }
}
