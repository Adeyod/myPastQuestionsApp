import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  SchoolPaymentSettings,
  SchoolPaymentSettingsDocument,
} from '../schemas/school-payment-settings.schema';

@Injectable()
export class SchoolPaymentSettingsRepository {
  constructor(
    @InjectModel(SchoolPaymentSettings.name)
    private readonly settingsModel: Model<SchoolPaymentSettings>,
  ) {}

  async findActiveSchoolPaymentSetting(): Promise<SchoolPaymentSettingsDocument | null> {
    const response = await this.settingsModel.findOne({ isActive: true });

    return response;
  }
}
