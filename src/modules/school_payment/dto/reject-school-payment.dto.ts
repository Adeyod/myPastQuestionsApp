import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RejectSchoolPaymentDto {
  @ApiProperty({
    example: 'Payment not confirmed.',
    description: 'The is the reason a payment is rejected.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  rejectionReason!: string;
}
