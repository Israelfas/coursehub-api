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
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { DatosInvalidos, NoEncontrado } from '../openapi/respuestas.js';
import { ErrorResponseSchema } from '../openapi/schemas.js';

@ApiTags('students')
@Controller('students')
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Get()
  @ApiOkResponse({ description: 'Estudiantes que cumplen los filtros.' })
  @DatosInvalidos()
  findAll(@Query() filters: StudentsQueryDto) {
    return this.studentsService.findAll(filters);
  }

  @Get(':id')
  @ApiOkResponse({ description: 'El estudiante.' })
  @DatosInvalidos('El id no es un número válido.')
  @NoEncontrado('No existe un estudiante con ese id.')
  findOne(@Param('id', ParseStudentIdPipe) id: number) {
    return this.studentsService.findOne(id);
  }

  @Post()
  @ApiCreatedResponse({ description: 'Estudiante creado.' })
  @DatosInvalidos()
  @ApiConflictResponse({
    description: 'Ya existe un estudiante con ese correo.',
    type: ErrorResponseSchema,
  })
  create(@Body() createStudentDto: CreateStudentDto) {
    return this.studentsService.create(createStudentDto);
  }

  @Patch(':id/status')
  @ApiOkResponse({ description: 'Estado actualizado.' })
  @DatosInvalidos()
  @NoEncontrado('No existe un estudiante con ese id.')
  updateStatus(
    @Param('id', ParseStudentIdPipe) id: number,
    @Body() updateStudentStatusDto: UpdateStudentStatusDto,
  ) {
    return this.studentsService.updateStatus(id, updateStudentStatusDto);
  }

  @Patch(':id')
  @ApiOkResponse({ description: 'Estudiante actualizado.' })
  @DatosInvalidos()
  @NoEncontrado('No existe un estudiante con ese id.')
  update(
    @Param('id', ParseStudentIdPipe) id: number,
    @Body() updateStudentDto: UpdateStudentDto,
  ) {
    return this.studentsService.update(id, updateStudentDto);
  }

  @Delete(':id')
  @ApiOkResponse({ description: 'Estudiante eliminado.' })
  @NoEncontrado('No existe un estudiante con ese id.')
  @ApiConflictResponse({
    description: 'El estudiante todavía tiene matrículas.',
    type: ErrorResponseSchema,
  })
  remove(@Param('id', ParseStudentIdPipe) id: number) {
    return this.studentsService.remove(id);
  }
}
