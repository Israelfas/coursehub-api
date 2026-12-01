import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto.js';
import { EnrollmentsQueryDto } from './dto/enrollments-query.dto.js';
import { EnrollmentsService } from './enrollments.service.js';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { UserRole } from '../users/entities/user-role.enum.js';
import {
  Conflicto,
  ConToken,
  DatosInvalidos,
  NoEncontrado,
  Prohibido,
} from '../openapi/respuestas.js';

/** Las matriculas relacionan estudiantes y cursos: mismas reglas que estudiantes. */
@ApiTags('enrollments')
@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.TEACHER)
export class EnrollmentsController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Get('enrollments')
  @ConToken('/v1/enrollments')
  @Prohibido('La cuenta no es admin ni teacher.', '/v1/enrollments')
  @ApiOkResponse({ description: 'Matrículas paginadas.' })
  @DatosInvalidos('Algún parámetro de consulta está fuera de rango.', {
    path: '/v1/enrollments?limit=999',
    message: ['limit must not be greater than 50'],
  })
  findAll(@Query() query: EnrollmentsQueryDto) {
    return this.enrollmentsService.findAll(query);
  }

  @Get('students/:studentId/enrollments')
  @ConToken('/v1/students/12/enrollments')
  @Prohibido('La cuenta no es admin ni teacher.', '/v1/students/12/enrollments')
  @ApiOkResponse({ description: 'Matrículas del estudiante.' })
  @NoEncontrado('No existe el estudiante.', {
    path: '/v1/students/12/enrollments',
    message: 'Estudiante con id 12 no encontrado',
  })
  findByStudent(
    @Param('studentId', ParseIntPipe) studentId: number,
    @Query() query: EnrollmentsQueryDto,
  ) {
    return this.enrollmentsService.findByStudent(studentId, query);
  }

  @Get('courses/:courseId/enrollments')
  @ConToken('/v1/courses/12/enrollments')
  @Prohibido('La cuenta no es admin ni teacher.', '/v1/courses/12/enrollments')
  @ApiOkResponse({ description: 'Matrículas del curso.' })
  @NoEncontrado('No existe el curso.', {
    path: '/v1/courses/12/enrollments',
    message: 'Curso con id 12 no encontrado',
  })
  findByCourse(
    @Param('courseId', ParseIntPipe) courseId: number,
    @Query() query: EnrollmentsQueryDto,
  ) {
    return this.enrollmentsService.findByCourse(courseId, query);
  }

  @Post('enrollments')
  @ConToken('/v1/enrollments')
  @Prohibido('La cuenta no es admin ni teacher.', '/v1/enrollments')
  @ApiCreatedResponse({ description: 'Matrícula creada.' })
  @DatosInvalidos('Datos inválidos o estudiante inactivo.', {
    path: '/v1/enrollments',
    message: 'Un estudiante inactivo no puede matricularse',
  })
  @NoEncontrado('No existe el estudiante o el curso.', {
    path: '/v1/enrollments',
    message: 'Estudiante con id 12 no encontrado',
  })
  @Conflicto('El estudiante ya está matriculado en ese curso.', {
    path: '/v1/enrollments',
    message: 'El estudiante ya está matriculado en este curso',
  })
  create(@Body() createEnrollmentDto: CreateEnrollmentDto) {
    return this.enrollmentsService.create(createEnrollmentDto);
  }

  @Delete('enrollments/:id')
  @ConToken('/v1/enrollments/12')
  @Prohibido('La cuenta no es admin ni teacher.', '/v1/enrollments/12')
  @ApiOkResponse({ description: 'Matrícula cancelada.' })
  @NoEncontrado('No existe la matrícula.', {
    path: '/v1/enrollments/12',
    message: 'Matrícula con id 12 no encontrada',
  })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.enrollmentsService.remove(id);
  }
}
