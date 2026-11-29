import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { AuthenticatedUser } from '../auth/types/jwt-payload.type.js';
import {
  Conflicto,
  ConToken,
  CUERPO_INVALIDO,
  DatosInvalidos,
  NoEncontrado,
  Prohibido,
} from '../openapi/respuestas.js';
import { CourseSchema, PaginatedCoursesSchema } from '../openapi/schemas.js';
import { UserRole } from '../users/entities/user-role.enum.js';
import { CoursesQueryDto } from './dto/courses-query.dto.js';
import { CreateCourseDto } from './dto/create-course.dto.js';
import { UpdateCourseDto } from './dto/update-course.dto.js';
import { UpdateCourseUseCase } from './application/update-course.use-case.js';
import { CoursesService } from './courses.service.js';

@ApiTags('courses')
@Controller('courses')
export class CoursesController {
  constructor(
    private readonly coursesService: CoursesService,
    private readonly updateCourse: UpdateCourseUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Lista los cursos con filtro, paginación y orden' })
  @ApiOkResponse({ type: PaginatedCoursesSchema })
  @DatosInvalidos('Algún parámetro de consulta está fuera de rango.', {
    path: '/v1/courses?limit=999',
    message: ['limit must not be greater than 50'],
  })
  findAll(@Query() query: CoursesQueryDto) {
    return this.coursesService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtiene un curso' })
  @ApiParam({ name: 'id', type: Number, example: 12 })
  @ApiOkResponse({ type: CourseSchema })
  @DatosInvalidos('El id no es un número.', {
    path: '/v1/courses/abc',
    message: 'Validation failed (numeric string is expected)',
  })
  @NoEncontrado('No existe un curso con ese id.', {
    path: '/v1/courses/12',
    message: 'Curso con id 12 no encontrado',
  })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.coursesService.findOne(id);
  }

  // El orden de los guards importa: primero identidad, luego permiso.
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Crea un curso. Solo admin o teacher' })
  @ConToken('/v1/courses')
  @Prohibido('La cuenta no tiene rol admin ni teacher.', '/v1/courses')
  @ApiCreatedResponse({
    description: 'Curso creado. createdByUserId sale del token, no del cuerpo.',
    type: CourseSchema,
  })
  @DatosInvalidos(CUERPO_INVALIDO, {
    path: '/v1/courses',
    message: [
      'level must be one of the following values: beginner, intermediate, advanced',
    ],
  })
  create(
    @Body() createCourseDto: CreateCourseDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.coursesService.create(createCourseDto, actor);
  }

  /**
   * Administradores y docentes pueden intentarlo; que el docente sea el dueno
   * lo decide UpdateCourseUseCase, porque el guard no conoce el curso.
   */
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({
    summary: 'Actualiza un curso. Admin cualquiera, teacher solo los suyos',
  })
  @ApiParam({ name: 'id', type: Number, example: 12 })
  @ConToken('/v1/courses/12')
  @Prohibido(
    'La cuenta no es admin ni teacher, o el teacher no creó ese curso.',
    '/v1/courses/12',
    'Solo puede modificar los cursos que creó',
  )
  @ApiOkResponse({ type: CourseSchema })
  @DatosInvalidos(CUERPO_INVALIDO, {
    path: '/v1/courses/12',
    message: ['title should not be empty'],
  })
  @NoEncontrado('No existe un curso con ese id.', {
    path: '/v1/courses/12',
    message: 'Curso con id 12 no encontrado',
  })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateCourseDto: UpdateCourseDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    // El controlador solo traduce HTTP: la regla vive en el caso de uso.
    return this.updateCourse.ejecutar(id, updateCourseDto, actor);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Elimina un curso. Solo admin' })
  @ApiParam({ name: 'id', type: Number, example: 12 })
  @ConToken('/v1/courses/12')
  @Prohibido('La cuenta no es admin.', '/v1/courses/12')
  @ApiOkResponse({ description: 'Curso eliminado.', type: CourseSchema })
  @NoEncontrado('No existe un curso con ese id.', {
    path: '/v1/courses/12',
    message: 'Curso con id 12 no encontrado',
  })
  @Conflicto('El curso todavía tiene matrículas.', {
    path: '/v1/courses/12',
    message: 'No se puede eliminar un recurso que todavía tiene matrículas',
  })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.coursesService.remove(id);
  }
}
