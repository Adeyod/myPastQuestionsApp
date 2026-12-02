import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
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
import type { SchoolDocument } from '../../schools/schemas/schools.schema';
import { Role } from '../../users/schemas/user.schema';
import { CreateSchoolPaymentRequestDto } from '../dto/create-school-payment-request.dto';
import { SchoolPaymentService } from '../services/school-payment.service';

@Controller('school-payments')
export class SchoolPaymentController {
  constructor(private readonly service: SchoolPaymentService) {}

  @Get('bank-details')
  @SuccessMessage('Bank details fetched successfully.')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create School payment request.',
    description:
      'This is the endpoint that is going to fetch platform bank details.',
  })
  @ApiResponse({
    status: 200,
    description: 'Bank details fetched successfully.',
    type: ApiResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request. Unable to fetch bank details.',
  })
  @ApiResponse({
    status: 500,
    description: 'Internal server error',
  })
  @ApiResponse({
    status: 429,
    description: 'Too many requests. Rate limit exceeded',
  })
  async getBankDetails() {
    const response = await this.service.getPaymentSettings();

    return response;
  }

  @Post('school-payment-request')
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
  @SuccessMessage('School payment request created successfully.')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create School payment request.',
    description:
      'This is the endpoint that owner or school admin is going to use to create school payment request.',
  })
  @ApiResponse({
    status: 200,
    description: 'School payment request created successfully.',
    type: ApiResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request. Unable to create school payment request.',
  })
  @ApiResponse({
    status: 500,
    description: 'Internal server error',
  })
  @ApiResponse({
    status: 429,
    description: 'Too many requests. Rate limit exceeded',
  })
  async createSchoolPaymentRequest(
    @CurrentSchool() school: SchoolDocument,
    @CurrentSchoolMembership() member: SchoolMembershipDocument,
    @GetCurrentUser() user: JwtUser,
    @Body() dto: CreateSchoolPaymentRequestDto,
  ) {
    const userId = user.sub.toString();

    const response = await this.service.createSchoolPaymentRequest(
      school._id.toString(),
      userId,
      member,
      dto,
    );

    return response;
  }

  @Post('student-payment-request')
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
  @SuccessMessage('Student payment request created successfully.')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create Student payment request.',
    description:
      'This is the endpoint that student is going to use to create student payment request.',
  })
  @ApiResponse({
    status: 200,
    description: 'Student payment request created successfully.',
    type: ApiResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request. Unable to create student payment request.',
  })
  @ApiResponse({
    status: 500,
    description: 'Internal server error',
  })
  @ApiResponse({
    status: 429,
    description: 'Too many requests. Rate limit exceeded',
  })
  async createStudentPaymentRequest(
    @CurrentSchool() school: SchoolDocument,
    @CurrentSchoolMembership() member: SchoolMembershipDocument,
    @GetCurrentUser() user: JwtUser,
    @Body() dto: CreateSchoolPaymentRequestDto,
  ) {
    const userId = user.sub.toString();

    const response = await this.service.createStudentPaymentRequest(
      userId,
      member,
      dto,
      school._id.toString(),
    );

    return response;
  }

  @Post('submit-payment-evidence/:paymentId')
  @UseGuards(
    JwtAuthGuard,
    DeviceSessionGuard,
    RolesGuard,
    SchoolMembershipGuard,
    SchoolRolesGuard,
  )
  @Roles(Role.USER)
  @SchoolRoles(SchoolRole.OWNER, SchoolRole.ADMIN, SchoolRole.STUDENT)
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
  @SuccessMessage('Payment evidence submitted successfully.')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Submit payment evidence.',
    description:
      'This is the endpoint that student, school admin or owner is going to use to submit payment evidence.',
  })
  @ApiResponse({
    status: 200,
    description: 'Payment evidence submitted successfully.',
    type: ApiResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request. Unable to submit payment evidence.',
  })
  @ApiResponse({
    status: 500,
    description: 'Internal server error',
  })
  @ApiResponse({
    status: 429,
    description: 'Too many requests. Rate limit exceeded',
  })
  async submitPaymentEvidence(
    @Param('paymentId') paymentId: string,
    @CurrentSchool() school: SchoolDocument,
    @GetCurrentUser() user: JwtUser,
    @Body()
    body: {
      transferReference: string;
      transferPayerName: string;
      proofUrl?: string;
    },
  ) {
    const response = await this.service.submitPaymentEvidence(
      paymentId,
      user,
      school,
      body.transferReference,
      body.transferPayerName,
      body.proofUrl,
    );

    return response;
  }

  @Get('my-payment-requests')
  @UseGuards(
    JwtAuthGuard,
    DeviceSessionGuard,
    RolesGuard,
    SchoolMembershipGuard,
    SchoolRolesGuard,
  )
  @Roles(Role.USER)
  @SchoolRoles(SchoolRole.ADMIN, SchoolRole.OWNER, SchoolRole.STUDENT)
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
  @SuccessMessage('Payment requests fetched successfully.')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Fetch payment request.',
    description:
      'This is the endpoint that student, school admin or owner is going to use to fetch payment request.',
  })
  @ApiResponse({
    status: 200,
    description: 'Payment requests fetched successfully.',
    type: ApiResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request. Unable to fetch payments request.',
  })
  @ApiResponse({
    status: 500,
    description: 'Internal server error',
  })
  @ApiResponse({
    status: 429,
    description: 'Too many requests. Rate limit exceeded',
  })
  async getMyPaymentRequests(
    @CurrentSchool() school: SchoolDocument,
    @CurrentSchoolMembership() member: SchoolMembershipDocument,
  ) {
    const response = await this.service.getMyPaymentRequests(member, school);

    return response;
  }

  @Get('payment-request/:paymentId')
  @UseGuards(JwtAuthGuard, DeviceSessionGuard, RolesGuard)
  @Roles(Role.USER)
  @SchoolRoles(SchoolRole.ADMIN, SchoolRole.OWNER, SchoolRole.STUDENT)
  @ApiBearerAuth('JWT-auth')
  @ApiHeader({ name: 'x-device-id', required: true })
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
  @SuccessMessage('Student payment request created successfully.')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create Student payment request.',
    description:
      'This is the endpoint that student is going to use to create student payment request.',
  })
  @ApiResponse({
    status: 200,
    description: 'Student payment request created successfully.',
    type: ApiResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request. Unable to create student payment request.',
  })
  @ApiResponse({
    status: 500,
    description: 'Internal server error',
  })
  @ApiResponse({
    status: 429,
    description: 'Too many requests. Rate limit exceeded',
  })
  async getPaymentRequest(
    @Param('paymentId') paymentId: string,
    @CurrentSchool() school: SchoolDocument,
    @CurrentSchoolMembership() member: SchoolMembershipDocument,
    @GetCurrentUser() user: JwtUser,
  ) {
    const response = await this.service.getPaymentById(
      paymentId,
      user,
      member,
      school,
    );

    return response;
  }
}
