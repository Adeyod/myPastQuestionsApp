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

  async updateActiveSettings(
    update: Partial<SchoolPaymentSettings>,
  ): Promise<SchoolPaymentSettingsDocument | null> {
    const existing = await this.findActiveSchoolPaymentSetting();

    if (existing) {
      return await this.settingsModel.findByIdAndUpdate(
        existing._id,
        { $set: update },
        { returnDocument: 'after', runValidators: true },
      );
    }

    return await this.settingsModel.create({
      ...update,
      isActive: update.isActive ?? true,
    });
  }
}
