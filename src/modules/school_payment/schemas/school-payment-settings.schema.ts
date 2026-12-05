import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type SchoolPaymentSettingsDocument =
  HydratedDocument<SchoolPaymentSettings>;

@Schema({ timestamps: true })
export class SchoolPaymentSettings {
  @Prop({
    type: String,
    required: true,
    default: 'NGN',
    trim: true,
    uppercase: true,
  })
  currency!: string;

  @Prop({ type: Number, required: true, default: 400000 })
  schoolSeatPricePerPeriodKobo!: number;

  @Prop({ type: Number, required: true, default: 500000 })
  studentPinPricePerPeriodKobo!: number;

  @Prop({
    type: Number,
    required: true,
    default: 100,
    min: 1,
    validate: {
      validator: Number.isInteger,
      message: 'Minimum school seats must be a whole number.',
    },
  })
  minimumSchoolSeats!: number;

  @Prop({ type: Number, required: true, default: 15, min: 0, max: 100 })
  sessionDiscountPercent!: number;

  @Prop({ type: String, required: true, trim: true })
  bankName!: string;

  @Prop({ type: String, required: true, trim: true })
  accountName!: string;

  @Prop({ trim: true, type: String, required: true })
  accountNumber!: string;

  @Prop({ type: Boolean, default: true })
  isActive!: boolean;

  @Prop({ type: String, default: null })
  updatedBy!: string | null;
}

export const SchoolPaymentSettingsSchema = SchemaFactory.createForClass(
  SchoolPaymentSettings,
);

SchoolPaymentSettingsSchema.index(
  { isActive: 1 },
  {
    unique: true,
    partialFilterExpression: { isActive: true },
  },
);
