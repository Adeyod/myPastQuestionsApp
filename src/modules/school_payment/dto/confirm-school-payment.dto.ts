import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class ConfirmSchoolPaymentDto {
  @IsBoolean()
  confirmed!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  adminNote?: string;
}
