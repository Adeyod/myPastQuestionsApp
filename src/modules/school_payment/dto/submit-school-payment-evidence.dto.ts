import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class SubmitSchoolPaymentEvidenceDto {
  @ApiProperty({
    example: 'Ayodeji Ojo',
    description: 'The name of the person that made payment.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  transferPayerName!: string;
}
