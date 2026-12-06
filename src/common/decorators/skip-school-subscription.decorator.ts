import { SetMetadata } from '@nestjs/common';

export const SKIP_SCHOOL_SUBSCRIPTION_KEY = 'skipSchoolSubscription';

export const SkipSchoolSubscription = () =>
  SetMetadata(SKIP_SCHOOL_SUBSCRIPTION_KEY, true);
