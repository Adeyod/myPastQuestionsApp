import {
  BadRequestException,
  ConflictException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { randomUUID } from 'crypto';
import { Connection, Types } from 'mongoose';
import { QueryWithPaginationDto } from '../../../common/dto/query-with-pagination';
import { CloudinaryService } from '../../../common/infrastructure/cloudinary/cloudinary.service';
import { JwtUser } from '../../../common/types/jwt-user.type';
import { sanitizeImage } from '../../../common/utils/helper';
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
    private readonly cloudinaryService: CloudinaryService,

    @Inject(forwardRef(() => SchoolsService))
    private readonly schoolsService: SchoolsService,

    @InjectConnection()
    private readonly connection: Connection,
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

    const response = await this.createRequest(
      userId,
      member._id,
      schoolId,
      dto,
    );

    return response;
  }

  private async createRequest(
    userId: string,
    membershipId: Types.ObjectId,
    schoolId: string,
    dto: CreateSchoolPaymentRequestDto,
  ) {
    if (!Number.isInteger(dto.quantity)) {
      throw new BadRequestException({
        message: 'The number of student seats must be a whole number.',
        success: false,
        status: 400,
      });
    }
    const settings = await this.findActiveSchoolPaymentSetting();

    if (!settings) {
      throw new BadRequestException({
        message: 'School payment settings have not been configured.',
        success: false,
        status: 400,
      });
    }

    if (dto.quantity < settings.minimumSchoolSeats) {
      throw new BadRequestException({
        message: `The minimum school purchase is ${settings.minimumSchoolSeats} student seats.`,
        success: false,
        status: 400,
      });
    }

    const outstandingPayment =
      await this.paymentRepository.findOutstandingSchoolAccessPayment(
        new Types.ObjectId(schoolId),
      );

    if (outstandingPayment) {
      throw new ConflictException({
        message:
          'Your school already has an outstanding subscription payment request. Please complete or resolve that request before creating another.',
        success: false,
        status: 409,
      });
    }

    const unitPriceKobo = settings.schoolSeatPricePerYearKobo;

    const totalKobo = unitPriceKobo * dto.quantity;

    const response = await this.paymentRepository.createSchoolPayment({
      payerType: SchoolPaymentPayerType.SCHOOL,
      purchaseType: SchoolPaymentPurchaseType.SCHOOL_ACCESS,
      schoolId: new Types.ObjectId(schoolId),
      payerUserId: new Types.ObjectId(userId),
      payerMembershipId: membershipId,
      paymentReference: `SCH-${randomUUID().toUpperCase()}`,
      quantity: dto.quantity,
      amountKobo: totalKobo,
      currency: settings.currency,

      bankDetails: {
        bankName: settings.bankName,
        accountName: settings.accountName,
        accountNumber: settings.accountNumber,
        currency: settings.currency,
      },

      priceSnapshot: {
        unitPriceKobo,
        seatsPurchased: dto.quantity,
        totalKobo,
      },

      status: SchoolPaymentStatus.PENDING_PAYMENT,
    });

    return response;
  }

  async submitPaymentEvidence(
    paymentId: string,
    user: JwtUser,
    membership: SchoolMembershipDocument,
    school: SchoolDocument,
    transferPayerName: string,
    file: Express.Multer.File,
  ) {
    if (!Types.ObjectId.isValid(paymentId)) {
      throw new BadRequestException({
        message: 'Invalid payment ID.',
        success: false,
        status: 400,
      });
    }

    if (!file) {
      throw new BadRequestException({
        message: 'Image evidence is required.',
        success: false,
        status: 400,
      });
    }

    const payId = new Types.ObjectId(paymentId);
    const userId = user.sub.toString();

    const payerName = transferPayerName.trim();

    if (!payerName) {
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

    if (!payment) {
      throw new NotFoundException({
        message: 'Payment request not found.',
        success: false,
        status: 404,
      });
    }

    if (
      payment.payerUserId.toString() !== userId ||
      payment.payerMembershipId.toString() !== membership._id.toString()
    ) {
      throw new ConflictException({
        message:
          'Only the person that initiate the payment process can complete it.',
        success: false,
        status: 409,
      });
    }

    if (payment.status !== SchoolPaymentStatus.PENDING_PAYMENT) {
      throw new BadRequestException({
        message:
          'This payment request cannot accept evidence. Only pending payment can accept evidence.',
        success: false,
        status: 400,
      });
    }

    const sanitizedBuffer = await sanitizeImage(file);

    const sanitizedFile = {
      ...file,
      buffer: sanitizedBuffer,
      mimetype: 'image/webp',
      originalname: `${Date.now()}.webp`,
    };

    const imageEvidence = await this.cloudinaryService.uploadSingle(
      sanitizedFile,
      'Learnyfi',
    );

    const session = await this.connection.startSession();
    session.startTransaction();

    try {
      const response = await this.paymentRepository.submitPaymentEvidence(
        payId,
        school._id,
        payerName,
        imageEvidence,
        session,
      );

      if (!response) {
        throw new BadRequestException({
          message: 'This payment request has already been updated.',
          success: false,
          status: 400,
        });
      }

      await session.commitTransaction();
      return response;
    } catch (error: unknown) {
      await session.abortTransaction();

      await this.cloudinaryService.delete(imageEvidence.publicUrl);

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
    } finally {
      await session.endSession();
    }
  }

  async getMyPaymentRequests(
    member: SchoolMembershipDocument,
    school: SchoolDocument,
    dto: QueryWithPaginationDto,
  ) {
    let response: {
      paymentObj: SchoolPaymentDocument[];
      totalCount: number;
      totalPages: number;
    };

    if (member.role === SchoolRole.STUDENT) {
      response = await this.paymentRepository.findSchoolPaymentsForUser(
        member._id,
        school._id,
        dto,
      );
    } else {
      response = await this.paymentRepository.findSchoolPayments(
        school._id,
        dto,
      );
    }

    if (!response.paymentObj || response.paymentObj.length === 0) {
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

  async findLatestSchoolAccessPayment(schoolId: Types.ObjectId) {
    const response =
      await this.paymentRepository.findLatestSchoolAccessPayment(schoolId);

    return response;
  }

  // I need to look at the logic of this one because it is better to use school membership id
  async getPaymentById(paymentId: string, school: SchoolDocument) {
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
      school._id,
    );

    if (!payment) {
      throw new NotFoundException({
        message: 'Payment request not found.',
        success: false,
        status: 404,
      });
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
