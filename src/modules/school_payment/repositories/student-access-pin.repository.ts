import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { StudentAccessPinStatus } from '../enums/school-payment.enum';
import {
  StudentAccessPin,
  StudentAccessPinDocument,
} from '../schemas/student-access-pin.schema';

@Injectable()
export class StudentAccessPinRepository {
  constructor(
    @InjectModel(StudentAccessPin.name)
    private readonly studentAccessPinModel: Model<StudentAccessPinDocument>,
  ) {}

  async createMany(
    data: Partial<StudentAccessPin>[],
  ): Promise<StudentAccessPinDocument[]> {
    const response = await this.studentAccessPinModel.insertMany(data);

    return response as unknown as StudentAccessPinDocument[];
  }

  async findByHash(
    schoolId: Types.ObjectId,
    pinHash: string,
  ): Promise<StudentAccessPinDocument | null> {
    const response = await this.studentAccessPinModel.findOne({
      schoolId,
      pinHash,
    });

    return response;
  }

  async redeem(
    pinHash: string,
    userId: Types.ObjectId,
    schoolId: Types.ObjectId,
    membershipId: Types.ObjectId,
  ): Promise<StudentAccessPinDocument | null> {
    const response = await this.studentAccessPinModel.findOneAndUpdate(
      {
        schoolId,
        pinHash,
        status: StudentAccessPinStatus.AVAILABLE,
        $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
      },
      {
        $set: {
          status: StudentAccessPinStatus.REDEEMED,
          assignedToUserId: userId,
          redeemedByMembershipId: membershipId ?? null,
          redeemedAt: new Date(),
        },
      },
      { returnDocument: 'after' },
    );

    return response;
  }
}
