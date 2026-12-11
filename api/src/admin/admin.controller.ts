import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { AuthGuard, LibrarianGuard } from '../common/auth.guard.js';
import { BorrowRequestsService } from '../borrow-requests/borrow-requests.service.js';
import { BookingsService } from '../bookings/bookings.service.js';
@Controller('admin')
@UseGuards(AuthGuard, LibrarianGuard)
export class AdminController {
  constructor(private readonly borrow: BorrowRequestsService, private readonly bookings: BookingsService) {}
  @Get('borrow-requests') borrowRequests() { return this.borrow.findAll(); }
  @Patch('borrow-requests/:id/status') updateBorrowRequest(@Param('id') id: string, @Body() body: { status: string }) { return this.borrow.updateStatus(id, body.status as any); }
  @Get('bookings') allBookings() { return this.bookings.findAll(); }
}
