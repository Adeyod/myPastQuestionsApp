import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { SchoolAccessPinStatus } from '../enums/school-payment.enum';
import {
  SchoolAccessPin,
  SchoolAccessPinDocument,
} from '../schemas/school-access-pin.schema';

@Injectable()
export class SchoolAccessPinRepository {
  constructor(
    @InjectModel(SchoolAccessPin.name)
    private readonly schoolAccessPinModel: Model<SchoolAccessPinDocument>,
  ) {}

  async createSchoolAccessPin(
    data: Partial<SchoolAccessPin>,
  ): Promise<SchoolAccessPinDocument> {
    const response = await new this.schoolAccessPinModel(data).save();

    return response;
  }

  async findSchoolAccessPinByHash(
    schoolId: Types.ObjectId,
    pinHash: string,
  ): Promise<SchoolAccessPinDocument | null> {
    const response = await this.schoolAccessPinModel.findOne({
      schoolId,
      pinHash,
    });

    return response;
  }

  async redeemSchoolAccessPin(
    pinHash: string,
    schoolId: Types.ObjectId,
    userId: Types.ObjectId,
  ): Promise<SchoolAccessPinDocument | null> {
    const response = await this.schoolAccessPinModel.findOneAndUpdate(
      {
        pinHash,
        schoolId,
        status: SchoolAccessPinStatus.ISSUED,
        $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
      },
      {
        $set: {
          status: 'REDEEMED',
          redeemedBy: userId,
          redeemedAt: new Date(),
        },
      },
      { returnDocument: 'after' },
    );

    return response;
  }
}
