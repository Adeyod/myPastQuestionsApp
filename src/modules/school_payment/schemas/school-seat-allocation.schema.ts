import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type SchoolSeatAllocationDocument =
  HydratedDocument<SchoolSeatAllocation>;

@Schema({ timestamps: true })
export class SchoolSeatAllocation {
  @Prop({
    type: Types.ObjectId,
    ref: 'SchoolAccessEntitlement',
    required: true,
  })
  entitlementId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'School', required: true })
  schoolId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'SchoolMembership', required: true })
  studentMembershipId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  studentUserId!: Types.ObjectId;

  @Prop({ type: Date, default: Date.now })
  allocatedAt!: Date;
}

export const SchoolSeatAllocationSchema =
  SchemaFactory.createForClass(SchoolSeatAllocation);

SchoolSeatAllocationSchema.index(
  { entitlementId: 1, studentMembershipId: 1 },
  { unique: true },
);

SchoolSeatAllocationSchema.index({ schoolId: 1, studentMembershipId: 1 });
