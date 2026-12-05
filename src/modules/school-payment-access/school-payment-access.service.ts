import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { Types } from 'mongoose';
import { AcademicPeriodsService } from '../academic-periods/academic-periods.service';
import { AcademicSessionsService } from '../academic-sessions/academic-sessions.service';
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
    private readonly academicSessionsService: AcademicSessionsService,
    private readonly academicPeriodService: AcademicPeriodsService,
    private readonly schoolAccessEntitlementService: SchoolAccessEntitlementService,

    @Inject(forwardRef(() => SchoolPaymentService))
    private readonly schoolPaymentService: SchoolPaymentService,
  ) {}

  async evaluateSchoolDashboardAccess(
    schoolId: Types.ObjectId,
    accessMode: string,
    role: string,
  ): Promise<SchoolPaymentAccessResult> {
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

    const now = new Date();

    const activeSession =
      await this.academicSessionsService.getSchoolActiveAcademicSession(
        schoolId.toString(),
      );

    const activePeriod =
      await this.academicPeriodService.findActiveAcademicPeriodInASession(
        schoolId.toString(),
        activeSession._id.toString(),
      );

    let entitlement =
      await this.schoolAccessEntitlementService.findSchoolSessionLevelEntitlement(
        schoolId,
        activeSession._id,
      );

    if (!entitlement && activePeriod) {
      entitlement =
        await this.schoolAccessEntitlementService.findSchoolPeriodSessionLevelEntitlement(
          schoolId,
          activeSession._id,
          activePeriod._id,
        );
    }

    const applicablePeriodIds: (Types.ObjectId | null)[] = activePeriod
      ? [null, activePeriod._id]
      : [null];

    const latestPayment = entitlement
      ? await this.schoolPaymentService.findSchoolPaymentById(
          entitlement.schoolPaymentId,
          schoolId,
        )
      : await this.schoolPaymentService.findLatestSchoolAccessPayment(
          schoolId,
          activeSession._id,
          applicablePeriodIds,
        );

    const schoolPaymentStatus = latestPayment?.status ?? 'NOT_PURCHASED';

    if (entitlement) {
      return {
        accessMode,
        schoolPaymentStatus,
        subscriptionStatus: 'ACTIVE',
        schoolSubscriptionActive: true,
        studentPaymentRequired: false,
        studentPaymentStatus: 'NOT_REQUIRED',
        canAccessDashboard: true,
        accessMessage:
          'Your school subscription is active. You can access the dashboard.',
      };
    }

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
      canAccessDashboard: false,
      accessMessage: this.getAccessMessage(
        latestPayment?.status,
        latestPayment?.fulfillmentStatus,
      ),
    };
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
        return 'Your payment is confirmed. Redeem your school activation PIN to activate the subscription.';
      }

      return 'Your payment is confirmed. Your school activation PIN is being prepared.';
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
