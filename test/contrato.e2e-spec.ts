import { INestApplication } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';
import request from 'supertest';
import { crearDocumentoOpenApi } from '../src/openapi/documento.js';
import { crearAppDePrueba } from './support/e2e-app.js';

type Operacion = {
  security?: Record<string, string[]>[];
  responses: Record<string, unknown>;
};

/** Operaciones que deben exigir JWT, y si ademas pueden responder 403. */
const PROTEGIDAS: Record<string, { prohibido: boolean }> = {
  'post /v1/courses': { prohibido: true },
  'patch /v1/courses/{id}': { prohibido: true },
  'delete /v1/courses/{id}': { prohibido: true },
  'get /v1/users': { prohibido: true },
  'get /v1/auth/me': { prohibido: false },
  'get /v1/students': { prohibido: true },
  'post /v1/students': { prohibido: true },
  'get /v1/students/{id}': { prohibido: true },
  'patch /v1/students/{id}': { prohibido: true },
  'delete /v1/students/{id}': { prohibido: true },
  'patch /v1/students/{id}/status': { prohibido: true },
  'get /v1/enrollments': { prohibido: true },
  'post /v1/enrollments': { prohibido: true },
  'delete /v1/enrollments/{id}': { prohibido: true },
  'get /v1/students/{studentId}/enrollments': { prohibido: true },
  'get /v1/courses/{courseId}/enrollments': { prohibido: true },
};

describe('Contrato OpenAPI (e2e)', () => {
  let app: INestApplication;
  let documento: OpenAPIObject;

  beforeAll(async () => {
    app = await crearAppDePrueba();
    documento = crearDocumentoOpenApi(app);
  });

  afterAll(async () => {
    await app.close();
  });

  function operaciones(): [string, string, Operacion][] {
    return Object.entries(documento.paths).flatMap(([ruta, metodos]) =>
      Object.entries(metodos as Record<string, Operacion>).map(
        ([metodo, op]) => [metodo, ruta, op] as [string, string, Operacion],
      ),
    );
  }

  it('documenta los recursos principales con la versión en la ruta', () => {
    const rutas = Object.keys(documento.paths);

    expect(rutas).toEqual(
      expect.arrayContaining([
        '/',
        '/v1/auth/register',
        '/v1/auth/login',
        '/v1/auth/me',
        '/v1/courses',
        '/v1/courses/{id}',
        '/v1/students',
        '/v1/enrollments',
        '/v1/users',
      ]),
    );
    // Fuera de la comprobacion de salud, ninguna ruta queda sin version.
    expect(rutas.filter((r) => r !== '/' && !r.startsWith('/v1/'))).toEqual([]);
  });

  it('cada operación documentada existe en la API real', async () => {
    for (const [metodo, ruta] of operaciones()) {
      const url = ruta.replace(/\{[^}]+\}/g, '1');
      const respuesta = await request(app.getHttpServer())[
        metodo as 'get' | 'post' | 'patch' | 'delete'
      ](url);

      // Un 404 del enrutador dice "Cannot GET ...": significaria que el
      // contrato promete una ruta que no existe. Un 404 de negocio si vale.
      const mensaje = String(respuesta.body?.message ?? '');
      expect(
        mensaje.startsWith('Cannot '),
        `${metodo.toUpperCase()} ${url}`,
      ).toBe(false);
    }
  });

  it('la ruta sin versión no existe: la versión es parte del contrato', async () => {
    await request(app.getHttpServer()).get('/courses').expect(404);
    await request(app.getHttpServer()).get('/v1/courses').expect(200);
  });

  it('las rutas protegidas declaran Bearer JWT y sus errores 401 y 403', () => {
    for (const [metodo, ruta, op] of operaciones()) {
      const clave = `${metodo} ${ruta}`;
      const protegida = PROTEGIDAS[clave];

      if (!protegida) {
        expect(op.security, `${clave} no debería pedir token`).toBeUndefined();
        continue;
      }

      expect(op.security, clave).toEqual([{ bearer: [] }]);
      expect(Object.keys(op.responses), clave).toContain('401');
      if (protegida.prohibido) {
        expect(Object.keys(op.responses), clave).toContain('403');
      }
    }

    expect(documento.components?.securitySchemes?.bearer).toMatchObject({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
    });
  });

  it('cada error documentado trae un ejemplo de su propio código', () => {
    for (const [metodo, ruta, op] of operaciones()) {
      for (const [codigo, respuesta] of Object.entries(op.responses)) {
        if (Number(codigo) < 400) continue;

        const ejemplo = (
          respuesta as {
            content?: Record<
              string,
              { example?: { statusCode: number; path: string } }
            >;
          }
        ).content?.['application/json']?.example;
        const clave = `${metodo} ${ruta} ${codigo}`;

        // Sin ejemplo propio, Swagger mostraria el del esquema comun, que es
        // de otro codigo y otra ruta: el lector veria un error que no pasa.
        expect(ejemplo, clave).toBeDefined();
        expect(ejemplo?.statusCode, clave).toBe(Number(codigo));
        expect(ejemplo?.path, clave).toMatch(/^\/v1\//);
      }
    }
  });

  it('el contrato no expone secretos ni detalles internos', () => {
    const texto = JSON.stringify(documento);

    expect(texto).not.toMatch(/passwordHash|JWT_SECRET|DB_PASSWORD/);
  });
});
