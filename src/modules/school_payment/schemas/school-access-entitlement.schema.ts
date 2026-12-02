import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { SchoolEntitlementStatus } from '../enums/school-payment.enum';

export type SchoolAccessEntitlementDocument =
  HydratedDocument<SchoolAccessEntitlement>;

@Schema({ timestamps: true })
export class SchoolAccessEntitlement {
  @Prop({ type: Types.ObjectId, ref: 'School', required: true })
  schoolId!: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'SchoolPayment',
    required: true,
    unique: true,
  })
  schoolPaymentId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'AcademicSession', required: true })
  academicSessionId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'AcademicPeriod', default: null })
  academicPeriodId!: Types.ObjectId | null;

  @Prop({ type: Number, required: true, min: 1 })
  seatsPurchased!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  seatsConsumed!: number;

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

export const SchoolAccessEntitlementSchema = SchemaFactory.createForClass(
  SchoolAccessEntitlement,
);

SchoolAccessEntitlementSchema.index({
  schoolId: 1,
  academicSessionId: 1,
  academicPeriodId: 1,
  status: 1,
});
