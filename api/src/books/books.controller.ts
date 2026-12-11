import { Controller, Get, Param, Query, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
@Controller('books')
export class BooksController {
  constructor(private readonly prisma: PrismaService) {}
  @Get() findAll(@Query('genreId') genreId?: string, @Query('search') search?: string, @Query('sort') sort?: string) {
    return this.prisma.book.findMany({ where: { ...(genreId ? { genreId } : {}), ...(search?.trim() ? { OR: [{ title: { contains: search.trim(), mode: 'insensitive' } }, { author: { contains: search.trim(), mode: 'insensitive' } }] } : {}) }, include: { genre: true }, orderBy: sort === 'author' ? { author: 'asc' } : sort === 'title' ? { title: 'asc' } : { title: 'asc' } });
  }
  @Get(':id') async findOne(@Param('id') id: string) {
    const book = await this.prisma.book.findUnique({ where: { id }, include: { genre: true, reviews: { include: { user: { select: { firstName: true, lastName: true } } } } } });
    if (!book) throw new NotFoundException('Book not found');
    return book;
  }
}
