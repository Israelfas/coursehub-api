import { PartialType } from '@nestjs/swagger';
import { CreateCourseDto } from './create-course.dto.js';

// PartialType de @nestjs/swagger: hereda la validacion y ademas publica en el
// contrato que todos los campos son opcionales.
export class UpdateCourseDto extends PartialType(CreateCourseDto) {}
