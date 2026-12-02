import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  StudentAccessEntitlement,
  StudentAccessEntitlementDocument,
} from '../schemas/student-access-entitlement.schema';

@Injectable()
export class StudentAccessEntitlementRepository {
  constructor(
    @InjectModel(StudentAccessEntitlement.name)
    private readonly entitlementModel: Model<StudentAccessEntitlementDocument>,
  ) {}

  async createStudentAccessEntitlement(
    data: Partial<StudentAccessEntitlement>,
  ): Promise<StudentAccessEntitlementDocument> {
    const response = await new this.entitlementModel(data).save();

    return response;
  }
}
