import {
  BadRequestException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { JwtUser } from '../../../common/types/jwt-user.type';
import { AcademicPeriodsService } from '../../academic-periods/academic-periods.service';
import { AcademicPeriodDocument } from '../../academic-periods/schemas/academic-period.schema';
import { AcademicSessionsService } from '../../academic-sessions/academic-sessions.service';
import {
  SchoolMembershipDocument,
  SchoolRole,
} from '../../school-memberships/schemas/school-membership.schema';
import {
  AccessMode,
  SchoolDocument,
} from '../../schools/schemas/schools.schema';
import { SchoolsService } from '../../schools/schools.service';
import { CreateSchoolPaymentRequestDto } from '../dto/create-school-payment-request.dto';
import {
  SchoolPaymentBillingType,
  SchoolPaymentPayerType,
  SchoolPaymentPurchaseType,
  SchoolPaymentStatus,
} from '../enums/school-payment.enum';
import { SchoolPaymentSettingsRepository } from '../repositories/school-payment-settings.repository';
import { SchoolPaymentRepository } from '../repositories/school-payment.repository';
import { SchoolPaymentDocument } from '../schemas/school-payment.schema';

@Injectable()
export class SchoolPaymentService {
  constructor(
    private readonly paymentRepository: SchoolPaymentRepository,
    private readonly paymentSettingsRepository: SchoolPaymentSettingsRepository,
    private readonly academicSessionsService: AcademicSessionsService,
    private readonly academicPeriodsService: AcademicPeriodsService,

    @Inject(forwardRef(() => SchoolsService))
    private readonly schoolsService: SchoolsService,
  ) {}

  async getPaymentSettings() {
    const settings = await this.findActiveSchoolPaymentSetting();

    return {
      currency: settings.currency,
      bankName: settings.bankName,
      accountName: settings.accountName,
      accountNumber: settings.accountNumber,
    };
  }

  async createSchoolPaymentRequest(
    schoolId: string,
    userId: string,
    member: SchoolMembershipDocument,
    dto: CreateSchoolPaymentRequestDto,
  ) {
    const school = await this.schoolsService.getSchoolBySchoolId(schoolId);
    if (!school.isActive) {
      throw new NotFoundException({
        message: 'School inactive.',
        success: false,
        status: 404,
      });
    }

    if (school.accessMode !== AccessMode.SCHOOL_SUBSCRIPTION) {
      throw new BadRequestException({
        message:
          'This school is not configured for school subscription payments.',
        success: false,
        status: 400,
      });
    }

    if (dto.purchaseType !== SchoolPaymentPurchaseType.SCHOOL_ACCESS) {
      throw new BadRequestException({
        message: 'Invalid purchase type for a school payment.',
        success: false,
        status: 400,
      });
    }

    const response = await this.createRequest(
      SchoolPaymentPayerType.SCHOOL,
      dto,
      userId,
      member._id,
      schoolId,
    );

    return response;
  }

  async createStudentPaymentRequest(
    userId: string,
    member: SchoolMembershipDocument,
    dto: CreateSchoolPaymentRequestDto,
    schoolId: string,
  ) {
    if (
      dto.purchaseType !== SchoolPaymentPurchaseType.STUDENT_PIN_SINGLE &&
      dto.purchaseType !== SchoolPaymentPurchaseType.STUDENT_PIN_BATCH
    ) {
      throw new BadRequestException({
        message: 'Invalid student PIN purchase type.',
        success: false,
        status: 400,
      });
    }

    return await this.createRequest(
      SchoolPaymentPayerType.STUDENT,
      dto,
      userId,
      member._id,
      schoolId,
    );
  }

  private async createRequest(
    payerType: SchoolPaymentPayerType,
    dto: CreateSchoolPaymentRequestDto,
    userId: string,
    membershipId: Types.ObjectId,
    schoolId: string,
  ) {
    const settings = await this.findActiveSchoolPaymentSetting();

    const session = await this.academicSessionsService.getAcademicSessionById(
      schoolId,
      dto.academicSessionId,
    );

    let periods: AcademicPeriodDocument[] = [];

    if (dto.billingType === SchoolPaymentBillingType.TERM) {
      if (!dto.academicPeriodId) {
        throw new BadRequestException({
          message: 'Academic period is required for term billing.',
          success: false,
          status: 400,
        });
      }

      const period = await this.academicPeriodsService.findAcademicPeriodById(
        session.schoolId.toString(),
        session._id.toString(),
        dto.academicPeriodId,
      );

      periods = [period];
    } else {
      periods =
        await this.academicPeriodsService.findAllAcademicPeriodsOfASchoolInASession(
          session.schoolId,
          session._id,
        );
    }

    const isSchoolPurchase =
      dto.purchaseType === SchoolPaymentPurchaseType.SCHOOL_ACCESS;

    if (isSchoolPurchase && dto.quantity < settings.minimumSchoolSeats) {
      throw new BadRequestException({
        message: `The minimum school purchase is ${settings.minimumSchoolSeats} student seats.`,
        success: false,
        status: 400,
      });
    }

    if (
      dto.purchaseType === SchoolPaymentPurchaseType.STUDENT_PIN_SINGLE &&
      dto.quantity !== 1
    ) {
      throw new BadRequestException({
        message: 'A single student PIN purchase must have quantity 1.',
        success: false,
        status: 400,
      });
    }

    const unitPriceKobo = isSchoolPurchase
      ? settings.schoolSeatPricePerPeriodKobo
      : settings.studentPinPricePerPeriodKobo;

    const subtotalKobo = unitPriceKobo * dto.quantity * periods.length;
    const discountPercent =
      dto.billingType === SchoolPaymentBillingType.SESSION
        ? settings.sessionDiscountPercent
        : 0;

    const discountKobo = Math.round((subtotalKobo * discountPercent) / 100);

    const totalKobo = subtotalKobo - discountKobo;

    const response = await this.paymentRepository.createSchoolPayment({
      payerType,
      purchaseType: dto.purchaseType,
      schoolId: new Types.ObjectId(schoolId),
      payerUserId: new Types.ObjectId(userId),
      payerMembershipId: membershipId,
      academicSessionId: session._id,
      academicPeriodId:
        dto.billingType === SchoolPaymentBillingType.TERM
          ? new Types.ObjectId(dto.academicPeriodId)
          : null,
      billingType: dto.billingType,
      quantity: dto.quantity,
      amountKobo: totalKobo,
      currency: settings.currency,
      priceSnapshot: {
        unitPriceKobo,
        numberOfPeriods: periods.length,
        discountPercent,
        subtotalKobo,
        discountKobo,
        totalKobo,
      },
      status: SchoolPaymentStatus.PENDING_PAYMENT,
      // expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    return response;
  }

  async submitPaymentEvidence(
    paymentId: string,
    user: JwtUser,
    school: SchoolDocument,
    transferPayerName: string,
    transferReference: string,
    proofUrl?: string,
  ) {
    if (!Types.ObjectId.isValid(paymentId)) {
      throw new BadRequestException({
        message: 'Invalid payment ID.',
        success: false,
        status: 400,
      });
    }

    const payId = new Types.ObjectId(paymentId);
    const userId = user.sub.toString();

    const payerName = transferPayerName.trim();
    const reference = transferReference.trim();

    if (!payerName || !reference) {
      throw new BadRequestException({
        message: 'Transfer payer name and reference are required.',
        success: false,
        status: 400,
      });
    }

    const payment = await this.paymentRepository.findSchoolPaymentById(
      payId,
      school._id,
    );

    if (!payment || payment.payerUserId.toString() !== userId) {
      throw new NotFoundException({
        message: 'Payment request not found.',
        success: false,
        status: 404,
      });
    }

    if (payment.status !== SchoolPaymentStatus.PENDING_PAYMENT) {
      throw new BadRequestException({
        message: 'This payment request cannot accept evidence.',
        success: false,
        status: 400,
      });
    }

    try {
      const response = await this.paymentRepository.submitPaymentEvidence(
        payId,
        school._id,
        payerName,
        reference,
        proofUrl,
      );

      if (!response) {
        throw new BadRequestException({
          message: 'This payment request has already been updated.',
          success: false,
          status: 400,
        });
      }

      return response;
    } catch (error: unknown) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

      const mongoError = error as { code?: number };

      if (mongoError.code === 11000) {
        throw new BadRequestException({
          message: 'This transfer reference has already been submitted.',
          success: false,
          status: 400,
        });
      }

      throw error;
    }
  }

  async getMyPaymentRequests(
    member: SchoolMembershipDocument,
    school: SchoolDocument,
  ) {
    let response: SchoolPaymentDocument[] = [];

    if (member.role === SchoolRole.STUDENT) {
      response = await this.paymentRepository.findSchoolPaymentsForUser(
        member._id,
        school._id,
      );
    } else {
      response = await this.paymentRepository.findSchoolPayments(school._id);
    }

    if (!response || response.length === 0) {
      throw new NotFoundException({
        message: 'Payment documents not found.',
        success: false,
        status: 404,
      });
    }

    return response;
  }

  async findSchoolPaymentById(
    paymentId: Types.ObjectId,
    schoolId: Types.ObjectId,
  ): Promise<SchoolPaymentDocument | null> {
    const response = await this.paymentRepository.findSchoolPaymentById(
      paymentId,
      schoolId,
    );

    return response;
  }

  async findLatestSchoolAccessPayment(
    schoolId: Types.ObjectId,
    academicSessionId: Types.ObjectId,
    academicPeriodIds: (Types.ObjectId | null)[],
  ): Promise<SchoolPaymentDocument | null> {
    const response = await this.paymentRepository.findLatestSchoolAccessPayment(
      schoolId,
      academicSessionId,
      academicPeriodIds,
    );

    return response;
  }

  // I need to look at the logic of this one because it is better to use school membership id
  async getPaymentById(
    paymentId: string,
    user: JwtUser,
    member: SchoolMembershipDocument,
    school: SchoolDocument,
  ) {
    const payId = new Types.ObjectId(paymentId);

    const userId = user.sub.toString();

    const payment = await this.paymentRepository.findSchoolPaymentById(
      payId,
      school._id,
    );

    if (member.role === SchoolRole.STUDENT) {
      if (!payment || payment.payerUserId.toString() !== userId) {
        throw new NotFoundException({
          message: 'Payment request not found.',
          success: false,
          status: 404,
        });
      }
    }

    return payment;
  }

  async findActiveSchoolPaymentSetting() {
    const settings =
      await this.paymentSettingsRepository.findActiveSchoolPaymentSetting();

    if (!settings) {
      throw new NotFoundException({
        message: 'Payment settings have not been configured.',
        success: false,
        status: 404,
      });
    }

    return settings;
  }
}
