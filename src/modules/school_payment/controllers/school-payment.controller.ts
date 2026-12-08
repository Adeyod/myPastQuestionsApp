import {
  BadRequestException,
  Body,
  Controller,
  FileTypeValidator,
  Get,
  HttpCode,
  HttpStatus,
  MaxFileSizeValidator,
  Param,
  ParseFilePipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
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
import { CreateSchoolPaymentRequestDto } from '../dto/create-school-payment-request.dto';
import { RejectSchoolPaymentDto } from '../dto/reject-school-payment.dto';
import { SubmitSchoolPaymentEvidenceDto } from '../dto/submit-school-payment-evidence.dto';
import { UpdateSchoolPaymentSettingsDto } from '../dto/update-school-payment-settings.dto';
import { SchoolPaymentAdminService } from '../services/school-payment-admin.service';
import { SchoolPaymentService } from '../services/school-payment.service';

@Controller('school-payments')
export class SchoolPaymentController {
  constructor(
    private readonly service: SchoolPaymentService,
    private readonly schoolPaymentAdminService: SchoolPaymentAdminService,
  ) {}

  @Get('bank-details')
  @SuccessMessage('Bank details fetched successfully.')
  @HttpCode(HttpStatus.OK)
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

  // @Post('student-payment-request')
  // @UseGuards(
  //   JwtAuthGuard,
  //   DeviceSessionGuard,
  //   RolesGuard,
  //   SchoolMembershipGuard,
  //   SchoolRolesGuard,
  // )
  // @Roles(Role.USER)
  // @SchoolRoles(SchoolRole.STUDENT)
  // @ApiBearerAuth('JWT-auth')
  // @ApiHeader({
  //   name: 'x-school-subdomain',
  //   description: 'Subdomain identifying the school being accessed.',
  //   required: true,
  //   example: 'csae',
  // })
  // @ApiHeader({
  //   name: 'x-device-id',
  //   description: 'Unique device identifier for the user session',
  //   required: true,
  //   example: '394ir-84736e5362-yw7qy3i38',
  // })
  // @SuccessMessage('Student payment request created successfully.')
  // @HttpCode(HttpStatus.CREATED)
  // @ApiOperation({
  //   summary: 'Create Student payment request.',
  //   description:
  //     'This is the endpoint that student is going to use to create student payment request.',
  // })
  // @ApiResponse({
  //   status: 200,
  //   description: 'Student payment request created successfully.',
  //   type: ApiResponseDto,
  // })
  // @ApiResponse({
  //   status: 400,
  //   description: 'Bad request. Unable to create student payment request.',
  // })
  // @ApiResponse({
  //   status: 500,
  //   description: 'Internal server error',
  // })
  // @ApiResponse({
  //   status: 429,
  //   description: 'Too many requests. Rate limit exceeded',
  // })
  // async createStudentPaymentRequest(
  //   @CurrentSchool() school: SchoolDocument,
  //   @CurrentSchoolMembership() member: SchoolMembershipDocument,
  //   @GetCurrentUser() user: JwtUser,
  //   @Body() dto: CreateSchoolPaymentRequestDto,
  // ) {
  //   const userId = user.sub.toString();

  //   const response = await this.service.createStudentPaymentRequest(
  //     userId,
  //     member,
  //     dto,
  //     school._id.toString(),
  //   );

  //   return response;
  // }

  @Post('submit-payment-evidence/:paymentId')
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
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        transferPayerName: {
          type: 'string',
          example: 'John Doe',
          description: 'Name of the person who made the bank transfer.',
        },
        file: {
          type: 'string',
          format: 'binary',
          description:
            'Payment evidence image (JPEG, PNG or WebP). Maximum size: 5MB.',
        },
      },
      required: ['transferPayerName', 'file'],
    },
  })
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
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1,
        fields: 5,
        parts: 6,
      },

      fileFilter: (req, file, cb) => {
        const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];

        if (!allowedMimeTypes.includes(file.mimetype)) {
          return cb(
            new BadRequestException({
              message: 'Only JPEG, PNG and WebP images are allowed.',
              success: false,
              status: 400,
            }),
            false,
          );
        }

        cb(null, true);
      },
    }),
  )
  async submitPaymentEvidence(
    @Param('paymentId') paymentId: string,
    @CurrentSchool() school: SchoolDocument,
    @CurrentSchoolMembership() membership: SchoolMembershipDocument,
    @GetCurrentUser() user: JwtUser,
    @Body() body: SubmitSchoolPaymentEvidenceDto,
    @UploadedFile(
      new ParseFilePipe({
        fileIsRequired: true,
        validators: [
          new MaxFileSizeValidator({
            maxSize: 5 * 1024 * 1024,
          }),
          new FileTypeValidator({
            fileType: /^image\/(jpeg|png|webp)$/,
          }),
        ],
      }),
    )
    file: Express.Multer.File,
  ) {
    const response = await this.service.submitPaymentEvidence(
      paymentId,
      user,
      membership,
      school,
      body.transferPayerName,
      file,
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
  @SchoolRoles(SchoolRole.ADMIN, SchoolRole.OWNER)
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
  @HttpCode(HttpStatus.OK)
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
    @Query() dto: QueryWithPaginationDto,
  ) {
    const response = await this.service.getMyPaymentRequests(
      member,
      school,
      dto,
    );

    return response;
  }

  @Get('payment-request/:paymentId')
  @UseGuards(
    JwtAuthGuard,
    DeviceSessionGuard,
    RolesGuard,
    SchoolMembershipGuard,
    SchoolRolesGuard,
  )
  @Roles(Role.USER)
  @SchoolRoles(SchoolRole.ADMIN, SchoolRole.OWNER)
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
  @SuccessMessage('Payment request fetched successfully.')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get school payment request details.',
    description: 'Fetches a school subscription payment request.',
  })
  @ApiResponse({
    status: 200,
    description: 'Payment request fetched successfully.',
    type: ApiResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request. Unable to fetch payment request.',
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
    const response = await this.service.getPaymentById(paymentId, school);

    return response;
  }

  @Get('get-payment-details/:paymentId')
  @UseGuards(JwtAuthGuard, DeviceSessionGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiHeader({
    name: 'x-device-id',
    description: 'Unique device identifier for the user session.',
    required: true,
    example: '394ir-84736e5362-yw7qy3i38',
  })
  @SuccessMessage('Payment details fetched successfully.')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get school payment details. This is for platform admin usage.',
  })
  @ApiResponse({
    status: 200,
    description: 'Payment details fetched successfully.',
    type: ApiResponseDto,
  })
  async getPaymentDetails(@Param('paymentId') paymentId: string) {
    const response =
      await this.schoolPaymentAdminService.getPaymentDetails(paymentId);

    return response;
  }

  @Patch('reject-school-payment/:paymentId')
  @UseGuards(JwtAuthGuard, DeviceSessionGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiHeader({
    name: 'x-device-id',
    description: 'Unique device identifier for the user session.',
    required: true,
    example: '394ir-84736e5362-yw7qy3i38',
  })
  @SuccessMessage('Payment rejected successfully.')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject a submitted school payment' })
  @ApiResponse({
    status: 200,
    description: 'Payment rejected successfully.',
    type: ApiResponseDto,
  })
  async rejectPayment(
    @Param('paymentId') paymentId: string,
    @GetCurrentUser() user: JwtUser,
    @Body() dto: RejectSchoolPaymentDto,
  ) {
    const response = await this.schoolPaymentAdminService.rejectPayment(
      paymentId,
      user.sub.toString(),
      dto.rejectionReason,
    );

    return response;
  }

  @Get('settings/get-school-payment-settings')
  @UseGuards(JwtAuthGuard, DeviceSessionGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiHeader({
    name: 'x-device-id',
    description: 'Unique device identifier for the user session.',
    required: true,
    example: '394ir-84736e5362-yw7qy3i38',
  })
  @SuccessMessage('Payment settings fetched successfully.')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Fetch school payment settings' })
  @ApiResponse({
    status: 200,
    description: 'Payment settings fetched successfully.',
    type: ApiResponseDto,
  })
  async getPaymentSettings() {
    const response = await this.schoolPaymentAdminService.getPaymentSettings();

    return response;
  }

  @Patch('settings/update-school-payment-settings')
  @UseGuards(JwtAuthGuard, DeviceSessionGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiHeader({
    name: 'x-device-id',
    description: 'Unique device identifier for the user session.',
    required: true,
    example: '394ir-84736e5362-yw7qy3i38',
  })
  @SuccessMessage('Payment settings updated successfully.')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update school payment settings' })
  @ApiResponse({
    status: 200,
    description: 'Payment settings updated successfully.',
    type: ApiResponseDto,
  })
  async updatePaymentSettings(
    @GetCurrentUser() user: JwtUser,
    @Body() dto: UpdateSchoolPaymentSettingsDto,
  ) {
    const response = await this.schoolPaymentAdminService.updatePaymentSettings(
      user.sub.toString(),
      dto,
    );
    return response;
  }
}
