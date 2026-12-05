import { ApiPropertyOptional } from '@nestjs/swagger';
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
  @ApiPropertyOptional({
    example: 'NGN',
    description: 'The currency that the money is paid in.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string;

  @ApiPropertyOptional({
    example: 100,
    description: 'The number of students that the payment is meant for.',
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  schoolSeatPricePerPeriodKobo?: number;

  @ApiPropertyOptional({
    example: 500000,
    description: 'The cost per student.',
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  studentPinPricePerPeriodKobo?: number;

  @ApiPropertyOptional({
    example: 75,
    description: 'The minimum number of students that a school can pay for.',
  })
  @IsOptional()
  @IsInt()
  @Min(100)
  minimumSchoolSeats?: number;

  @ApiPropertyOptional({
    example: 100000,
    description: 'The discount that the platform is giving the school, if any.',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  sessionDiscountPercent?: number;

  @ApiPropertyOptional({
    example: 'Access Bank',
    description: 'The bank that the money is paid into.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  bankName?: string;

  @ApiPropertyOptional({
    example: 'Learnify',
    description: 'The account name where the payment is made.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  accountName?: string;

  @ApiPropertyOptional({
    example: '3049584736',
    description: 'The account number that the payment is paid into.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  accountNumber?: string;

  @ApiPropertyOptional({
    example: true,
    description: 'This tells us the status of the payment.',
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
