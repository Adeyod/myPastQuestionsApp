import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { Types } from 'mongoose';
import { JwtUser } from '../../../common/types/jwt-user.type';
import { AcademicPeriodsService } from '../../academic-periods/academic-periods.service';
import { AcademicSessionsService } from '../../academic-sessions/academic-sessions.service';
import { SchoolDocument } from '../../schools/schemas/schools.schema';
import {
  SchoolAccessPinStatus,
  SchoolEntitlementStatus,
  SchoolPaymentPurchaseType,
  SchoolPaymentStatus,
} from '../enums/school-payment.enum';
import { SchoolAccessEntitlementRepository } from '../repositories/school-access-entitlement.repository';
import { SchoolAccessPinRepository } from '../repositories/school-access-pin.repository';
import { SchoolPaymentRepository } from '../repositories/school-payment.repository';
import { SchoolSeatAllocationRepository } from '../repositories/school-seat-allocation.repository';

@Injectable()
export class SchoolAccessPinService {
  constructor(
    private readonly pinRepository: SchoolAccessPinRepository,
    private readonly paymentRepository: SchoolPaymentRepository,
    private readonly schoolSeatAllocationRepository: SchoolSeatAllocationRepository,

    private readonly schoolAccessEntitlementRepository: SchoolAccessEntitlementRepository,
    private readonly academicSessionsService: AcademicSessionsService,
    private readonly academicPeriodsService: AcademicPeriodsService,
  ) {}

  private hashPin(pin: string) {
    return createHash('sha256').update(pin).digest('hex');
  }

  private generatePin() {
    return randomBytes(6).toString('hex').toUpperCase();
  }

  async issuePinForConfirmedPayment(paymentId: string, schoolId: string) {
    const payId = new Types.ObjectId(paymentId);
    const school = new Types.ObjectId(schoolId);

    const payment = await this.paymentRepository.findSchoolPaymentById(
      payId,
      school,
    );

    if (!payment) {
      throw new NotFoundException({
        message: 'Payment request not found.',
        success: false,
        status: 404,
      });
    }

    if (payment.status !== SchoolPaymentStatus.CONFIRMED) {
      throw new BadRequestException({
        message: 'PIN can only be generated for a confirmed payment.',
        success: false,
        status: 400,
      });
    }

    if (payment.purchaseType !== SchoolPaymentPurchaseType.SCHOOL_ACCESS) {
      throw new BadRequestException({
        message: 'This payment is not a school access purchase.',
        success: false,
        status: 400,
      });
    }

    const existing = await this.pinRepository.findSchoolAccessPinByHash(
      school,
      `PAYMENT:${paymentId}`,
    );

    if (existing) {
      throw new BadRequestException({
        message: 'An access PIN has already been issued.',
        success: false,
        status: 400,
      });
    }

    const plainPin = this.generatePin();

    await this.pinRepository.createSchoolAccessPin({
      schoolPaymentId: payment._id,
      schoolId: payment.schoolId,
      pinHash: this.hashPin(plainPin),
      academicSessionId: payment.academicSessionId,
      academicPeriodId: payment.academicPeriodId,
      seatsPurchased: payment.quantity,
      status: SchoolAccessPinStatus.ISSUED,
    });

    return { pin: plainPin };
  }

  async redeemPin(school: SchoolDocument, user: JwtUser, pin: string) {
    const pinHash = this.hashPin(pin);

    const schoolId = school._id;
    const userId = new Types.ObjectId(user.sub.toString());

    const pinRecord = await this.pinRepository.redeemSchoolAccessPin(
      pinHash,
      schoolId,
      userId,
    );

    if (!pinRecord) {
      throw new BadRequestException({
        message: 'Invalid, expired, or already redeemed PIN.',
        success: false,
        status: 400,
      });
    }

    const session = await this.academicSessionsService.getAcademicSessionById(
      school._id.toString(),
      pinRecord.academicSessionId.toString(),
    );

    let startsAt = session.startDate;
    let endsAt = session.endDate;

    if (pinRecord.academicPeriodId) {
      const period = await this.academicPeriodsService.findAcademicPeriodById(
        school._id.toString(),
        pinRecord.academicSessionId.toString(),
        pinRecord.academicPeriodId.toString(),
      );

      startsAt = period.startDate;
      endsAt = period.endDate;
    }

    const entitlement =
      await this.schoolAccessEntitlementRepository.createSchoolAccessEntitlement(
        {
          schoolId: new Types.ObjectId(schoolId),
          schoolPaymentId: pinRecord.schoolPaymentId,
          academicSessionId: pinRecord.academicSessionId,
          academicPeriodId: pinRecord.academicPeriodId,
          seatsPurchased: pinRecord.seatsPurchased,
          seatsConsumed: 0,
          startsAt,
          endsAt,
          status: SchoolEntitlementStatus.ACTIVE,
        },
      );

    return {
      message: 'School access activated successfully.',
      entitlement,
    };
  }

  async allocateStudentSeat(
    schoolId: string,
    membershipId: string,
    userId: string,
    academicSessionId: string,
    academicPeriodId?: string,
  ) {
    const now = new Date();

    const accPeriod = academicPeriodId
      ? new Types.ObjectId(academicPeriodId)
      : undefined;
    const entitlement =
      await this.schoolAccessEntitlementRepository.findSchoolAccessEntitlement(
        new Types.ObjectId(schoolId),
        new Types.ObjectId(academicSessionId),
        accPeriod,
      );

    if (!entitlement) {
      throw new BadRequestException({
        message: 'No active school entitlement with available seats was found.',
        success: false,
        status: 400,
      });
    }

    const existing =
      await this.schoolSeatAllocationRepository.findSchoolSeatAllocation(
        entitlement._id,
        new Types.ObjectId(membershipId),
      );

    if (existing) {
      return existing;
    }

    const updated =
      await this.schoolAccessEntitlementRepository.findSchoolAccessEntitlementAndUpdate(
        entitlement,
      );

    if (!updated) {
      throw new BadRequestException({
        message: 'No student seats are available.',
        success: false,
        status: 400,
      });
    }

    try {
      return await this.schoolSeatAllocationRepository.createSchoolSeat({
        entitlementId: entitlement._id,
        schoolId: new Types.ObjectId(schoolId),
        studentMembershipId: new Types.ObjectId(membershipId),
        studentUserId: new Types.ObjectId(userId),
      });
    } catch (error) {
      const allocation =
        await this.schoolSeatAllocationRepository.findSchoolSeatAllocation(
          entitlement._id,
          new Types.ObjectId(membershipId),
        );

      if (allocation) {
        return allocation;
      }

      await this.schoolAccessEntitlementRepository.findSchoolAccessEntitlementAndDecreaseSeatConsumed(
        updated._id,
      );

      throw error;
    }
  }

  async getSchoolPins(schoolId: string) {
    if (!Types.ObjectId.isValid(schoolId)) {
      throw new BadRequestException({
        message: 'Invalid school ID',
        success: false,
        status: 400,
      });
    }

    const pins = await this.pinRepository.findSchoolAccessPinsBySchool(
      new Types.ObjectId(schoolId),
    );

    return {
      message: 'School access PINs retrieved successfully',
      total: pins.length,
      pins,
    };
  }
}
