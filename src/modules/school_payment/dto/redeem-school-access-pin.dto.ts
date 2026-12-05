import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export class RedeemSchoolAccessPinDto {
  @ApiProperty({
    description: 'This is the PIN.',
    example: '1203948271',
  })
  @IsString()
  @Length(8, 32)
  pin!: string;
}
