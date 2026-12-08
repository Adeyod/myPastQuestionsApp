import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { SchoolAccessPinController } from './controllers/school-access-pin.controller';
import { SchoolPaymentController } from './controllers/school-payment.controller';
import { StudentAccessPinController } from './controllers/student-access-pin.controller';

import { SchoolAccessPinService } from './services/school-access-pin.service';
import { SchoolPaymentAdminService } from './services/school-payment-admin.service';
import { SchoolPaymentService } from './services/school-payment.service';
import { StudentAccessPinService } from './services/student-access-pin.service';

import { SchoolAccessPinRepository } from './repositories/school-access-pin.repository';
import { SchoolPaymentRepository } from './repositories/school-payment.repository';
import { StudentAccessPinRepository } from './repositories/student-access-pin.repository';

import {
  SchoolAccessEntitlement,
  SchoolAccessEntitlementSchema,
} from './schemas/school-access-entitlement.schema';
import {
  SchoolAccessPin,
  SchoolAccessPinSchema,
} from './schemas/school-access-pin.schema';
import {
  SchoolPaymentSettings,
  SchoolPaymentSettingsSchema,
} from './schemas/school-payment-settings.schema';
import {
  SchoolPayment,
  SchoolPaymentSchema,
} from './schemas/school-payment.schema';
import {
  SchoolSeatAllocation,
  SchoolSeatAllocationSchema,
} from './schemas/school-seat-allocation.schema';
import {
  StudentAccessEntitlement,
  StudentAccessEntitlementSchema,
} from './schemas/student-access-entitlement.schema';
import {
  StudentAccessPin,
  StudentAccessPinSchema,
} from './schemas/student-access-pin.schema';

import { CloudinaryModule } from '../../common/infrastructure/cloudinary/cloudinary.module';
import { AcademicPeriodsModule } from '../academic-periods/academic-periods.module';
import { AcademicSessionsModule } from '../academic-sessions/academic-sessions.module';
import { SchoolSecurityModule } from '../school-security/school-security.module';
import { SchoolsModule } from '../schools/schools.module';
import { UserSessionModule } from '../user-session/user-session.module';
import { AdminSchoolPaymentController } from './controllers/admin-school-payment.controller';
import { SchoolAccessEntitlementRepository } from './repositories/school-access-entitlement.repository';
import { SchoolPaymentSettingsRepository } from './repositories/school-payment-settings.repository';
import { SchoolSeatAllocationRepository } from './repositories/school-seat-allocation.repository';
import { StudentAccessEntitlementRepository } from './repositories/student-access-entitlement.repository';
import { SchoolAccessEntitlementService } from './services/school-access-entitlement.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: SchoolPayment.name, schema: SchoolPaymentSchema },
      { name: SchoolAccessPin.name, schema: SchoolAccessPinSchema },
      { name: StudentAccessPin.name, schema: StudentAccessPinSchema },
      {
        name: SchoolAccessEntitlement.name,
        schema: SchoolAccessEntitlementSchema,
      },
      {
        name: StudentAccessEntitlement.name,
        schema: StudentAccessEntitlementSchema,
      },
      {
        name: SchoolSeatAllocation.name,
        schema: SchoolSeatAllocationSchema,
      },
      {
        name: SchoolPaymentSettings.name,
        schema: SchoolPaymentSettingsSchema,
      },
    ]),
    AcademicSessionsModule,
    AcademicPeriodsModule,
    CloudinaryModule,
    UserSessionModule,
    SchoolSecurityModule,
    forwardRef(() => SchoolsModule),
  ],
  controllers: [
    SchoolPaymentController,
    AdminSchoolPaymentController,
    SchoolAccessPinController,
    StudentAccessPinController,
  ],
  providers: [
    SchoolPaymentService,
    SchoolPaymentAdminService,
    SchoolAccessPinService,
    SchoolAccessEntitlementService,
    StudentAccessPinService,
    SchoolPaymentRepository,
    SchoolAccessEntitlementRepository,
    StudentAccessEntitlementRepository,
    SchoolAccessPinRepository,
    SchoolSeatAllocationRepository,
    SchoolPaymentSettingsRepository,
    StudentAccessPinRepository,
  ],
  exports: [
    SchoolPaymentService,
    SchoolAccessPinService,
    StudentAccessPinService,
    SchoolAccessEntitlementService,
    SchoolSeatAllocationRepository,
  ],
})
export class SchoolPaymentModule {}
