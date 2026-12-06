import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import {
  SchoolEntitlementStatus,
  SchoolPaymentPayerType,
  SchoolPaymentPurchaseType,
  SchoolPaymentStatus,
} from '../enums/school-payment.enum';
import { SchoolAccessEntitlementRepository } from '../repositories/school-access-entitlement.repository';
import { SchoolPaymentDocument } from '../schemas/school-payment.schema';

@Injectable()
export class SchoolAccessEntitlementService {
  constructor(
    private readonly schoolAccessEntitlementRepository: SchoolAccessEntitlementRepository,
  ) {}

  async createEntitlementForConfirmedPayment(payment: SchoolPaymentDocument) {
    if (payment.status !== SchoolPaymentStatus.CONFIRMED) {
      throw new BadRequestException({
        message: 'Only confirmed payments can activate a school subscription.',
        success: false,
        status: 400,
      });
    }

    if (payment.payerType !== SchoolPaymentPayerType.SCHOOL) {
      throw new BadRequestException({
        message: 'Only school payments can activate a school subscription.',
        success: false,
        status: 400,
      });
    }

    if (payment.purchaseType !== SchoolPaymentPurchaseType.SCHOOL_ACCESS) {
      throw new BadRequestException({
        message: 'This payment is not a school subscription payment.',
        success: false,
        status: 400,
      });
    }

    if (!payment.schoolId || !payment.quantity) {
      throw new BadRequestException({
        message: 'Invalid school subscription payment details.',
        success: false,
        status: 400,
      });
    }

    const now = new Date();

    const latestEntitlement =
      await this.schoolAccessEntitlementRepository.findLatestSchoolSubscription(
        payment.schoolId,
      );

    // If the existing subscription has not expired,
    // the new subscription starts when it expires.
    // Otherwise, the new subscription starts now.
    const startsAt =
      latestEntitlement && latestEntitlement.endsAt > now
        ? new Date(latestEntitlement.endsAt)
        : now;

    // Add one calendar year, not a fixed 365 days.
    const endsAt = new Date(startsAt);
    endsAt.setFullYear(endsAt.getFullYear() + 1);

    return await this.schoolAccessEntitlementRepository.createSchoolAccessEntitlement(
      {
        schoolId: payment.schoolId,
        schoolPaymentId: payment._id,
        seatsPurchased: payment.quantity,
        seatsConsumed: 0,
        startsAt,
        endsAt,
        status: SchoolEntitlementStatus.ACTIVE,
      },
    );
  }

  async findActiveSchoolSubscription(schoolId: Types.ObjectId) {
    const response =
      await this.schoolAccessEntitlementRepository.findActiveSchoolSubscription(
        schoolId,
      );

    if (!response) {
      throw new NotFoundException({
        message: 'No active school subscription currently.',
        success: false,
        status: 404,
      });
    }

    return response;
  }

  async findSchoolSubscriptionWithAvailableSeats(schoolId: Types.ObjectId) {
    const response =
      await this.schoolAccessEntitlementRepository.findSchoolSubscriptionWithAvailableSeats(
        schoolId,
      );

    if (!response) {
      throw new NotFoundException({
        message: 'There is no school subscription with available seat.',
        success: false,
        status: 404,
      });
    }

    return response;
  }
}
