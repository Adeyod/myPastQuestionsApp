import { forwardRef, Module } from '@nestjs/common';

import { AcademicPeriodsModule } from '../academic-periods/academic-periods.module';
import { AcademicSessionsModule } from '../academic-sessions/academic-sessions.module';
import { SchoolPaymentModule } from '../school_payment/school_payment.module';
import { SchoolPaymentAccessService } from './school-payment-access.service';

@Module({
  imports: [
    forwardRef(() => SchoolPaymentModule),
    AcademicSessionsModule,
    AcademicPeriodsModule,
  ],
  providers: [SchoolPaymentAccessService],
  exports: [SchoolPaymentAccessService],
})
export class SchoolPaymentAccessModule {}
