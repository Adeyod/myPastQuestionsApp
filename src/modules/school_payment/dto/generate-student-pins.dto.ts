import { IsInt, IsMongoId, IsOptional, Min } from 'class-validator';

export class GenerateStudentPinsDto {
  @IsMongoId()
  academicSessionId!: string;

  @IsOptional()
  @IsMongoId()
  academicPeriodId?: string;

  @IsInt()
  @Min(1)
  quantity!: number;
}
