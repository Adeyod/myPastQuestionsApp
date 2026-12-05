import { Test, TestingModule } from '@nestjs/testing';
import { SchoolPaymentAccessService } from './school-payment-access.service';

describe('SchoolPaymentAccessService', () => {
  let service: SchoolPaymentAccessService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [SchoolPaymentAccessService],
    }).compile();

    service = module.get<SchoolPaymentAccessService>(SchoolPaymentAccessService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
