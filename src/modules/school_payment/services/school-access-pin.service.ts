import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'crypto';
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
import { SchoolAccessPinDocument } from '../schemas/school-access-pin.schema';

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
    if (
      !Types.ObjectId.isValid(paymentId) ||
      !Types.ObjectId.isValid(schoolId)
    ) {
      throw new BadRequestException({
        message: 'Invalid payment or school ID.',
        success: false,
        status: 400,
      });
    }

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

    const plainPin = this.generatePin();

    let pinRecord: SchoolAccessPinDocument;

    try {
      pinRecord = await this.pinRepository.createOrFindBySchoolPaymentId(
        payment._id,
        {
          schoolPaymentId: payment._id,
          schoolId: payment.schoolId,
          pinHash: this.hashPin(plainPin),
          encryptedPin: this.encryptPin(plainPin),
          seatsPurchased: payment.quantity,
          status: SchoolAccessPinStatus.ISSUED,
        },
      );
    } catch (error) {
      // Handle a concurrent upsert that wins the unique-index race.
      if (
        typeof error !== 'object' ||
        error === null ||
        !('code' in error) ||
        error.code !== 11000
      ) {
        throw error;
      }

      const existing = await this.pinRepository.findBySchoolPaymentId(
        payment._id,
      );

      if (!existing) {
        throw error;
      }

      pinRecord = existing;
    }

    if (!pinRecord.encryptedPin) {
      throw new Error(
        'The issued PIN cannot be recovered because its encrypted value is missing.',
      );
    }

    return {
      pin: this.decryptPin(pinRecord.encryptedPin),
    };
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

    const data = {
      schoolId: new Types.ObjectId(schoolId),
      schoolPaymentId: pinRecord.schoolPaymentId,
      seatsPurchased: pinRecord.seatsPurchased,
      seatsConsumed: 0,
      startsAt,
      endsAt,
      status: SchoolEntitlementStatus.ACTIVE,
    };

    const entitlement =
      await this.schoolAccessEntitlementRepository.createSchoolAccessEntitlement(
        data,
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
  ) {
    if (
      !Types.ObjectId.isValid(schoolId) ||
      !Types.ObjectId.isValid(membershipId) ||
      !Types.ObjectId.isValid(userId)
    ) {
      throw new BadRequestException({
        message: 'Invalid school, membership, or user ID.',
        success: false,
        status: 400,
      });
    }

    const now = new Date();

    const schoolObjectId = new Types.ObjectId(schoolId);
    const membershipObjectId = new Types.ObjectId(membershipId);
    const userObjectId = new Types.ObjectId(userId);

    const entitlement =
      await this.schoolAccessEntitlementRepository.findSchoolSubscriptionWithAvailableSeats(
        schoolObjectId,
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
        membershipObjectId,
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
        schoolId: schoolObjectId,
        studentMembershipId: membershipObjectId,
        studentUserId: userObjectId,
      });
    } catch (error) {
      const allocation =
        await this.schoolSeatAllocationRepository.findSchoolSeatAllocation(
          entitlement._id,
          membershipObjectId,
        );

      if (allocation) {
        await this.schoolAccessEntitlementRepository.findSchoolAccessEntitlementAndDecreaseSeatConsumed(
          updated._id,
        );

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

  private getPinEncryptionKey(): Buffer {
    const key = process.env.PIN_ENCRYPTION_KEY;

    if (!key || !/^[0-9a-fA-F]{64}$/.test(key)) {
      throw new Error(
        'PIN_ENCRYPTION_KEY must be a valid 32-byte hexadecimal key.',
      );
    }

    return Buffer.from(key, 'hex');
  }

  private encryptPin(pin: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv(
      'aes-256-gcm',
      this.getPinEncryptionKey(),
      iv,
    );

    const encrypted = Buffer.concat([
      cipher.update(pin, 'utf8'),
      cipher.final(),
    ]);

    const authTag = cipher.getAuthTag();

    return [
      iv.toString('hex'),
      authTag.toString('hex'),
      encrypted.toString('hex'),
    ].join(':');
  }

  private decryptPin(encryptedPin: string): string {
    const [ivHex, authTagHex, encryptedHex] = encryptedPin.split(':');

    if (!ivHex || !authTagHex || !encryptedHex) {
      throw new Error('Invalid encrypted PIN format.');
    }

    const decipher = createDecipheriv(
      'aes-256-gcm',
      this.getPinEncryptionKey(),
      Buffer.from(ivHex, 'hex'),
    );

    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));

    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encryptedHex, 'hex')),
      decipher.final(),
    ]);

    return decrypted.toString('utf8');
  }
}
