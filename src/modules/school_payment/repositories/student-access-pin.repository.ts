import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  StudentAccessPinSource,
  StudentAccessPinStatus,
} from '../enums/school-payment.enum';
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

  async createOrFindByPaymentAndBatchIndex(
    schoolPaymentId: Types.ObjectId,
    batchIndex: number,
    data: Partial<StudentAccessPin>,
  ): Promise<StudentAccessPinDocument> {
    const response = await this.studentAccessPinModel
      .findOneAndUpdate(
        { schoolPaymentId, batchIndex },
        { $setOnInsert: data },
        {
          upsert: true,
          returnDocument: 'after',
          runValidators: true,
          setDefaultsOnInsert: true,
        },
      )
      .select('+encryptedPin');

    return response;
  }

  async findBySchoolPaymentId(
    schoolPaymentId: Types.ObjectId,
  ): Promise<StudentAccessPinDocument[]> {
    const response = await this.studentAccessPinModel
      .find({
        schoolPaymentId,
      })
      .select('+encryptedPin')
      .sort({ batchIndex: 1 });

    return response;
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

  async findStudentPinsForUser(
    schoolId: Types.ObjectId,
    userId: Types.ObjectId,
    paymentIds: Types.ObjectId[],
  ): Promise<StudentAccessPinDocument[]> {
    const conditions: Record<string, any>[] = [{ assignedToUserId: userId }];

    if (paymentIds.length > 0) {
      conditions.push({ schoolPaymentId: { $in: paymentIds } });
    }

    const response = await this.studentAccessPinModel
      .find({
        schoolId,
        $or: conditions,
      })
      .select('-pinHash')
      .populate('academicSessionId', 'sessionName sectionName')
      .populate('academicPeriodId', 'periodName periodNumber')
      .populate('assignedToUserId', 'firstName lastName email')
      .populate('redeemedByMembershipId', 'role')
      .sort({ createdAt: -1 });

    return response;
  }

  async findSchoolBatchPins(
    schoolId: Types.ObjectId,
  ): Promise<StudentAccessPinDocument[]> {
    const response = await this.studentAccessPinModel
      .find({
        schoolId,
        source: StudentAccessPinSource.SCHOOL_BATCH,
      })
      .select('-pinHash')
      .populate('academicSessionId', 'sessionName sectionName')
      .populate('academicPeriodId', 'periodName periodNumber')
      .populate('assignedToUserId', 'firstName lastName email')
      .populate('redeemedByMembershipId', 'role')
      .sort({ createdAt: -1 });

    return response;
  }
}
