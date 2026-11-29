import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module.js';
import { HazirOlmaController } from './hazir-olma.controller.js';
import { HealthController } from './health.controller.js';

@Module({
  imports: [DatabaseModule],
  controllers: [HealthController, HazirOlmaController],
})
export class HealthModule {}
