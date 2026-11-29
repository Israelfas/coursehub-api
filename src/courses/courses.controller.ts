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
  ApiConflictResponse,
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
  ConToken,
  DatosInvalidos,
  NoEncontrado,
  Prohibido,
} from '../openapi/respuestas.js';
import {
  CourseSchema,
  ErrorResponseSchema,
  PaginatedCoursesSchema,
} from '../openapi/schemas.js';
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
  @DatosInvalidos('Algún parámetro de consulta está fuera de rango.')
  findAll(@Query() query: CoursesQueryDto) {
    return this.coursesService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtiene un curso' })
  @ApiParam({ name: 'id', type: Number, example: 12 })
  @ApiOkResponse({ type: CourseSchema })
  @DatosInvalidos('El id no es un número.')
  @NoEncontrado('No existe un curso con ese id.')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.coursesService.findOne(id);
  }

  // El orden de los guards importa: primero identidad, luego permiso.
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Crea un curso. Solo admin o teacher' })
  @ConToken()
  @Prohibido('La cuenta no tiene rol admin ni teacher.')
  @ApiCreatedResponse({
    description: 'Curso creado. createdByUserId sale del token, no del cuerpo.',
    type: CourseSchema,
  })
  @DatosInvalidos()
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
  @ConToken()
  @Prohibido(
    'La cuenta no es admin ni teacher, o el teacher no creó ese curso.',
  )
  @ApiOkResponse({ type: CourseSchema })
  @DatosInvalidos()
  @NoEncontrado('No existe un curso con ese id.')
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
  @ConToken()
  @Prohibido('La cuenta no es admin.')
  @ApiOkResponse({ description: 'Curso eliminado.', type: CourseSchema })
  @NoEncontrado('No existe un curso con ese id.')
  @ApiConflictResponse({
    description: 'El curso todavía tiene matrículas.',
    type: ErrorResponseSchema,
  })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.coursesService.remove(id);
  }
}
