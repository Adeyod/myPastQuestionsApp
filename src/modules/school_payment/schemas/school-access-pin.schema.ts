import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { SchoolAccessPinStatus } from '../enums/school-payment.enum';

export type SchoolAccessPinDocument = HydratedDocument<SchoolAccessPin>;

@Schema({ timestamps: true })
export class SchoolAccessPin {
  @Prop({
    type: Types.ObjectId,
    ref: 'SchoolPayment',
    required: true,
    unique: true,
  })
  schoolPaymentId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'School', required: true })
  schoolId!: Types.ObjectId;

  @Prop({ type: String, required: true, unique: true })
  pinHash!: string;

  @Prop({ type: String, default: null, select: false })
  encryptedPin!: string | null;

  @Prop({ type: Types.ObjectId, ref: 'AcademicSession', required: true })
  academicSessionId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'AcademicPeriod', default: null })
  academicPeriodId!: Types.ObjectId | null;

  @Prop({ type: Number, required: true, min: 1 })
  seatsPurchased!: number;

  @Prop({
    type: String,
    enum: SchoolAccessPinStatus,
    default: SchoolAccessPinStatus.ISSUED,
  })
  status!: SchoolAccessPinStatus;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  redeemedBy!: Types.ObjectId | null;

  @Prop({ type: Date, default: null })
  redeemedAt!: Date | null;

  @Prop({ type: Date, default: null })
  expiresAt!: Date | null;
}

export const SchoolAccessPinSchema =
  SchemaFactory.createForClass(SchoolAccessPin);

SchoolAccessPinSchema.index({ schoolId: 1, status: 1 });
