import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../users/entities/user-role.enum.js';

/*
 * Esquemas solo para el contrato OpenAPI. Describen lo que la API devuelve;
 * no son entidades ni se usan para validar. Separarlos evita publicar columnas
 * internas, como el hash de la contrasena, en la documentacion.
 */

/** Forma comun de todos los errores (ver common/filters/error-response.ts). */
export class ErrorResponseSchema {
  @ApiProperty({ example: 403 })
  statusCode: number;

  @ApiProperty({ example: '/v1/courses/12' })
  path: string;

  @ApiProperty({ example: '2026-11-29T15:00:00.000Z' })
  timestamp: string;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    example: 'Solo puede modificar los cursos que creó',
  })
  message: string | string[];
}

export class CourseSchema {
  @ApiProperty({ example: 12 })
  id: number;

  @ApiProperty({ example: 'Arquitectura en capas' })
  title: string;

  @ApiProperty({
    enum: ['beginner', 'intermediate', 'advanced'],
    example: 'intermediate',
  })
  level: string;

  @ApiProperty({
    nullable: true,
    example: 12,
    description:
      'Quién creó el curso. Null en cursos anteriores a la Semana 10.',
  })
  createdByUserId: number | null;
}

class PaginationMetaSchema {
  @ApiProperty({ example: 11 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;

  @ApiProperty({ example: 2 })
  totalPages: number;
}

export class PaginatedCoursesSchema {
  @ApiProperty({ type: [CourseSchema] })
  items: CourseSchema[];

  @ApiProperty({ type: PaginationMetaSchema })
  meta: PaginationMetaSchema;
}

export class PublicUserSchema {
  @ApiProperty({ example: 14 })
  id: number;

  @ApiProperty({ example: 'ana@example.com' })
  email: string;

  @ApiProperty({ enum: UserRole, example: UserRole.STUDENT })
  role: UserRole;

  @ApiProperty({ example: '2026-11-29T15:00:00.000Z' })
  createdAt: string;
}

export class LoginResponseSchema {
  @ApiProperty({
    description:
      'JWT para la cabecera Authorization: Bearer <token>. Vence según JWT_EXPIRES_IN.',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  accessToken: string;

  @ApiProperty({ type: PublicUserSchema })
  user: PublicUserSchema;
}

export class AuthenticatedUserSchema {
  @ApiProperty({ example: 14 })
  id: number;

  @ApiProperty({ example: 'ana@example.com' })
  email: string;

  @ApiProperty({ enum: UserRole, example: UserRole.STUDENT })
  role: UserRole;
}
