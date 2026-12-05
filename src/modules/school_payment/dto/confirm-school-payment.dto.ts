import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class ConfirmSchoolPaymentDto {
  @ApiProperty({
    example: true,
    description: 'Confirms payment.',
  })
  @IsBoolean()
  confirmed!: boolean;

  @ApiPropertyOptional({
    example: 'Payment has been received as expected.',
    description:
      'This is a note accompanying the confirmation. It is optional.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  adminNote?: string;
}
