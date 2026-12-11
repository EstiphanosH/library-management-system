import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
@Controller('genres')
export class GenresController { constructor(private readonly prisma: PrismaService) {} @Get() findAll() { return this.prisma.genre.findMany({ orderBy: { name: 'asc' } }); } }
