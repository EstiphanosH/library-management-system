import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../common/auth.guard.js';
import { BookingsService } from './bookings.service.js';
@Controller()
export class BookingsController {
  constructor(private readonly service: BookingsService) {}
  @Get('spaces') spaces() { return this.service.listSpaces(); }
  @Post('bookings') @UseGuards(AuthGuard) create(@Req() req: Request, @Body() body: any) { return this.service.create(req.user!.sub, body); }
  @Get('bookings/mine') @UseGuards(AuthGuard) mine(@Req() req: Request) { return this.service.findMine(req.user!.sub); }
}
