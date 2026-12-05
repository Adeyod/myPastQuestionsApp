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
import { SchoolMembershipDocument } from '../../school-memberships/schemas/school-membership.schema';
import { SchoolDocument } from '../../schools/schemas/schools.schema';
import {
  SchoolEntitlementStatus,
  SchoolPaymentPurchaseType,
  SchoolPaymentStatus,
  StudentAccessPinSource,
  StudentAccessPinStatus,
} from '../enums/school-payment.enum';
import { SchoolPaymentRepository } from '../repositories/school-payment.repository';
import { StudentAccessEntitlementRepository } from '../repositories/student-access-entitlement.repository';
import { StudentAccessPinRepository } from '../repositories/student-access-pin.repository';
import {
  StudentAccessPin,
  StudentAccessPinDocument,
} from '../schemas/student-access-pin.schema';

@Injectable()
export class StudentAccessPinService {
  constructor(
    private readonly pinRepository: StudentAccessPinRepository,
    private readonly paymentRepository: SchoolPaymentRepository,
    private readonly studentAccessEntitlementRepository: StudentAccessEntitlementRepository,
    private readonly academicSessionsService: AcademicSessionsService,
    private readonly academicPeriodsService: AcademicPeriodsService,
  ) {}

  private hashPin(pin: string) {
    return createHash('sha256').update(pin).digest('hex');
  }

  private generatePin() {
    return randomBytes(6).toString('hex').toUpperCase();
  }

  // async issuePinsForConfirmedPayment(
  //   paymentId: string,
  //   schoolId: Types.ObjectId,
  // ) {
  //   const payment = await this.paymentRepository.findSchoolPaymentById(
  //     new Types.ObjectId(paymentId),
  //     schoolId,
  //   );

  //   if (!payment) {
  //     throw new NotFoundException({
  //       message: 'Payment request not found.',
  //       success: false,
  //       status: 404,
  //     });
  //   }

  //   if (
  //     payment.purchaseType !== SchoolPaymentPurchaseType.STUDENT_PIN_BATCH &&
  //     payment.purchaseType !== SchoolPaymentPurchaseType.STUDENT_PIN_SINGLE
  //   ) {
  //     throw new BadRequestException({
  //       message: 'This payment is not a student PIN purchase.',
  //       success: false,
  //       status: 400,
  //     });
  //   }

  //   const pins: string[] = [];
  //   const records: Partial<StudentAccessPinDocument>[] = [];

  //   for (let i = 0; i < payment.quantity; i++) {
  //     const pin = this.generatePin();
  //     pins.push(pin);

  //     records.push({
  //       schoolPaymentId: payment._id,
  //       schoolId: payment.schoolId,
  //       source: payment.schoolId
  //         ? StudentAccessPinSource.SCHOOL_BATCH
  //         : StudentAccessPinSource.DIRECT_PURCHASE,
  //       pinHash: this.hashPin(pin),
  //       academicSessionId: payment.academicSessionId,
  //       academicPeriodId: payment.academicPeriodId,
  //       status: StudentAccessPinStatus.AVAILABLE,
  //     });
  //   }

  //   await this.pinRepository.createMany(records);

  //   return { pins };
  // }

  async issuePinsForConfirmedPayment(
    paymentId: string,
    schoolId: Types.ObjectId,
  ) {
    if (!Types.ObjectId.isValid(paymentId)) {
      throw new BadRequestException({
        message: 'Invalid payment ID.',
        success: false,
        status: 400,
      });
    }

    const payId = new Types.ObjectId(paymentId);

    const payment = await this.paymentRepository.findSchoolPaymentById(
      payId,
      schoolId,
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
        message: 'PINs can only be generated for a confirmed payment.',
        success: false,
        status: 400,
      });
    }

    if (
      payment.purchaseType !== SchoolPaymentPurchaseType.STUDENT_PIN_BATCH &&
      payment.purchaseType !== SchoolPaymentPurchaseType.STUDENT_PIN_SINGLE
    ) {
      throw new BadRequestException({
        message: 'This payment is not a student PIN purchase.',
        success: false,
        status: 400,
      });
    }

    const pins: string[] = [];

    for (let i = 0; i < payment.quantity; i++) {
      const plainPin = this.generatePin();

      const recordData: Partial<StudentAccessPin> = {
        schoolPaymentId: payment._id,
        schoolId: payment.schoolId,
        batchIndex: i,
        source: payment.schoolId
          ? StudentAccessPinSource.SCHOOL_BATCH
          : StudentAccessPinSource.DIRECT_PURCHASE,
        pinHash: this.hashPin(plainPin),
        encryptedPin: this.encryptPin(plainPin),
        academicSessionId: payment.academicSessionId,
        academicPeriodId: payment.academicPeriodId,
        status: StudentAccessPinStatus.AVAILABLE,
      };

      let pinRecord: StudentAccessPinDocument;

      try {
        pinRecord = await this.pinRepository.createOrFindByPaymentAndBatchIndex(
          payment._id,
          i,
          recordData,
        );
      } catch (error) {
        // Another request may have inserted this batch index first.
        if (
          typeof error !== 'object' ||
          error === null ||
          !('code' in error) ||
          error.code !== 11000
        ) {
          throw error;
        }

        const existingRecords = await this.pinRepository.findBySchoolPaymentId(
          payment._id,
        );

        const existing = existingRecords.find(
          (record) => record.batchIndex === i,
        );

        if (!existing) {
          throw error;
        }

        pinRecord = existing;
      }

      if (!pinRecord.encryptedPin) {
        throw new Error(
          `Student PIN at batch index ${i} cannot be recovered because its encrypted value is missing.`,
        );
      }

      pins.push(this.decryptPin(pinRecord.encryptedPin));
    }

    return { pins };
  }

  async redeemPin(
    school: SchoolDocument,
    user: JwtUser,
    pin: string,
    member: SchoolMembershipDocument,
  ) {
    const membershipId = member._id;
    const userId = new Types.ObjectId(user.sub.toString());
    const record = await this.pinRepository.redeem(
      this.hashPin(pin),
      userId,
      school._id,
      membershipId,
    );

    if (!record) {
      throw new BadRequestException({
        message: 'Invalid, expired, or already redeemed PIN.',
        success: false,
        status: 400,
      });
    }

    const session = await this.academicSessionsService.getAcademicSessionById(
      school._id.toString(),
      record.academicSessionId.toString(),
    );

    let startsAt = session.startDate;
    let endsAt = session.endDate;

    if (record.academicPeriodId) {
      const period = await this.academicPeriodsService.findAcademicPeriodById(
        school._id.toString(),
        record.academicSessionId.toString(),
        record.academicPeriodId.toString(),
      );

      startsAt = period.startDate;
      endsAt = period.endDate;
    }

    const entitlement =
      await this.studentAccessEntitlementRepository.createStudentAccessEntitlement(
        {
          studentUserId: new Types.ObjectId(userId),
          schoolId: record.schoolId,
          studentMembershipId: membershipId,
          studentAccessPinId: record._id,
          academicSessionId: record.academicSessionId,
          academicPeriodId: record.academicPeriodId,
          startsAt,
          endsAt,
          status: SchoolEntitlementStatus.ACTIVE,
        },
      );

    return {
      message: 'Student access activated successfully.',
      entitlement,
    };
  }

  async getMyPins(schoolId: string, userId: string, membershipId: string) {
    if (
      !Types.ObjectId.isValid(schoolId) ||
      !Types.ObjectId.isValid(userId) ||
      !Types.ObjectId.isValid(membershipId)
    ) {
      throw new BadRequestException({
        message: 'Invalid user, school, or membership ID',
        success: false,
        status: 400,
      });
    }

    const schoolObjectId = new Types.ObjectId(schoolId);
    const userObjectId = new Types.ObjectId(userId);
    const membershipObjectId = new Types.ObjectId(membershipId);

    const payments = await this.paymentRepository.findSchoolPaymentsForUser(
      membershipObjectId,
      schoolObjectId,
    );

    const studentPinPayments = payments.filter(
      (payment) =>
        payment.purchaseType === SchoolPaymentPurchaseType.STUDENT_PIN_SINGLE ||
        payment.purchaseType === SchoolPaymentPurchaseType.STUDENT_PIN_BATCH,
    );

    const paymentIds = studentPinPayments.map((payment) => payment._id);

    const pins = await this.pinRepository.findStudentPinsForUser(
      schoolObjectId,
      userObjectId,
      paymentIds,
    );

    return {
      message: 'Your student PINs retrieved successfully',
      total: pins.length,
      pins,
    };
  }

  async getSchoolBatchPins(schoolId: string) {
    if (!Types.ObjectId.isValid(schoolId)) {
      throw new BadRequestException('Invalid school ID');
    }

    const pins = await this.pinRepository.findSchoolBatchPins(
      new Types.ObjectId(schoolId),
    );

    return {
      message: 'School batch PINs retrieved successfully',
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
