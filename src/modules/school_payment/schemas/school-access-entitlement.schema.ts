import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { SchoolEntitlementStatus } from '../enums/school-payment.enum';

export type SchoolAccessEntitlementDocument =
  HydratedDocument<SchoolAccessEntitlement>;

@Schema({ timestamps: true })
export class SchoolAccessEntitlement {
  @Prop({
    type: Types.ObjectId,
    ref: 'School',
    required: true,
  })
  schoolId!: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'SchoolPayment',
    required: true,
    unique: true,
  })
  schoolPaymentId!: Types.ObjectId;

  @Prop({
    type: Number,
    required: true,
    min: 100,
    validate: {
      validator: Number.isInteger,
      message: 'Purchased seats must be a whole number.',
    },
  })
  seatsPurchased!: number;

  @Prop({
    type: Number,
    default: 0,
    min: 0,
    validate: {
      validator: Number.isInteger,
      message: 'Consumed seats must be a whole number.',
    },
  })
  seatsConsumed!: number;

  @Prop({
    type: Date,
    required: true,
  })
  startsAt!: Date;

  @Prop({
    type: Date,
    required: true,
  })
  endsAt!: Date;

  @Prop({
    type: String,
    enum: SchoolEntitlementStatus,
    default: SchoolEntitlementStatus.ACTIVE,
    required: true,
  })
  status!: SchoolEntitlementStatus;
}

export const SchoolAccessEntitlementSchema = SchemaFactory.createForClass(
  SchoolAccessEntitlement,
);

SchoolAccessEntitlementSchema.index({
  schoolId: 1,
  status: 1,
  endsAt: 1,
});
