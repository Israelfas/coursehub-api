import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { BEARER } from './documento.js';
import { ErrorResponseSchema } from './schemas.js';

/** Ejemplo realista de cada error, con la forma comun de ErrorResponseSchema. */
function ejemplo(statusCode: number, message: string | string[]) {
  return {
    statusCode,
    path: '/v1/courses/12',
    timestamp: '2026-11-29T15:00:00.000Z',
    message,
  };
}

/** Ruta que exige JWT: candado en Swagger y respuesta 401 documentada. */
export const ConToken = () =>
  applyDecorators(
    ApiBearerAuth(BEARER),
    ApiUnauthorizedResponse({
      description: 'Falta el token, está mal formado o venció.',
      type: ErrorResponseSchema,
      example: ejemplo(401, 'Unauthorized'),
    }),
  );

/** El token es válido, pero el rol o la propiedad no alcanzan. */
export const Prohibido = (description: string) =>
  ApiForbiddenResponse({
    description,
    type: ErrorResponseSchema,
    example: ejemplo(403, 'Forbidden resource'),
  });

export const NoEncontrado = (description: string) =>
  ApiNotFoundResponse({
    description,
    type: ErrorResponseSchema,
    example: ejemplo(404, 'Curso con id 12 no encontrado'),
  });

export const DatosInvalidos = (
  description = 'El cuerpo o los parámetros no cumplen el contrato.',
) =>
  ApiBadRequestResponse({
    description,
    type: ErrorResponseSchema,
    example: ejemplo(400, [
      'level must be one of the following values: beginner, intermediate, advanced',
    ]),
  });
