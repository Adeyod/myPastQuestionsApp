import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RejectSchoolPaymentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  rejectionReason!: string;
}
