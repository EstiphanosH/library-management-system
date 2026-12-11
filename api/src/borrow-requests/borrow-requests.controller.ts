import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards, BadRequestException } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard, LibrarianGuard } from '../common/auth.guard.js';
import { BorrowRequestsService } from './borrow-requests.service.js';
@Controller('borrow-requests')
@UseGuards(AuthGuard)
export class BorrowRequestsController {
  constructor(private readonly service: BorrowRequestsService) {}
  @Post() create(@Req() req: Request, @Body() body: { bookIds: string[] }) { return this.service.create(req.user!.sub, body.bookIds); }
  @Get('mine') mine(@Req() req: Request) { return this.service.findMine(req.user!.sub); }
  @Patch(':id/status') @UseGuards(AuthGuard, LibrarianGuard) updateStatus(@Param('id') id: string, @Body() body: { status: string }) {
    if (!body?.status) throw new BadRequestException('status is required');
    return this.service.updateStatus(id, body.status as any);
  }
}
