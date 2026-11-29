import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto.js';
import { EnrollmentsQueryDto } from './dto/enrollments-query.dto.js';
import { EnrollmentsService } from './enrollments.service.js';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { DatosInvalidos, NoEncontrado } from '../openapi/respuestas.js';
import { ErrorResponseSchema } from '../openapi/schemas.js';

@ApiTags('enrollments')
@Controller()
export class EnrollmentsController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Get('enrollments')
  @ApiOkResponse({ description: 'Matrículas paginadas.' })
  @DatosInvalidos()
  findAll(@Query() query: EnrollmentsQueryDto) {
    return this.enrollmentsService.findAll(query);
  }

  @Get('students/:studentId/enrollments')
  @ApiOkResponse({ description: 'Matrículas del estudiante.' })
  @NoEncontrado('No existe el estudiante.')
  findByStudent(
    @Param('studentId', ParseIntPipe) studentId: number,
    @Query() query: EnrollmentsQueryDto,
  ) {
    return this.enrollmentsService.findByStudent(studentId, query);
  }

  @Get('courses/:courseId/enrollments')
  @ApiOkResponse({ description: 'Matrículas del curso.' })
  @NoEncontrado('No existe el curso.')
  findByCourse(
    @Param('courseId', ParseIntPipe) courseId: number,
    @Query() query: EnrollmentsQueryDto,
  ) {
    return this.enrollmentsService.findByCourse(courseId, query);
  }

  @Post('enrollments')
  @ApiCreatedResponse({ description: 'Matrícula creada.' })
  @ApiBadRequestResponse({
    description: 'Datos inválidos o estudiante inactivo.',
    type: ErrorResponseSchema,
  })
  @NoEncontrado('No existe el estudiante o el curso.')
  @ApiConflictResponse({
    description: 'El estudiante ya está matriculado en ese curso.',
    type: ErrorResponseSchema,
  })
  create(@Body() createEnrollmentDto: CreateEnrollmentDto) {
    return this.enrollmentsService.create(createEnrollmentDto);
  }

  @Delete('enrollments/:id')
  @ApiOkResponse({ description: 'Matrícula cancelada.' })
  @NoEncontrado('No existe la matrícula.')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.enrollmentsService.remove(id);
  }
}
