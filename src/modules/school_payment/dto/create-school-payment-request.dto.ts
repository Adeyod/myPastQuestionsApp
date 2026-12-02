import { IsEnum, IsMongoId, IsNumber, Min, ValidateIf } from 'class-validator';
import {
  SchoolPaymentBillingType,
  SchoolPaymentPurchaseType,
} from '../enums/school-payment.enum';

export class CreateSchoolPaymentRequestDto {
  @IsEnum(SchoolPaymentPurchaseType)
  purchaseType!: SchoolPaymentPurchaseType;

  @IsMongoId()
  academicSessionId!: string;

  @IsEnum(SchoolPaymentBillingType)
  billingType!: SchoolPaymentBillingType;

  @ValidateIf((o) => o.billingType === SchoolPaymentBillingType.TERM)
  @IsMongoId()
  academicPeriodId?: string;

  @IsNumber()
  @Min(1)
  quantity!: number;
}
