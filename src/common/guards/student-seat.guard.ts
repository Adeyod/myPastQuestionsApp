import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Types } from 'mongoose';

import { SchoolRole } from '../../modules/school-memberships/schemas/school-membership.schema';
import { SchoolSeatAllocationRepository } from '../../modules/school_payment/repositories/school-seat-allocation.repository';
import { SchoolAccessEntitlementService } from '../../modules/school_payment/services/school-access-entitlement.service';

interface StudentSeatRequest {
  user?: {
    sub: string | Types.ObjectId;
    role: string;
  };
  school?: {
    _id: Types.ObjectId;
  };
  schoolMembership?: {
    _id: Types.ObjectId;
  };
}

@Injectable()
export class StudentSeatGuard implements CanActivate {
  constructor(
    private readonly schoolAccessEntitlementService: SchoolAccessEntitlementService,
    private readonly schoolSeatAllocationRepository: SchoolSeatAllocationRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<StudentSeatRequest>();

    if (!request.user?.sub) {
      throw new UnauthorizedException({
        message: 'Authentication required.',
        success: false,
        status: 401,
      });
    }

    // Only students require an allocated seat.
    if (request.user.role !== SchoolRole.STUDENT) {
      return true;
    }

    const schoolId = request.school?._id;
    const membershipId = request.schoolMembership?._id;

    if (!schoolId || !membershipId) {
      throw new ForbiddenException({
        message: 'School membership context is required.',
        success: false,
        status: 403,
      });
    }

    let entitlement;

    try {
      entitlement =
        await this.schoolAccessEntitlementService.findActiveSchoolSubscription(
          schoolId,
        );
    } catch (error: unknown) {
      if (error instanceof NotFoundException) {
        throw new ForbiddenException({
          message: 'Your school does not have an active subscription.',
          success: false,
          status: 403,
        });
      }

      throw error;
    }

    const allocation =
      await this.schoolSeatAllocationRepository.findSchoolSeatAllocation(
        entitlement._id,
        membershipId,
      );

    if (!allocation) {
      throw new ForbiddenException({
        message:
          'You do not have an allocated student seat under the current school subscription. Please contact your school administrator.',
        success: false,
        status: 403,
      });
    }

    return true;
  }
}
