import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { UpdateSchoolPaymentSettingsDto } from '../dto/update-school-payment-settings.dto';
import {
  SchoolPaymentPurchaseType,
  SchoolPaymentStatus,
} from '../enums/school-payment.enum';
import { SchoolPaymentSettingsRepository } from '../repositories/school-payment-settings.repository';
import { SchoolPaymentRepository } from '../repositories/school-payment.repository';
import { SchoolAccessPinService } from './school-access-pin.service';
import { StudentAccessPinService } from './student-access-pin.service';

@Injectable()
export class SchoolPaymentAdminService {
  constructor(
    private readonly paymentRepository: SchoolPaymentRepository,
    private readonly schoolAccessPinService: SchoolAccessPinService,
    private readonly studentAccessPinService: StudentAccessPinService,
    private readonly settingsRepository: SchoolPaymentSettingsRepository,
  ) {}

  async getPendingPayments() {
    const response = await this.paymentRepository.findPendingPayments();

    return response;
  }

  async confirmPayment(
    paymentId: string,
    adminUserId: string,
    confirmed: boolean,
    adminNote?: string,
  ) {
    const payId = new Types.ObjectId(paymentId);

    const payment = await this.paymentRepository.findById(payId);

    if (!payment) {
      throw new NotFoundException({
        message: 'Payment request not found.',
        success: false,
        status: 404,
      });
    }

    if (payment.status !== SchoolPaymentStatus.PAYMENT_SUBMITTED) {
      throw new BadRequestException({
        message: 'Only submitted payments can be verified.',
        success: false,
        status: 400,
      });
    }

    if (!confirmed) {
      return await this.paymentRepository.findSchoolPaymentByIdAndUpdate(
        payId,
        payment.schoolId,
        {
          $set: {
            status: SchoolPaymentStatus.REJECTED,
            proofStatus: 'REJECTED',
            verifiedBy: adminUserId,
            verifiedAt: new Date(),
            adminNote: adminNote ?? null,
          },
        },
      );
    }

    const updated = await this.paymentRepository.findSchoolPaymentByIdAndStatus(
      payId,
      payment.schoolId,
      SchoolPaymentStatus.PAYMENT_SUBMITTED,
    );

    if (!updated) {
      throw new BadRequestException({
        message: 'This payment has already been processed.',
        success: false,
        status: 400,
      });
    }

    const confirmedPayment =
      await this.paymentRepository.findSchoolPaymentByIdAndUpdate(
        payId,
        payment.schoolId,
        {
          $set: {
            status: SchoolPaymentStatus.CONFIRMED,
            proofStatus: 'ACCEPTED',
            verifiedBy: adminUserId,
            verifiedAt: new Date(),
            adminNote: adminNote ?? null,
          },
        },
      );

    if (!confirmedPayment) {
      throw new BadRequestException({
        message: 'Unable to confirm payment.',
        success: false,
        status: 400,
      });
    }

    let fulfillment: any;

    if (payment.purchaseType === SchoolPaymentPurchaseType.SCHOOL_ACCESS) {
      fulfillment =
        await this.schoolAccessPinService.issuePinForConfirmedPayment(
          paymentId,
          payment.schoolId.toString(),
        );
    } else {
      fulfillment =
        await this.studentAccessPinService.issuePinsForConfirmedPayment(
          paymentId,
          payment.schoolId,
        );
    }

    await this.paymentRepository.findSchoolPaymentByIdAndUpdate(
      payId,
      payment.schoolId,
      {
        $set: {
          fulfillmentStatus: 'PIN_ISSUED',
        },
      },
    );

    return {
      message: 'Payment confirmed and PINs issued.',
      payment: confirmedPayment,
      fulfillment,
    };
  }

  async getPaymentDetails(paymentId: string) {
    if (!Types.ObjectId.isValid(paymentId)) {
      throw new BadRequestException({
        message: 'Invalid payment ID',
        success: false,
        status: 400,
      });
    }

    const payment = await this.paymentRepository.findById(
      new Types.ObjectId(paymentId),
    );

    if (!payment) {
      throw new NotFoundException({
        message: 'School payment not found',
        success: false,
        status: 404,
      });
    }

    return {
      message: 'Payment details retrieved successfully',
      payment,
    };
  }

  async rejectPayment(
    paymentId: string,
    adminUserId: string,
    rejectionReason: string,
  ) {
    if (!Types.ObjectId.isValid(paymentId)) {
      throw new BadRequestException({
        message: 'Invalid payment ID',
        success: false,
        status: 400,
      });
    }

    const paymentObjectId = new Types.ObjectId(paymentId);

    const payment =
      await this.paymentRepository.findSchoolPaymentByIdAndStatusAndUpdate(
        paymentObjectId,
        SchoolPaymentStatus.PAYMENT_SUBMITTED,
        {
          status: SchoolPaymentStatus.REJECTED,
          proofStatus: 'REJECTED',
          rejectedBy: new Types.ObjectId(adminUserId),
          rejectedAt: new Date(),
          rejectionReason: rejectionReason.trim(),
        },
      );

    if (!payment) {
      const existingPayment =
        await this.paymentRepository.findById(paymentObjectId);

      if (!existingPayment) {
        throw new NotFoundException({
          message: 'School payment not found',
          success: false,
          status: 404,
        });
      }

      throw new BadRequestException({
        message: 'This payment is not awaiting verification',
        success: false,
        status: 400,
      });
    }

    return {
      message: 'Payment rejected successfully',
      payment,
    };
  }

  async getPaymentSettings() {
    const settings =
      await this.settingsRepository.findActiveSchoolPaymentSetting();

    if (!settings) {
      return {
        message: 'Payment settings have not been configured',
        settings: null,
      };
    }

    return {
      message: 'Payment settings retrieved successfully',
      settings,
    };
  }

  async updatePaymentSettings(
    adminUserId: string,
    dto: UpdateSchoolPaymentSettingsDto,
  ) {
    const existing =
      await this.settingsRepository.findActiveSchoolPaymentSetting();

    if (!existing) {
      const requiredFields = [
        'bankName',
        'accountName',
        'accountNumber',
      ] as const;

      const missingFields = requiredFields.filter(
        (field) => !dto[field]?.trim(),
      );

      if (missingFields.length > 0) {
        throw new BadRequestException({
          message: `The following fields are required when creating payment settings: ${missingFields.join(', ')}`,
          success: false,
          status: 400,
        });
      }
    }

    const update: Record<string, any> = {
      ...dto,
      updatedBy: adminUserId,
    };

    if (dto.currency) {
      update.currency = dto.currency.trim().toUpperCase();
    }

    if (dto.bankName) update.bankName = dto.bankName.trim();
    if (dto.accountName) update.accountName = dto.accountName.trim();
    if (dto.accountNumber) update.accountNumber = dto.accountNumber.trim();

    const settings = await this.settingsRepository.updateActiveSettings(update);

    return {
      message: 'Payment settings updated successfully',
      settings,
    };
  }
}
