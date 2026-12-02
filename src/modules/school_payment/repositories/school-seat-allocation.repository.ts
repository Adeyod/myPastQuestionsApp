import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  SchoolSeatAllocation,
  SchoolSeatAllocationDocument,
} from '../schemas/school-seat-allocation.schema';

@Injectable()
export class SchoolSeatAllocationRepository {
  constructor(
    @InjectModel(SchoolSeatAllocation.name)
    private readonly allocationModel: Model<SchoolSeatAllocationDocument>,
  ) {}

  async createSchoolSeat(
    data: Partial<SchoolSeatAllocation>,
  ): Promise<SchoolSeatAllocationDocument> {
    const response = await new this.allocationModel(data).save();

    return response;
  }

  async findSchoolSeatAllocation(
    entitlementId: Types.ObjectId,
    studentMembershipId: Types.ObjectId,
  ): Promise<SchoolSeatAllocationDocument | null> {
    const response = await this.allocationModel.findOne({
      entitlementId,
      studentMembershipId,
    });

    return response;
  }
}
