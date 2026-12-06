import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

export class CreateSchoolPaymentRequestDto {
  @ApiProperty({
    example: 100,
    description: 'Number of student seats being purchased.',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  quantity!: number;
}
