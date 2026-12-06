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
        { $set: { ...update, isActive: true } },
        { returnDocument: 'after', runValidators: true },
      );
    }

    try {
      return await new this.settingsModel({
        ...update,
        isActive: true,
      }).save();
    } catch (error: unknown) {
      // Another request may have created the active settings record.
      const mongoError = error as { code?: number };

      if (mongoError.code !== 11000) {
        throw error;
      }

      return await this.settingsModel.findOneAndUpdate(
        { isActive: true },
        {
          $set: { ...update, isActive: true },
        },
        {
          returnDocument: 'after',
          runValidators: true,
        },
      );
    }
  }
}
