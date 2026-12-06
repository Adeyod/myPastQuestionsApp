import { BadRequestException, Injectable } from '@nestjs/common';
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
    if (!data.schoolPaymentId) {
      throw new BadRequestException({
        message: 'School payment ID is required to create an entitlement.',
        success: false,
        status: 400,
      });
    }

    try {
      const response = await this.entitlementModel.findOneAndUpdate(
        { schoolPaymentId: data.schoolPaymentId },
        { $setOnInsert: data },
        {
          returnDocument: 'after',
          upsert: true,
          runValidators: true,
        },
      );

      if (!response) {
        throw new BadRequestException({
          message: 'Unable to create school subscription entitlement.',
          success: false,
          status: 400,
        });
      }

      return response;
    } catch (error: unknown) {
      const mongoError = error as { code?: number };

      if (mongoError.code === 11000) {
        const existing = await this.entitlementModel.findOne({
          schoolPaymentId: data.schoolPaymentId,
        });

        if (existing) {
          return existing;
        }
      }

      throw error;
    }
  }

  async findLatestSchoolSubscription(
    schoolId: Types.ObjectId,
  ): Promise<SchoolAccessEntitlementDocument | null> {
    const response = await this.entitlementModel
      .findOne({ schoolId, status: SchoolEntitlementStatus.ACTIVE })
      .sort({ endsAt: -1 })
      .exec();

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
        endsAt: { $gt: now },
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

  async findActiveSchoolSubscription(
    schoolId: Types.ObjectId,
  ): Promise<SchoolAccessEntitlementDocument | null> {
    const now = new Date();

    const response = await this.entitlementModel
      .findOne({
        schoolId,
        status: SchoolEntitlementStatus.ACTIVE,
        startsAt: { $lte: now },
        endsAt: { $gt: now },
      })
      .sort({ endsAt: -1 });

    return response;
  }

  async findSchoolSubscriptionWithAvailableSeats(
    schoolId: Types.ObjectId,
  ): Promise<SchoolAccessEntitlementDocument | null> {
    const now = new Date();

    const response = await this.entitlementModel
      .findOne({
        schoolId,
        status: SchoolEntitlementStatus.ACTIVE,
        startsAt: { $lte: now },
        endsAt: { $gt: now },
        $expr: { $lt: ['$seatsConsumed', '$seatsPurchased'] },
      })
      .sort({ endsAt: -1 });

    return response;
  }
}
