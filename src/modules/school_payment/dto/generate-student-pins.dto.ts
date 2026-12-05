import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsMongoId, IsOptional, Min, ValidateIf } from 'class-validator';
import { SchoolPaymentBillingType } from '../enums/school-payment.enum';

export class GenerateStudentPinsDto {
  @ApiProperty({
    example: '33242130igwer0i439123rrewqi324=',
    description:
      'This is the ID of the academic session that the payment is meant for.',
  })
  @IsMongoId()
  academicSessionId!: string;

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
