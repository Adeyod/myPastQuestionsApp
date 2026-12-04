import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateSchoolPaymentSettingsDto {
  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  schoolSeatPricePerPeriodKobo?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  studentPinPricePerPeriodKobo?: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  minimumSchoolSeats?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  sessionDiscountPercent?: number;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  bankName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  accountName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  accountNumber?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
