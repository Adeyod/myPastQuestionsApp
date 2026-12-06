import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class UpdateSchoolPaymentSettingsDto {
  @ApiPropertyOptional({
    example: 'NGN',
    description: 'Currency used for school subscription payments.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string;

  @ApiPropertyOptional({
    example: 400000,
    description: 'Annual price for one student seat, in kobo.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  schoolSeatPricePerYearKobo?: number;

  @ApiPropertyOptional({
    example: 100,
    description: 'Minimum number of student seats a school must purchase.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  minimumSchoolSeats?: number;

  @ApiPropertyOptional({
    example: 'Access Bank',
    description: 'Bank receiving school subscription payments.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  bankName?: string;

  @ApiPropertyOptional({
    example: 'Learnify',
    description: 'Account name receiving school subscription payments.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  accountName?: string;

  @ApiPropertyOptional({
    example: '3049584736',
    description: 'Account number receiving school subscription payments.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  accountNumber?: string;
}
