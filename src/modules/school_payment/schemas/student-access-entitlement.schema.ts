import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { SchoolEntitlementStatus } from '../enums/school-payment.enum';

export type StudentAccessEntitlementDocument =
  HydratedDocument<StudentAccessEntitlement>;

@Schema({ timestamps: true })
export class StudentAccessEntitlement {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  studentUserId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'School', default: null })
  schoolId!: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'SchoolMembership', required: true })
  studentMembershipId!: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'StudentAccessPin',
    required: true,
    unique: true,
  })
  studentAccessPinId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'AcademicSession', required: true })
  academicSessionId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'AcademicPeriod', default: null })
  academicPeriodId!: Types.ObjectId | null;

  @Prop({ type: Date, required: true })
  startsAt!: Date;

  @Prop({ type: Date, required: true })
  endsAt!: Date;

  @Prop({
    type: String,
    enum: SchoolEntitlementStatus,
    default: SchoolEntitlementStatus.ACTIVE,
  })
  status!: SchoolEntitlementStatus;
}

export const StudentAccessEntitlementSchema = SchemaFactory.createForClass(
  StudentAccessEntitlement,
);

StudentAccessEntitlementSchema.index({
  studentUserId: 1,
  academicSessionId: 1,
  status: 1,
});
