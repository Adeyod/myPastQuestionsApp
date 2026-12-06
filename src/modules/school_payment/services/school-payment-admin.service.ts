import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { QueryWithPaginationDto } from '../../../common/dto/query-with-pagination';
import { UpdateSchoolPaymentSettingsDto } from '../dto/update-school-payment-settings.dto';
import {
  SchoolPaymentFulfillmentStatus,
  SchoolPaymentStatus,
} from '../enums/school-payment.enum';
import { SchoolPaymentSettingsRepository } from '../repositories/school-payment-settings.repository';
import { SchoolPaymentRepository } from '../repositories/school-payment.repository';
import { SchoolAccessEntitlementService } from './school-access-entitlement.service';

@Injectable()
export class SchoolPaymentAdminService {
  constructor(
    private readonly paymentRepository: SchoolPaymentRepository,
    private readonly schoolAccessEntitlementService: SchoolAccessEntitlementService,
    private readonly settingsRepository: SchoolPaymentSettingsRepository,
  ) {}

  async getPendingPayments(dto: QueryWithPaginationDto) {
    const response = await this.paymentRepository.findPendingPayments(dto);

    return response;
  }

  async confirmPayment(
    paymentId: string,
    adminUserId: string,
    confirmed: boolean,
    adminNote?: string,
  ) {
    if (!Types.ObjectId.isValid(paymentId)) {
      throw new BadRequestException({
        message: 'Invalid payment ID.',
        success: false,
        status: 400,
      });
    }

    if (!Types.ObjectId.isValid(adminUserId)) {
      throw new BadRequestException({
        message: 'Invalid admin user ID.',
        success: false,
        status: 400,
      });
    }

    if (!confirmed) {
      return await this.rejectPayment(
        paymentId,
        adminUserId,
        adminNote?.trim() || 'Payment was rejected.',
      );
    }

    const payId = new Types.ObjectId(paymentId);
    const adminId = new Types.ObjectId(adminUserId);

    const confirmedPayment =
      await this.paymentRepository.confirmSubmittedPayment(
        payId,
        adminId,
        adminNote,
      );

    if (!confirmedPayment) {
      const existingPayment = await this.paymentRepository.findById(payId);

      if (!existingPayment) {
        throw new NotFoundException({
          message: 'Payment request not found.',
          success: false,
          status: 404,
        });
      }

      throw new BadRequestException({
        message: 'Only submitted payments can be confirmed.',
        success: false,
        status: 400,
      });
    }

    const processingPayment =
      await this.paymentRepository.startPaymentFulfillment(payId);

    if (!processingPayment) {
      throw new BadRequestException({
        message: 'Payment fulfilment has already started or completed.',
        success: false,
        status: 400,
      });
    }

    try {
      const fulfillment =
        await this.schoolAccessEntitlementService.createEntitlementForConfirmedPayment(
          processingPayment,
        );

      const updatedPayment =
        await this.paymentRepository.updatePaymentFulfillmentStatus(
          payId,
          SchoolPaymentFulfillmentStatus.COMPLETED,
        );

      return {
        message:
          'Payment confirmed and school subscription activated successfully.',
        payment: updatedPayment,
        fulfillment,
      };
    } catch (error: unknown) {
      const [payment, res] = await Promise.all([
        this.paymentRepository.findById(payId),
        this.paymentRepository.updatePaymentFulfillmentStatus(
          payId,
          SchoolPaymentFulfillmentStatus.FAILED,
        ),
      ]);

      if (!payment) {
        throw new NotFoundException({
          message: 'Payment document not found.',
          success: false,
          status: 404,
        });
      }

      if (!res) {
        throw new BadRequestException({
          message: 'Unable to update payment status.',
          success: false,
          status: 404,
        });
      }

      return {
        message:
          'Payment confirmed successfully, but school subscription activation failed. It requires a fulfilment retry.',
        payment,
        fulfillmentStatus: SchoolPaymentFulfillmentStatus.FAILED,
      };
    }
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

    if (!Types.ObjectId.isValid(adminUserId)) {
      throw new BadRequestException({
        message: 'Invalid admin user ID.',
        success: false,
        status: 400,
      });
    }

    const reason = rejectionReason?.trim();

    if (!reason) {
      throw new BadRequestException({
        message: 'A rejection reason is required.',
        success: false,
        status: 400,
      });
    }

    const paymentObjectId = new Types.ObjectId(paymentId);
    const adminObjectId = new Types.ObjectId(adminUserId);

    const payment = await this.paymentRepository.rejectSubmittedPayment(
      paymentObjectId,
      adminObjectId,
      reason,
    );

    if (!payment) {
      const existingPayment =
        await this.paymentRepository.findById(paymentObjectId);

      if (!existingPayment) {
        throw new NotFoundException({
          message: 'School payment not found.',
          success: false,
          status: 404,
        });
      }

      throw new BadRequestException({
        message: 'This payment is not awaiting verification.',
        success: false,
        status: 400,
      });
    }

    return {
      message: 'Payment rejected successfully.',
      payment,
    };
  }

  async getPaymentSettings() {
    const settings =
      await this.settingsRepository.findActiveSchoolPaymentSetting();

    if (!settings) {
      throw new NotFoundException({
        message: 'Payment settings have not been configured',
        success: false,
        status: 404,
      });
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

      if (
        !Number.isInteger(dto.schoolSeatPricePerYearKobo) ||
        dto.schoolSeatPricePerYearKobo! < 1
      ) {
        throw new BadRequestException({
          message: 'A valid annual student seat price is required.',
          success: false,
          status: 400,
        });
      }

      if (
        !Number.isInteger(dto.minimumSchoolSeats) ||
        dto.minimumSchoolSeats! < 1
      ) {
        throw new BadRequestException({
          message: 'A valid minimum number of student seats is required.',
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

    if (!settings) {
      throw new NotFoundException({
        message: 'Payment settings not found.',
        success: false,
        status: 404,
      });
    }

    return {
      message: 'Payment settings updated successfully',
      settings,
    };
  }

  async retryPaymentFulfillment(paymentId: string) {
    if (!Types.ObjectId.isValid(paymentId)) {
      throw new BadRequestException({
        message: 'Invalid payment ID.',
        success: false,
        status: 400,
      });
    }

    const payId = new Types.ObjectId(paymentId);

    const existingPayment = await this.paymentRepository.findById(payId);

    if (!existingPayment) {
      throw new NotFoundException({
        message: 'Payment request not found.',
        success: false,
        status: 404,
      });
    }

    if (existingPayment.status !== SchoolPaymentStatus.CONFIRMED) {
      throw new BadRequestException({
        message: 'Only confirmed payments can have their fulfilment retried.',
        success: false,
        status: 400,
      });
    }

    if (
      existingPayment.fulfillmentStatus !==
      SchoolPaymentFulfillmentStatus.FAILED
    ) {
      throw new BadRequestException({
        message: 'Only failed payment fulfilments can be retried.',
        success: false,
        status: 400,
      });
    }

    const processingPayment =
      await this.paymentRepository.retryFailedPaymentFulfillment(payId);

    if (!processingPayment) {
      throw new BadRequestException({
        message: 'Payment fulfilment could not be claimed for retry.',
        success: false,
        status: 400,
      });
    }

    try {
      const fulfillment =
        await this.schoolAccessEntitlementService.createEntitlementForConfirmedPayment(
          processingPayment,
        );

      const updatedPayment =
        await this.paymentRepository.updatePaymentFulfillmentStatus(
          payId,
          SchoolPaymentFulfillmentStatus.COMPLETED,
        );

      if (!updatedPayment) {
        throw new BadRequestException({
          message: 'Unable to update payment.',
          success: false,
          status: 400,
        });
      }

      return {
        payment: updatedPayment,
        fulfillment,
      };
    } catch (error: unknown) {
      const [payment, res] = await Promise.all([
        this.paymentRepository.findById(payId),
        this.paymentRepository.updatePaymentFulfillmentStatus(
          payId,
          SchoolPaymentFulfillmentStatus.FAILED,
        ),
      ]);

      if (!payment) {
        throw new NotFoundException({
          message: 'Payment document not found.',
          success: false,
          status: 404,
        });
      }

      if (!res) {
        throw new BadRequestException({
          message: 'Unable to update payment status.',
          success: false,
          status: 404,
        });
      }

      return {
        message:
          'Payment remains confirmed, but fulfilment retry failed again.',
        payment,
        fulfillmentStatus: SchoolPaymentFulfillmentStatus.FAILED,
      };
    }
  }
}
