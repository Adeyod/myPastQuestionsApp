import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Types } from 'mongoose';

import { SchoolAccessEntitlementService } from '../../modules/school_payment/services/school-access-entitlement.service';
import { SKIP_SCHOOL_SUBSCRIPTION_KEY } from '../decorators/skip-school-subscription.decorator';

interface SchoolSubscriptionRequest {
  user?: {
    sub: string | Types.ObjectId;
    role: string;
  };
  school?: {
    _id: Types.ObjectId;
  };
}

@Injectable()
export class SchoolSubscriptionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly schoolAccessEntitlementService: SchoolAccessEntitlementService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const skipSubscription = this.reflector.getAllAndOverride<boolean>(
      SKIP_SCHOOL_SUBSCRIPTION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (skipSubscription) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<SchoolSubscriptionRequest>();

    if (!request.user?.sub) {
      throw new UnauthorizedException({
        message: 'Authentication required.',
        success: false,
        status: 401,
      });
    }

    const schoolId = request.school?._id;

    if (!schoolId || !Types.ObjectId.isValid(schoolId.toString())) {
      throw new ForbiddenException({
        message: 'School context is required.',
        success: false,
        status: 403,
      });
    }

    try {
      await this.schoolAccessEntitlementService.findActiveSchoolSubscription(
        schoolId,
      );

      return true;
    } catch (error: unknown) {
      if (error instanceof NotFoundException) {
        throw new ForbiddenException({
          message:
            'Your school does not have an active subscription. Please renew your subscription to access this feature.',
          success: false,
          status: 403,
        });
      }

      throw error;
    }
  }
}
