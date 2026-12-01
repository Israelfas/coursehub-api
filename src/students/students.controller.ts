import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CreateStudentDto } from './dto/create-student.dto.js';
import { StudentsQueryDto } from './dto/students-query.dto.js';
import { UpdateStudentDto } from './dto/update-student.dto.js';
import { UpdateStudentStatusDto } from './dto/update-student-status.dto.js';
import { ParseStudentIdPipe } from './pipes/parse-student-id.pipe.js';
import { StudentsService } from './students.service.js';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { UserRole } from '../users/entities/user-role.enum.js';
import {
  Conflicto,
  ConToken,
  CUERPO_INVALIDO,
  DatosInvalidos,
  NoEncontrado,
  Prohibido,
} from '../openapi/respuestas.js';

/**
 * Los estudiantes son datos personales: nombre, correo y edad. Solo el
 * personal (admin y teacher) los consulta o modifica, siempre con JWT.
 * Eliminar un estudiante queda reservado a admin, igual que con los cursos.
 */
@ApiTags('students')
@Controller('students')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.TEACHER)
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Get()
  @ConToken('/v1/students')
  @Prohibido('La cuenta no es admin ni teacher.', '/v1/students')
  @ApiOkResponse({ description: 'Estudiantes que cumplen los filtros.' })
  @DatosInvalidos('Algún filtro no es válido.', {
    path: '/v1/students?semester=11',
    message: ['semester must not be greater than 10'],
  })
  findAll(@Query() filters: StudentsQueryDto) {
    return this.studentsService.findAll(filters);
  }

  @Get(':id')
  @ConToken('/v1/students/12')
  @Prohibido('La cuenta no es admin ni teacher.', '/v1/students/12')
  @ApiOkResponse({ description: 'El estudiante.' })
  @DatosInvalidos('El id no es un número válido.', {
    path: '/v1/students/abc',
    message: 'El id del estudiante debe ser un entero positivo',
  })
  @NoEncontrado('No existe un estudiante con ese id.', {
    path: '/v1/students/12',
    message: 'Estudiante con id 12 no encontrado',
  })
  findOne(@Param('id', ParseStudentIdPipe) id: number) {
    return this.studentsService.findOne(id);
  }

  @Post()
  @ConToken('/v1/students')
  @Prohibido('La cuenta no es admin ni teacher.', '/v1/students')
  @ApiCreatedResponse({ description: 'Estudiante creado.' })
  @DatosInvalidos(CUERPO_INVALIDO, {
    path: '/v1/students',
    message: ['email must be an email'],
  })
  @Conflicto('Ya existe un estudiante con ese correo.', {
    path: '/v1/students',
    message: 'Ya existe un estudiante con este correo',
  })
  create(@Body() createStudentDto: CreateStudentDto) {
    return this.studentsService.create(createStudentDto);
  }

  @Patch(':id/status')
  @ConToken('/v1/students/12/status')
  @Prohibido('La cuenta no es admin ni teacher.', '/v1/students/12/status')
  @ApiOkResponse({ description: 'Estado actualizado.' })
  @DatosInvalidos(CUERPO_INVALIDO, {
    path: '/v1/students/12/status',
    message: ['isActive must be a boolean value'],
  })
  @NoEncontrado('No existe un estudiante con ese id.', {
    path: '/v1/students/12',
    message: 'Estudiante con id 12 no encontrado',
  })
  updateStatus(
    @Param('id', ParseStudentIdPipe) id: number,
    @Body() updateStudentStatusDto: UpdateStudentStatusDto,
  ) {
    return this.studentsService.updateStatus(id, updateStudentStatusDto);
  }

  @Patch(':id')
  @ConToken('/v1/students/12')
  @Prohibido('La cuenta no es admin ni teacher.', '/v1/students/12')
  @ApiOkResponse({ description: 'Estudiante actualizado.' })
  @DatosInvalidos(CUERPO_INVALIDO, {
    path: '/v1/students/12',
    message: ['semester must not be greater than 10'],
  })
  @NoEncontrado('No existe un estudiante con ese id.', {
    path: '/v1/students/12',
    message: 'Estudiante con id 12 no encontrado',
  })
  update(
    @Param('id', ParseStudentIdPipe) id: number,
    @Body() updateStudentDto: UpdateStudentDto,
  ) {
    return this.studentsService.update(id, updateStudentDto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ConToken('/v1/students/12')
  @Prohibido('La cuenta no es admin.', '/v1/students/12')
  @ApiOkResponse({ description: 'Estudiante eliminado.' })
  @NoEncontrado('No existe un estudiante con ese id.', {
    path: '/v1/students/12',
    message: 'Estudiante con id 12 no encontrado',
  })
  @Conflicto('El estudiante está inactivo o todavía tiene matrículas.', {
    path: '/v1/students/12',
    message: 'No se puede eliminar un estudiante inactivo',
  })
  remove(@Param('id', ParseStudentIdPipe) id: number) {
    return this.studentsService.remove(id);
  }
}
