import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { BEARER } from './documento.js';
import { ErrorResponseSchema } from './schemas.js';

/**
 * Lo que cambia entre rutas en un ejemplo de error: la ruta que lo produjo y
 * el mensaje real que devuelve la API en ese caso.
 */
export type EjemploError = { path: string; message: string | string[] };

/** Ejemplo con la forma comun de ErrorResponseSchema. */
function ejemplo(statusCode: number, { path, message }: EjemploError) {
  return { statusCode, path, timestamp: '2026-11-29T15:00:00.000Z', message };
}

function respuesta(statusCode: number, description: string, ej: EjemploError) {
  return {
    description,
    type: ErrorResponseSchema,
    example: ejemplo(statusCode, ej),
  };
}

/** Ruta que exige JWT: candado en Swagger y respuesta 401 documentada. */
export const ConToken = (path: string) =>
  applyDecorators(
    ApiBearerAuth(BEARER),
    ApiUnauthorizedResponse(
      respuesta(401, 'Falta el token, está mal formado o venció.', {
        path,
        message: 'Unauthorized',
      }),
    ),
  );

/** 401 de una ruta publica, por ejemplo credenciales incorrectas. */
export const NoAutenticado = (description: string, ej: EjemploError) =>
  ApiUnauthorizedResponse(respuesta(401, description, ej));

/** El token es válido, pero el rol o la propiedad no alcanzan. */
export const Prohibido = (
  description: string,
  path: string,
  message = 'Su cuenta no tiene permiso para esta acción',
) => ApiForbiddenResponse(respuesta(403, description, { path, message }));

export const NoEncontrado = (description: string, ej: EjemploError) =>
  ApiNotFoundResponse(respuesta(404, description, ej));

export const DatosInvalidos = (description: string, ej: EjemploError) =>
  ApiBadRequestResponse(respuesta(400, description, ej));

export const Conflicto = (description: string, ej: EjemploError) =>
  ApiConflictResponse(respuesta(409, description, ej));

export const DemasiadosIntentos = (description: string, path: string) =>
  ApiTooManyRequestsResponse(
    respuesta(429, description, {
      path,
      message: 'ThrottlerException: Too Many Requests',
    }),
  );

/** Mensaje comun cuando el cuerpo no pasa la validacion de los DTO. */
export const CUERPO_INVALIDO = 'El cuerpo no cumple el contrato del DTO.';
