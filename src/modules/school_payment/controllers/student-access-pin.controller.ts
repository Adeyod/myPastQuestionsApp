import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
} from '@nestjs/swagger';
import { CurrentSchoolMembership } from '../../../common/decorators/current-school-membership.decorator';
import { CurrentSchool } from '../../../common/decorators/current-school.decorator';
import { GetCurrentUser } from '../../../common/decorators/get-current-user.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { SchoolRoles } from '../../../common/decorators/school-roles.decorator';
import { SuccessMessage } from '../../../common/decorators/success-message.decorator';
import { ApiResponseDto } from '../../../common/dto/api-response.dto';
import { QueryWithPaginationDto } from '../../../common/dto/query-with-pagination';
import { DeviceSessionGuard } from '../../../common/guards/device-session.guard';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { SchoolMembershipGuard } from '../../../common/guards/school-membership.guard';
import { SchoolRolesGuard } from '../../../common/guards/school-roles.guard';
import type { JwtUser } from '../../../common/types/jwt-user.type';
import {
  type SchoolMembershipDocument,
  SchoolRole,
} from '../../school-memberships/schemas/school-membership.schema';
import type { SchoolDocument } from '../../schools/schemas/schools.schema';
import { Role } from '../../users/schemas/user.schema';
import { RedeemSchoolAccessPinDto } from '../dto/redeem-school-access-pin.dto';
import { StudentAccessPinService } from '../services/student-access-pin.service';

@Controller('student-access-pins')
export class StudentAccessPinController {
  constructor(private readonly service: StudentAccessPinService) {}

  @Post('redeem')
  @UseGuards(
    JwtAuthGuard,
    DeviceSessionGuard,
    RolesGuard,
    SchoolMembershipGuard,
    SchoolRolesGuard,
  )
  @Roles(Role.USER)
  @SchoolRoles(SchoolRole.STUDENT)
  @ApiBearerAuth('JWT-auth')
  @ApiHeader({
    name: 'x-school-subdomain',
    description: 'Subdomain identifying the school being accessed.',
    required: true,
    example: 'csae',
  })
  @ApiHeader({
    name: 'x-device-id',
    description: 'Unique device identifier for the user session',
    required: true,
    example: '394ir-84736e5362-yw7qy3i38',
  })
  @SuccessMessage('Access PIN redeemed successfully.')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Redeem Access PIN.',
    description:
      'This is the endpoint that student is going to use to redeem access PIN.',
  })
  @ApiResponse({
    status: 200,
    description: 'Access PIN redeemed successfully.',
    type: ApiResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request. Unable to redeem access PIN.',
  })
  @ApiResponse({
    status: 500,
    description: 'Internal server error',
  })
  @ApiResponse({
    status: 429,
    description: 'Too many requests. Rate limit exceeded',
  })
  async redeem(
    @CurrentSchool() school: SchoolDocument,
    @CurrentSchoolMembership() member: SchoolMembershipDocument,
    @GetCurrentUser() user: JwtUser,
    @Body() dto: RedeemSchoolAccessPinDto,
  ) {
    const response = await this.service.redeemPin(
      school,
      user,
      dto.pin,
      member,
    );

    return response;
  }

  @Get('get-student-pins')
  @UseGuards(
    JwtAuthGuard,
    DeviceSessionGuard,
    RolesGuard,
    SchoolMembershipGuard,
    SchoolRolesGuard,
  )
  @Roles(Role.USER)
  @SchoolRoles(SchoolRole.STUDENT)
  @ApiBearerAuth('JWT-auth')
  @ApiHeader({
    name: 'x-school-subdomain',
    description: 'Subdomain identifying the school being accessed.',
    required: true,
    example: 'csae',
  })
  @ApiHeader({
    name: 'x-device-id',
    description: 'Unique device identifier for the user session.',
    required: true,
    example: '394ir-84736e5362-yw7qy3i38',
  })
  @SuccessMessage('Student PINs fetched successfully.')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get student PINs purchased by or assigned to the current student',
  })
  @ApiResponse({
    status: 200,
    description: 'Student PINs fetched successfully.',
    type: ApiResponseDto,
  })
  async getMyPins(
    @CurrentSchool() school: SchoolDocument,
    @CurrentSchoolMembership() member: SchoolMembershipDocument,
    @GetCurrentUser() user: JwtUser,
    @Query() dto: QueryWithPaginationDto,
  ) {
    const response = await this.service.getMyPins(
      school._id.toString(),
      user.sub.toString(),
      member._id.toString(),
      dto,
    );

    return response;
  }

  @Get('school-batch')
  @UseGuards(
    JwtAuthGuard,
    DeviceSessionGuard,
    RolesGuard,
    SchoolMembershipGuard,
    SchoolRolesGuard,
  )
  @Roles(Role.USER)
  @SchoolRoles(SchoolRole.OWNER, SchoolRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiHeader({
    name: 'x-school-subdomain',
    description: 'Subdomain identifying the school being accessed.',
    required: true,
    example: 'csae',
  })
  @ApiHeader({
    name: 'x-device-id',
    description: 'Unique device identifier for the user session.',
    required: true,
    example: '394ir-84736e5362-yw7qy3i38',
  })
  @SuccessMessage('PINs fetched successfully.')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get student PIN batch inventory belonging to the current school',
  })
  @ApiResponse({
    status: 200,
    description: 'PINs fetched successfully.',
    type: ApiResponseDto,
  })
  async getSchoolBatchPins(@CurrentSchool() school: SchoolDocument) {
    const response = await this.service.getSchoolBatchPins(
      school._id.toString(),
    );

    return response;
  }
}
