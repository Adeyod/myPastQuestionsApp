import { Injectable } from '@nestjs/common';
import { Types } from 'mongoose';
import { SchoolAccessEntitlementRepository } from '../repositories/school-access-entitlement.repository';

@Injectable()
export class SchoolAccessEntitlementService {
  constructor(
    private readonly schoolAccessEntitlementRepository: SchoolAccessEntitlementRepository,
  ) {}

  async findSchoolSessionLevelEntitlement(
    schoolId: Types.ObjectId,
    academicSessionId: Types.ObjectId,
  ) {
    const response =
      await this.schoolAccessEntitlementRepository.findSchoolSessionLevelEntitlement(
        schoolId,
        academicSessionId,
      );

    return response;
  }
  async findSchoolPeriodSessionLevelEntitlement(
    schoolId: Types.ObjectId,
    academicSessionId: Types.ObjectId,
    academicPeriodId: Types.ObjectId,
  ) {
    const response =
      await this.schoolAccessEntitlementRepository.findSchoolPeriodSessionLevelEntitlement(
        schoolId,
        academicSessionId,
        academicPeriodId,
      );

    return response;
  }
}
