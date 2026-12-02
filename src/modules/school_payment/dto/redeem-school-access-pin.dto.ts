import { IsString, Length } from 'class-validator';

export class RedeemSchoolAccessPinDto {
  @IsString()
  @Length(8, 32)
  pin!: string;
}
