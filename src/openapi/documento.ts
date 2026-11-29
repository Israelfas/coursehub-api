import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

/** Nombre del esquema de seguridad que usan las rutas protegidas. */
export const BEARER = 'bearer';

/**
 * Contrato OpenAPI generado desde los controladores. Se crea despues de
 * configurarAplicacion(), que activa el versionado, para que las rutas
 * documentadas sean las reales: /v1/courses y no /courses.
 */
export function crearDocumentoOpenApi(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('CourseHub API')
    .setDescription(
      'API REST de cursos, estudiantes y matrículas. Las rutas de recursos ' +
        'llevan la versión en la URI (/v1). Las rutas marcadas con candado ' +
        'exigen la cabecera Authorization: Bearer <accessToken> obtenido en ' +
        'POST /v1/auth/login. Todos los errores comparten la forma ErrorResponseSchema.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      BEARER,
    )
    .build();

  return SwaggerModule.createDocument(app, config);
}
