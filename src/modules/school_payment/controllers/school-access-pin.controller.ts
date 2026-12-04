import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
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
import { type SchoolDocument } from '../../schools/schemas/schools.schema';
import { Role } from '../../users/schemas/user.schema';
import { RedeemSchoolAccessPinDto } from '../dto/redeem-school-access-pin.dto';
import { SchoolAccessPinService } from '../services/school-access-pin.service';

@Controller('school-access-pins')
export class SchoolAccessPinController {
  constructor(private readonly service: SchoolAccessPinService) {}

  @Post('redeem')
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
    description: 'Unique device identifier for the user session',
    required: true,
    example: '394ir-84736e5362-yw7qy3i38',
  })
  @SuccessMessage('School access PIN redeemed successfully.')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Redeem School access PIn.',
    description:
      'This is the endpoint that owner or school admin is going to use to redeem school access PIN.',
  })
  @ApiResponse({
    status: 200,
    description: 'School access PIN redeemed successfully.',
    type: ApiResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request. Unable to redeem school access PIN.',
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
    const response = await this.service.redeemPin(school, user, dto.pin);

    return response;
  }

  @Get('get-my-school-access-pins')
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
  @SuccessMessage('Assess PINs fetched successfully.')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get access PIN records belonging to the current school',
  })
  @ApiResponse({
    status: 200,
    description: 'Assess PINs fetched successfully.',
    type: ApiResponseDto,
  })
  async getMySchoolPins(@CurrentSchool() school: SchoolDocument) {
    const response = await this.service.getSchoolPins(school._id.toString());

    return response;
  }
}
