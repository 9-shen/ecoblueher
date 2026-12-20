import { Module } from '@nestjs/common';
import { CouponsModule } from '../coupons/coupons.module';
import { GrowthModule } from '../growth/growth.module';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [CouponsModule, GrowthModule],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
