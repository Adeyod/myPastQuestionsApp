import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
} from '@nestjs/swagger';
import { GetCurrentUser } from '../../../common/decorators/get-current-user.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { SuccessMessage } from '../../../common/decorators/success-message.decorator';
import { ApiResponseDto } from '../../../common/dto/api-response.dto';
import { QueryWithPaginationDto } from '../../../common/dto/query-with-pagination';
import { DeviceSessionGuard } from '../../../common/guards/device-session.guard';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { type JwtUser } from '../../../common/types/jwt-user.type';
import { Role } from '../../users/schemas/user.schema';
import { ConfirmSchoolPaymentDto } from '../dto/confirm-school-payment.dto';
import { SchoolPaymentAdminService } from '../services/school-payment-admin.service';

@Controller('admin/school-payments')
export class AdminSchoolPaymentController {
  constructor(
    private readonly schoolPaymentService: SchoolPaymentAdminService,
  ) {}

  @Get('pending')
  @UseGuards(JwtAuthGuard, DeviceSessionGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiHeader({
    name: 'x-device-id',
    description: 'Unique device identifier for the user session',
    required: true,
    example: '394ir-84736e5362-yw7qy3i38',
  })
  @SuccessMessage('Schools pending payments fetched successfully.')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Fetch Schools pending payments.',
    description:
      'This is the endpoint that platform admin is going to use to get all pending payments.',
  })
  @ApiResponse({
    status: 200,
    description: 'Schools pending payments fetched successfully.',
    type: ApiResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request. Unable to fetch pending payments.',
  })
  @ApiResponse({
    status: 500,
    description: 'Internal server error',
  })
  @ApiResponse({
    status: 429,
    description: 'Too many requests. Rate limit exceeded',
  })
  async getPendingPayments(@Query() dto: QueryWithPaginationDto) {
    const response = await this.schoolPaymentService.getPendingPayments(dto);

    return response;
  }

  @Patch('retry-fulfillment/:paymentId')
  @UseGuards(JwtAuthGuard, DeviceSessionGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiHeader({
    name: 'x-device-id',
    description: 'Unique device identifier for the user session',
    required: true,
    example: '394ir-84736e5362-yw7qy3i38',
  })
  @SuccessMessage(
    'Payment confirmed and school subscription activated successfully.',
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Retry failed payment fulfilment.',
    description:
      'Allows a platform admin to retry activation of a school annual subscription after payment fulfilment has failed.',
  })
  @ApiResponse({
    status: 200,
    description:
      'Payment confirmed and school subscription activated successfully.',
    type: ApiResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Payment is not eligible for fulfilment retry.',
  })
  @ApiResponse({
    status: 404,
    description: 'Payment request not found.',
  })
  async retryPaymentFulfillment(@Param('paymentId') paymentId: string) {
    const response =
      await this.schoolPaymentService.retryPaymentFulfillment(paymentId);

    return response;
  }

  @Patch('confirm/:paymentId')
  @UseGuards(JwtAuthGuard, DeviceSessionGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiHeader({
    name: 'x-device-id',
    description: 'Unique device identifier for the user session',
    required: true,
    example: '394ir-84736e5362-yw7qy3i38',
  })
  @SuccessMessage('Payment confirmation successfully.')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Confirm School pending payment.',
    description:
      'This is the endpoint that platform admin is going to use to confirm pending payment.',
  })
  @ApiResponse({
    status: 200,
    description: 'Payment confirmation successfully.',
    type: ApiResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request. Unable to confirm pending payment.',
  })
  @ApiResponse({
    status: 500,
    description: 'Internal server error',
  })
  @ApiResponse({
    status: 429,
    description: 'Too many requests. Rate limit exceeded',
  })
  async confirmPayment(
    @Param('paymentId') paymentId: string,
    @Body() dto: ConfirmSchoolPaymentDto,
    @GetCurrentUser() user: JwtUser,
  ) {
    const response = await this.schoolPaymentService.confirmPayment(
      paymentId,
      user.sub.toString(),
      dto.confirmed,
      dto.adminNote,
    );

    return response;
  }
}
