import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, UpdateWriteOpResult } from 'mongoose';
import { SchoolEntitlementStatus } from '../enums/school-payment.enum';
import {
  SchoolAccessEntitlement,
  SchoolAccessEntitlementDocument,
} from '../schemas/school-access-entitlement.schema';

@Injectable()
export class SchoolAccessEntitlementRepository {
  constructor(
    @InjectModel(SchoolAccessEntitlement.name)
    private readonly entitlementModel: Model<SchoolAccessEntitlementDocument>,
  ) {}

  async createSchoolAccessEntitlement(
    data: Partial<SchoolAccessEntitlement>,
  ): Promise<SchoolAccessEntitlementDocument> {
    const response = await new this.entitlementModel(data).save();

    return response;
  }

  async findSchoolPeriodSessionLevelEntitlement(
    schoolId: Types.ObjectId,
    academicSessionId: Types.ObjectId,
    academicPeriodId: Types.ObjectId,
  ): Promise<SchoolAccessEntitlementDocument | null> {
    const now = new Date();

    const response = await this.entitlementModel
      .findOne({
        schoolId,
        academicSessionId,
        academicPeriodId: academicPeriodId,
        status: SchoolEntitlementStatus.ACTIVE,
        startsAt: { $lte: now },
        endsAt: { $gte: now },
      })
      .sort({ endsAt: -1 });

    return response;
  }
  async findSchoolSessionLevelEntitlement(
    schoolId: Types.ObjectId,
    academicSessionId: Types.ObjectId,
  ): Promise<SchoolAccessEntitlementDocument | null> {
    const now = new Date();

    const response = await this.entitlementModel
      .findOne({
        schoolId,
        academicSessionId,
        academicPeriodId: null,
        status: SchoolEntitlementStatus.ACTIVE,
        startsAt: { $lte: now },
        endsAt: { $gte: now },
      })
      .sort({ endsAt: -1 });

    return response;
  }
  async findSchoolAccessEntitlement(
    schoolId: Types.ObjectId,
    academicSessionId: Types.ObjectId,
    academicPeriodId?: Types.ObjectId,
  ): Promise<SchoolAccessEntitlementDocument | null> {
    const now = new Date();

    const response = await this.entitlementModel.findOne({
      schoolId,
      academicSessionId,
      // ...(academicPeriodId ? { academicPeriodId } : {}),
      academicPeriodId: academicPeriodId ?? null,
      status: SchoolEntitlementStatus.ACTIVE,
      startsAt: { $lte: now },
      endsAt: { $gte: now },
      $expr: { $lt: ['$seatsConsumed', '$seatsPurchased'] },
    });

    return response;
  }

  async findSchoolAccessEntitlementAndUpdate(
    entitlement: SchoolAccessEntitlementDocument,
  ): Promise<SchoolAccessEntitlementDocument | null> {
    const now = new Date();

    const response = await this.entitlementModel.findOneAndUpdate(
      {
        _id: entitlement._id,
        status: SchoolEntitlementStatus.ACTIVE,
        startsAt: { $lte: now },
        endsAt: { $gte: now },
        $expr: { $lt: ['$seatsConsumed', '$seatsPurchased'] },
      },
      { $inc: { seatsConsumed: 1 } },
      { returnDocument: 'after' },
    );

    return response;
  }

  async findSchoolAccessEntitlementAndDecreaseSeatConsumed(
    entitlementId: Types.ObjectId,
  ): Promise<UpdateWriteOpResult | null> {
    const response = await this.entitlementModel.updateOne(
      {
        _id: entitlementId,
        seatsConsumed: { $gt: 0 },
      },
      {
        $inc: { seatsConsumed: -1 },
      },
    );

    return response;
  }
}
