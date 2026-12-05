import { Test, TestingModule } from '@nestjs/testing';
import { SchoolPaymentAccessController } from './school-payment-access.controller';

describe('SchoolPaymentAccessController', () => {
  let controller: SchoolPaymentAccessController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SchoolPaymentAccessController],
    }).compile();

    controller = module.get<SchoolPaymentAccessController>(SchoolPaymentAccessController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
