import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CreateStudentDto } from './dto/create-student.dto.js';
import { StudentsQueryDto } from './dto/students-query.dto.js';
import { UpdateStudentDto } from './dto/update-student.dto.js';
import { UpdateStudentStatusDto } from './dto/update-student-status.dto.js';
import { ParseStudentIdPipe } from './pipes/parse-student-id.pipe.js';
import { StudentsService } from './students.service.js';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  Conflicto,
  CUERPO_INVALIDO,
  DatosInvalidos,
  NoEncontrado,
} from '../openapi/respuestas.js';

@ApiTags('students')
@Controller('students')
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Get()
  @ApiOkResponse({ description: 'Estudiantes que cumplen los filtros.' })
  @DatosInvalidos('Algún filtro no es válido.', {
    path: '/v1/students?semester=11',
    message: ['semester must not be greater than 10'],
  })
  findAll(@Query() filters: StudentsQueryDto) {
    return this.studentsService.findAll(filters);
  }

  @Get(':id')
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
