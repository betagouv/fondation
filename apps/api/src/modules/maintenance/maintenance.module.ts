import { Module } from '@nestjs/common';

import { MaintenanceService } from './infrastructure/maintenance.service';

@Module({
  exports: [MaintenanceService],
  providers: [MaintenanceService],
})
export class MaintenanceModule {}
