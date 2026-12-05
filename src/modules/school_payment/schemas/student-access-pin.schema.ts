import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import {
  StudentAccessPinSource,
  StudentAccessPinStatus,
} from '../enums/school-payment.enum';

export type StudentAccessPinDocument = HydratedDocument<StudentAccessPin>;

@Schema({ timestamps: true })
export class StudentAccessPin {
  @Prop({ type: Types.ObjectId, ref: 'SchoolPayment', required: true })
  schoolPaymentId!: Types.ObjectId;

  @Prop({ type: Number, required: true, min: 0 })
  batchIndex!: number;

  @Prop({ type: Types.ObjectId, ref: 'School', default: null })
  schoolId!: Types.ObjectId | null;

  @Prop({ type: String, enum: StudentAccessPinSource, required: true })
  source!: StudentAccessPinSource;

  @Prop({ type: String, required: true, unique: true })
  pinHash!: string;

  @Prop({ type: String, default: null, select: false })
  encryptedPin!: string | null;

  @Prop({ type: Types.ObjectId, ref: 'AcademicSession', required: true })
  academicSessionId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'AcademicPeriod', default: null })
  academicPeriodId!: Types.ObjectId | null;

  @Prop({
    type: String,
    enum: StudentAccessPinStatus,
    default: StudentAccessPinStatus.AVAILABLE,
  })
  status!: StudentAccessPinStatus;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  assignedToUserId!: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'SchoolMembership', default: null })
  assignedToMembershipId!: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'SchoolMembership', default: null })
  redeemedByMembershipId!: Types.ObjectId | null;

  @Prop({ type: Date, default: null })
  redeemedAt!: Date | null;

  @Prop({ type: Date, default: null })
  expiresAt!: Date | null;
}

export const StudentAccessPinSchema =
  SchemaFactory.createForClass(StudentAccessPin);

StudentAccessPinSchema.index({ schoolPaymentId: 1, status: 1 });
StudentAccessPinSchema.index({ schoolId: 1, status: 1 });
StudentAccessPinSchema.index(
  { schoolPaymentId: 1, batchIndex: 1 },
  { unique: true },
);
