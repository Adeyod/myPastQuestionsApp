import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';

export class SubmitSchoolPaymentEvidenceDto {
  @ApiProperty({
    example: 'Ref_493ke_493k2kd',
    description: 'The payment reference.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  transferReference!: string;

  @ApiProperty({
    example: 'Ayodeji Ojo',
    description: 'The name of the person that made payment.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  transferPayerName!: string;

  @ApiPropertyOptional({
    example: 'www.paymentproof.com',
    description: 'The proof of payment.',
  })
  @IsOptional()
  @IsString()
  @IsUrl()
  proofUrl?: string;
}
