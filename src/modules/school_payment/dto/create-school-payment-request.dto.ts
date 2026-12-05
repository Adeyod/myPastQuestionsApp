import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsMongoId,
  IsOptional,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  SchoolPaymentBillingType,
  SchoolPaymentPurchaseType,
} from '../enums/school-payment.enum';

export class CreateSchoolPaymentRequestDto {
  @ApiProperty({
    example: SchoolPaymentPurchaseType.SCHOOL_ACCESS,
    description: 'The type of PIN to be purchased.',
  })
  @IsEnum(SchoolPaymentPurchaseType)
  purchaseType!: SchoolPaymentPurchaseType;

  @ApiProperty({
    example: '33242130igwer0i439123rrewqi324=',
    description:
      'This is the ID of the academic session that the payment is meant for.',
  })
  @IsMongoId()
  academicSessionId!: string;

  @ApiProperty({
    example: SchoolPaymentBillingType.SESSION,
    description:
      'This indicates whether the payment is for session or period in a session.',
  })
  @IsEnum(SchoolPaymentBillingType)
  billingType!: SchoolPaymentBillingType;

  @ApiPropertyOptional({
    example: '3934i35iojrqowjr3421iqwk412',
    description:
      'This is the period ID and it is optional. We only need it if the payment is for a period.',
  })
  @ValidateIf((o) => o.billingType === SchoolPaymentBillingType.TERM)
  @IsOptional()
  @IsMongoId()
  academicPeriodId?: string;

  @ApiProperty({
    description:
      'This is the quantity of the PIN that the payment is meant for.',
    example: 1,
  })
  @IsInt()
  @Min(1)
  quantity!: number;
}
