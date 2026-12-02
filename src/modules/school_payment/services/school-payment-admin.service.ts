import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import {
  SchoolPaymentPurchaseType,
  SchoolPaymentStatus,
} from '../enums/school-payment.enum';
import { SchoolPaymentRepository } from '../repositories/school-payment.repository';
import { SchoolAccessPinService } from './school-access-pin.service';
import { StudentAccessPinService } from './student-access-pin.service';

@Injectable()
export class SchoolPaymentAdminService {
  constructor(
    private readonly paymentRepository: SchoolPaymentRepository,
    private readonly schoolAccessPinService: SchoolAccessPinService,
    private readonly studentAccessPinService: StudentAccessPinService,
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
}
