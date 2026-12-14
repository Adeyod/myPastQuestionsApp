import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';
import { QueryWithPaginationDto } from '../../../common/dto/query-with-pagination';
import {
  SchoolPaymentFulfillmentStatus,
  SchoolPaymentPayerType,
  SchoolPaymentProofStatus,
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

  async submitPaymentEvidence(
    id: Types.ObjectId,
    schoolId: Types.ObjectId,
    transferPayerName: string,
    imageEvidence: {
      url: string;
      publicUrl: string;
    },
    session: ClientSession,
  ): Promise<SchoolPaymentDocument | null> {
    const response = await this.schoolPaymentModel.findOneAndUpdate(
      {
        _id: id,
        schoolId,
        status: SchoolPaymentStatus.PENDING_PAYMENT,
      },
      {
        $set: {
          status: SchoolPaymentStatus.PAYMENT_SUBMITTED,
          proofStatus: SchoolPaymentProofStatus.SUBMITTED,
          transferPayerName,
          imageEvidence,
          paymentSubmittedAt: new Date(),
        },
      },
      {
        returnDocument: 'after',
        runValidators: true,
        session,
      },
    );

    return response;
  }

  async confirmSubmittedPayment(
    id: Types.ObjectId,
    adminUserId: Types.ObjectId,
    adminNote?: string,
  ): Promise<SchoolPaymentDocument | null> {
    const response = await this.schoolPaymentModel.findOneAndUpdate(
      {
        _id: id,
        status: SchoolPaymentStatus.PAYMENT_SUBMITTED,
      },
      {
        $set: {
          status: SchoolPaymentStatus.CONFIRMED,
          proofStatus: SchoolPaymentProofStatus.ACCEPTED,
          confirmedBy: adminUserId,
          confirmedAt: new Date(),
          adminNote: adminNote?.trim() || null,
          fulfillmentStatus: SchoolPaymentFulfillmentStatus.PENDING,
        },
      },
      {
        returnDocument: 'after',
        runValidators: true,
      },
    );

    return response;
  }

  async rejectSubmittedPayment(
    id: Types.ObjectId,
    adminUserId: Types.ObjectId,
    rejectionReason: string,
  ): Promise<SchoolPaymentDocument | null> {
    const response = await this.schoolPaymentModel.findOneAndUpdate(
      {
        _id: id,
        status: SchoolPaymentStatus.PAYMENT_SUBMITTED,
      },
      {
        $set: {
          status: SchoolPaymentStatus.REJECTED,
          proofStatus: SchoolPaymentProofStatus.REJECTED,
          rejectedBy: adminUserId,
          rejectedAt: new Date(),
          rejectionReason: rejectionReason.trim(),
        },
      },
      {
        returnDocument: 'after',
        runValidators: true,
      },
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
    dto: QueryWithPaginationDto,
  ): Promise<{
    paymentObj: SchoolPaymentDocument[];
    totalPages: number;
    totalCount: number;
  }> {
    const { page, limit, searchParams } = dto;

    let query = this.schoolPaymentModel.find({
      schoolId,
      payerMembershipId: membershipId,
    });

    if (searchParams) {
      const regex = new RegExp(searchParams, 'i');

      query = query.where({
        $or: [
          { payerType: { $regex: regex } },
          { purchaseType: { $regex: regex } },
          { bankDetails: { $regex: regex } },
          { rejectionReason: { $regex: regex } },
          { adminNote: { $regex: regex } },
        ],
      });
    }

    const count = await query.clone().countDocuments();
    let pages = 0;

    if (page !== undefined && limit !== undefined && count !== 0) {
      const offset = (page - 1) * limit;

      query = query.skip(offset).limit(limit);
      pages = Math.ceil(count / limit);

      if (page > pages) {
        throw new NotFoundException({
          message: 'Page not found.',
          success: false,
          status: 404,
        });
      }
    }

    const myPayments = await query.sort({ createdAt: -1 });

    if (myPayments.length === 0) {
      throw new NotFoundException({
        message: 'Payments not found.',
        success: false,
        status: 404,
      });
    }

    const response = {
      totalCount: count,
      totalPages: pages,
      paymentObj: myPayments,
    };

    return response;
  }

  async findPendingPayments(dto: QueryWithPaginationDto): Promise<{
    paymentObj: SchoolPaymentDocument[];
    totalPages: number;
    totalCount: number;
  }> {
    const { page, limit, searchParams } = dto;
    let query = this.schoolPaymentModel.find({
      payerType: SchoolPaymentPayerType.SCHOOL,
      purchaseType: SchoolPaymentPurchaseType.SCHOOL_ACCESS,
      status: {
        $in: [
          SchoolPaymentStatus.PENDING_PAYMENT,
          SchoolPaymentStatus.PAYMENT_SUBMITTED,
        ],
      },
    });

    if (searchParams) {
      const regex = new RegExp(searchParams, 'i');

      query = query.where({
        $or: [
          { payerType: { $regex: regex } },
          { purchaseType: { $regex: regex } },
          { bankDetails: { $regex: regex } },
          { rejectionReason: { $regex: regex } },
          { adminNote: { $regex: regex } },
        ],
      });
    }

    const count = await query.clone().countDocuments();
    let pages = 0;

    if (page !== undefined && limit !== undefined && count !== 0) {
      const offset = (page - 1) * limit;

      query = query.skip(offset).limit(limit);
      pages = Math.ceil(count / limit);

      if (page > pages) {
        throw new NotFoundException({
          message: 'Page not found.',
          success: false,
          status: 404,
        });
      }
    }

    const myPayments = await query.sort({ createdAt: -1 }).populate({
      path: 'schoolId',
      select: '_id schoolName subDomain',
    });

    if (myPayments.length === 0) {
      throw new NotFoundException({
        message: 'Payments not found.',
        success: false,
        status: 404,
      });
    }

    const response = {
      totalCount: count,
      totalPages: pages,
      paymentObj: myPayments,
    };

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
    dto: QueryWithPaginationDto,
  ): Promise<{
    paymentObj: SchoolPaymentDocument[];
    totalPages: number;
    totalCount: number;
  }> {
    const { page, limit, searchParams } = dto;

    let query = this.schoolPaymentModel.find({ schoolId });

    if (searchParams) {
      const regex = new RegExp(searchParams, 'i');

      query = query.where({
        $or: [
          { payerType: { $regex: regex } },
          { purchaseType: { $regex: regex } },
          { bankDetails: { $regex: regex } },
          { rejectionReason: { $regex: regex } },
          { adminNote: { $regex: regex } },
        ],
      });
    }

    const count = await query.clone().countDocuments();
    let pages = 0;

    if (page !== undefined && limit !== undefined && count !== 0) {
      const offset = (page - 1) * limit;

      query = query.skip(offset).limit(limit);
      pages = Math.ceil(count / limit);

      if (page > pages) {
        throw new NotFoundException({
          message: 'Page not found.',
          success: false,
          status: 404,
        });
      }
    }

    const myPayments = await query.sort({ createdAt: -1 });

    if (myPayments.length === 0) {
      throw new NotFoundException({
        message: 'Payments not found.',
        success: false,
        status: 404,
      });
    }

    const response = {
      totalCount: count,
      totalPages: pages,
      paymentObj: myPayments,
    };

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
    update: Partial<SchoolPayment>,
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
  ): Promise<SchoolPaymentDocument | null> {
    const response = await this.schoolPaymentModel
      .findOne({
        schoolId,
        payerType: SchoolPaymentPayerType.SCHOOL,
        purchaseType: SchoolPaymentPurchaseType.SCHOOL_ACCESS,
      })
      .sort({ createdAt: -1 })
      .exec();

    return response;
  }

  async findOutstandingSchoolAccessPayment(
    schoolId: Types.ObjectId,
  ): Promise<SchoolPaymentDocument | null> {
    const response = await this.schoolPaymentModel
      .findOne({
        schoolId,
        payerType: SchoolPaymentPayerType.SCHOOL,
        purchaseType: SchoolPaymentPurchaseType.SCHOOL_ACCESS,
        status: {
          $in: [
            SchoolPaymentStatus.PENDING_PAYMENT,
            SchoolPaymentStatus.PAYMENT_SUBMITTED,
          ],
        },
      })
      .sort({ createdAt: -1 })
      .exec();

    return response;
  }

  async startPaymentFulfillment(
    id: Types.ObjectId,
  ): Promise<SchoolPaymentDocument | null> {
    const response = await this.schoolPaymentModel.findOneAndUpdate(
      {
        _id: id,
        status: SchoolPaymentStatus.CONFIRMED,
        fulfillmentStatus: {
          $in: [
            SchoolPaymentFulfillmentStatus.PENDING,
            SchoolPaymentFulfillmentStatus.FAILED,
          ],
        },
      },
      {
        $set: {
          fulfillmentStatus: SchoolPaymentFulfillmentStatus.PROCESSING,
        },
      },
      {
        returnDocument: 'after',
        runValidators: true,
      },
    );

    return response;
  }

  async updatePaymentFulfillmentStatus(
    id: Types.ObjectId,
    fulfillmentStatus: SchoolPaymentFulfillmentStatus,
  ): Promise<SchoolPaymentDocument | null> {
    const response = await this.schoolPaymentModel.findOneAndUpdate(
      {
        _id: id,
        status: SchoolPaymentStatus.CONFIRMED,
        fulfillmentStatus: SchoolPaymentFulfillmentStatus.PROCESSING,
      },
      {
        $set: { fulfillmentStatus },
      },
      {
        returnDocument: 'after',
        runValidators: true,
      },
    );

    return response;
  }

  async retryFailedPaymentFulfillment(
    id: Types.ObjectId,
  ): Promise<SchoolPaymentDocument | null> {
    const response = await this.schoolPaymentModel.findOneAndUpdate(
      {
        _id: id,
        status: SchoolPaymentStatus.CONFIRMED,
        fulfillmentStatus: SchoolPaymentFulfillmentStatus.FAILED,
      },
      {
        $set: {
          fulfillmentStatus: SchoolPaymentFulfillmentStatus.PROCESSING,
        },
      },
      {
        returnDocument: 'after',
        runValidators: true,
      },
    );

    return response;
  }
}
