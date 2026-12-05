import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  SchoolPaymentPurchaseType,
  SchoolPaymentStatus,
} from '../enums/school-payment.enum';
import {
  SchoolPayment,
  SchoolPaymentDocument,
} from '../schemas/school-payment.schema';

@Injectable()
export class SchoolPaymentRepository {
  constructor(
    @InjectModel(SchoolPayment.name)
    private readonly schoolPaymentModel: Model<SchoolPaymentDocument>,
  ) {}

  async createSchoolPayment(
    data: Partial<SchoolPayment>,
  ): Promise<SchoolPaymentDocument> {
    const response = await new this.schoolPaymentModel(data).save();

    return response;
  }

  async findById(id: Types.ObjectId): Promise<SchoolPaymentDocument | null> {
    const response = await this.schoolPaymentModel.findById(id);

    return response;
  }
  async findSchoolPaymentById(
    id: Types.ObjectId,
    schoolId: Types.ObjectId,
  ): Promise<SchoolPaymentDocument | null> {
    const response = await this.schoolPaymentModel.findOne({
      _id: id,
      schoolId,
    });

    return response;
  }

  async findSchoolPaymentByIdAndUpdate(
    id: Types.ObjectId,
    schoolId: Types.ObjectId,
    update: Record<string, any>,
  ): Promise<SchoolPaymentDocument | null> {
    const response = await this.schoolPaymentModel.findOneAndUpdate(
      {
        _id: id,
        schoolId,
      },

      update,
      { returnDocument: 'after' },
    );

    return response;
  }

  async findSchoolPaymentByIdAndStatus(
    id: Types.ObjectId,
    schoolId: Types.ObjectId,
    status: SchoolPaymentStatus,
  ): Promise<SchoolPaymentDocument | null> {
    const response = await this.schoolPaymentModel.findOne({
      _id: id,
      schoolId,
      status,
    });

    return response;
  }

  async findSchoolPaymentsForUser(
    membershipId: Types.ObjectId,
    schoolId: Types.ObjectId,
  ): Promise<SchoolPaymentDocument[]> {
    const response = await this.schoolPaymentModel
      .find({ schoolId, payerMembershipId: membershipId })
      .sort({ createdAt: -1 });

    return response;
  }

  async findPendingPayments(): Promise<SchoolPaymentDocument[]> {
    const response = await this.schoolPaymentModel
      .find({
        status: {
          $in: [
            SchoolPaymentStatus.PENDING_PAYMENT,
            SchoolPaymentStatus.PAYMENT_SUBMITTED,
          ],
        },
      })
      .sort({ createdAt: 1 });

    return response;
  }
  async findPendingSchoolPayments(
    schoolId: Types.ObjectId,
  ): Promise<SchoolPaymentDocument[]> {
    const response = await this.schoolPaymentModel
      .find({
        schoolId,
        status: {
          $in: [
            SchoolPaymentStatus.PENDING_PAYMENT,
            SchoolPaymentStatus.PAYMENT_SUBMITTED,
          ],
        },
      })
      .sort({ createdAt: 1 });

    return response;
  }

  async findSchoolPayments(
    schoolId: Types.ObjectId,
  ): Promise<SchoolPaymentDocument[]> {
    const response = await this.schoolPaymentModel
      .find({
        schoolId,
      })
      .sort({ createdAt: 1 });

    return response;
  }

  async findSchoolPaymentByTransferReference(
    reference: string,
    schoolId: Types.ObjectId,
  ): Promise<SchoolPaymentDocument | null> {
    const response = await this.schoolPaymentModel.findOne({
      schoolId,
      bankTransferReference: reference,
    });

    return response;
  }

  async findSchoolPaymentByIdAndStatusAndUpdate(
    id: Types.ObjectId,
    status: SchoolPaymentStatus,
    update: Record<string, any>,
  ): Promise<SchoolPaymentDocument | null> {
    const response = await this.schoolPaymentModel.findOneAndUpdate(
      { _id: id, status },
      { $set: update },
      { returnDocument: 'after', runValidators: true },
    );

    return response;
  }

  async findLatestSchoolAccessPayment(
    schoolId: Types.ObjectId,
    academicSessionId: Types.ObjectId,
    academicPeriodIds: (Types.ObjectId | null)[],
  ): Promise<SchoolPaymentDocument | null> {
    const response = await this.schoolPaymentModel
      .findOne({
        schoolId,
        purchaseType: SchoolPaymentPurchaseType.SCHOOL_ACCESS,
        academicSessionId,
        academicPeriodId: { $in: academicPeriodIds },
      })
      .sort({ createdAt: -1 })
      .exec();

    return response;
  }
}
