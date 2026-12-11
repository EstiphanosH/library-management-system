import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller.js';
import { BorrowRequestsModule } from '../borrow-requests/borrow-requests.module.js';
import { BookingsModule } from '../bookings/bookings.module.js';
@Module({ imports: [BorrowRequestsModule, BookingsModule], controllers: [AdminController] }) export class AdminModule {}
