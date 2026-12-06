import {
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Types } from 'mongoose';

import { SchoolAccessEntitlementDocument } from '../school_payment/schemas/school-access-entitlement.schema';
import { SchoolAccessEntitlementService } from '../school_payment/services/school-access-entitlement.service';
import { SchoolPaymentService } from '../school_payment/services/school-payment.service';

export interface SchoolPaymentAccessResult {
  accessMode: string;
  schoolPaymentStatus: string;
  subscriptionStatus: string;
  schoolSubscriptionActive: boolean;
  studentPaymentRequired: boolean;
  studentPaymentStatus: string;
  canAccessDashboard: boolean;
  accessMessage: string;
}

@Injectable()
export class SchoolPaymentAccessService {
  constructor(
    private readonly schoolAccessEntitlementService: SchoolAccessEntitlementService,

    @Inject(forwardRef(() => SchoolPaymentService))
    private readonly schoolPaymentService: SchoolPaymentService,
  ) {}

  async evaluateSchoolDashboardAccess(
    schoolId: Types.ObjectId,
    accessMode: string,
    role: string,
  ): Promise<SchoolPaymentAccessResult> {
    // Legacy STUDENT_PIN mode remains supported for now.
    if (accessMode === 'STUDENT_PIN') {
      const isStaff = ['OWNER', 'ADMIN', 'TEACHER'].includes(role);

      return {
        accessMode,
        schoolPaymentStatus: 'NOT_REQUIRED',
        subscriptionStatus: 'NOT_REQUIRED',
        schoolSubscriptionActive: false,
        studentPaymentRequired: role === 'STUDENT',
        studentPaymentStatus:
          role === 'STUDENT' ? 'PIN_REQUIRED' : 'NOT_REQUIRED',
        canAccessDashboard: isStaff,
        accessMessage: isStaff
          ? 'School staff can access the dashboard. Students need an individual access PIN.'
          : 'An individual student access PIN is required.',
      };
    }

    if (accessMode !== 'SCHOOL_SUBSCRIPTION') {
      return this.buildDeniedResult(
        accessMode,
        'UNSUPPORTED_ACCESS_MODE',
        'The school access mode is not supported.',
      );
    }

    // Check the school's annual subscription.
    let entitlement: SchoolAccessEntitlementDocument | null = null;

    try {
      entitlement =
        await this.schoolAccessEntitlementService.findActiveSchoolSubscription(
          schoolId,
        );
    } catch (error: unknown) {
      if (!(error instanceof NotFoundException)) {
        throw error;
      }
    }

    // An active entitlement exists.
    if (entitlement) {
      const latestPayment =
        await this.schoolPaymentService.findSchoolPaymentById(
          entitlement.schoolPaymentId,
          schoolId,
        );

      return {
        accessMode,
        schoolPaymentStatus: latestPayment?.status ?? 'CONFIRMED',
        subscriptionStatus: 'ACTIVE',
        schoolSubscriptionActive: true,
        studentPaymentRequired: false,
        studentPaymentStatus: 'NOT_REQUIRED',
        canAccessDashboard: true,
        accessMessage:
          'Your school subscription is active. You can access the dashboard.',
      };
    }

    // No active entitlement: inspect the latest school subscription payment.
    const latestPayment =
      await this.schoolPaymentService.findLatestSchoolAccessPayment(schoolId);

    const schoolPaymentStatus = latestPayment?.status ?? 'NOT_PURCHASED';

    const subscriptionStatus = this.getSubscriptionStatus(
      latestPayment?.status,
    );

    return {
      accessMode,
      schoolPaymentStatus,
      subscriptionStatus,
      schoolSubscriptionActive: false,
      studentPaymentRequired: false,
      studentPaymentStatus: 'NOT_REQUIRED',
      canAccessDashboard: true,
      accessMessage: this.getAccessMessage(
        latestPayment?.status,
        latestPayment?.fulfillmentStatus,
      ),
    };

    // const entitlement =
    //   await this.schoolAccessEntitlementService.findActiveSchoolSubscription(
    //     schoolId,
    //   );

    // if (entitlement) {
    //   const latestPayment =
    //     await this.schoolPaymentService.findSchoolPaymentById(
    //       entitlement.schoolPaymentId,
    //       schoolId,
    //     );

    //   return {
    //     accessMode,
    //     schoolPaymentStatus: latestPayment?.status ?? 'CONFIRMED',
    //     subscriptionStatus: 'ACTIVE',
    //     schoolSubscriptionActive: true,
    //     studentPaymentRequired: false,
    //     studentPaymentStatus: 'NOT_REQUIRED',
    //     canAccessDashboard: true,
    //     accessMessage:
    //       'Your school subscription is active. You can access the dashboard.',
    //   };
    // }

    // const latestPayment =
    //   await this.schoolPaymentService.findLatestSchoolAccessPayment(schoolId);

    // const schoolPaymentStatus = latestPayment?.status ?? 'NOT_PURCHASED';

    // const subscriptionStatus = this.getSubscriptionStatus(
    //   latestPayment?.status,
    // );

    // return {
    //   accessMode,
    //   schoolPaymentStatus,
    //   subscriptionStatus,
    //   schoolSubscriptionActive: false,
    //   studentPaymentRequired: false,
    //   studentPaymentStatus: 'NOT_REQUIRED',
    //   canAccessDashboard: false,
    //   accessMessage: this.getAccessMessage(
    //     latestPayment?.status,
    //     latestPayment?.fulfillmentStatus,
    //   ),
    // };
  }

  private getSubscriptionStatus(paymentStatus?: string): string {
    switch (paymentStatus) {
      case 'PENDING_PAYMENT':
        return 'PAYMENT_PENDING';

      case 'PAYMENT_SUBMITTED':
        return 'PAYMENT_SUBMITTED';

      case 'CONFIRMED':
        return 'AWAITING_ACTIVATION';

      case 'REJECTED':
        return 'REJECTED';

      case 'CANCELLED':
        return 'CANCELLED';

      case 'EXPIRED':
        return 'EXPIRED';

      default:
        return 'NOT_PURCHASED';
    }
  }

  private getAccessMessage(
    paymentStatus?: string,
    fulfillmentStatus?: string,
  ): string {
    if (!paymentStatus) {
      return 'Your school subscription payment is required before accessing the dashboard.';
    }

    if (paymentStatus === 'PENDING_PAYMENT') {
      return 'Your school subscription payment is pending. Please complete the bank transfer and submit your payment evidence.';
    }

    if (paymentStatus === 'PAYMENT_SUBMITTED') {
      return 'Your payment evidence has been submitted and is awaiting verification.';
    }

    if (paymentStatus === 'CONFIRMED') {
      if (fulfillmentStatus === 'COMPLETED') {
        return 'Your payment is confirmed, but your school subscription is not currently active. Please contact support if this persists.';
      }

      return 'Your payment is confirmed. Your school subscription activation is being processed.';
    }

    if (paymentStatus === 'REJECTED') {
      return 'Your payment was rejected. Please review the payment details and submit a new request.';
    }

    if (paymentStatus === 'CANCELLED') {
      return 'Your payment request was cancelled. Please create a new payment request.';
    }

    if (paymentStatus === 'EXPIRED') {
      return 'Your payment request has expired. Please create a new payment request.';
    }

    return 'Your school subscription is not active. Please visit the payments page.';
  }

  private buildDeniedResult(
    accessMode: string,
    status: string,
    message: string,
  ): SchoolPaymentAccessResult {
    return {
      accessMode,
      schoolPaymentStatus: 'NOT_PURCHASED',
      subscriptionStatus: status,
      schoolSubscriptionActive: false,
      studentPaymentRequired: false,
      studentPaymentStatus: 'NOT_REQUIRED',
      canAccessDashboard: false,
      accessMessage: message,
    };
  }
}
