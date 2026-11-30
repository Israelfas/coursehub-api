import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { AppModule } from './app.module.js';
import { configurarAplicacion } from './app.setup.js';
import { IoAdapterConCors } from './common/adapters/io-cors.adapter.js';
import { crearDocumentoOpenApi } from './openapi/documento.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configurarAplicacion(app);

  const config = app.get(ConfigService);

  // CORS decide que webs pueden LEER la respuesta desde un navegador. No es
  // autorizacion: Postman o un script del servidor llaman igual a la API, asi
  // que las rutas siguen exigiendo JWT y rol.
  const origenes = config
    .getOrThrow<string>('CORS_ORIGINS')
    .split(',')
    .map((o) => o.trim());
  app.enableCors({
    origin: origenes,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  // Los avisos en tiempo real usan los mismos origenes que la API REST.
  app.useWebSocketAdapter(new IoAdapterConCors(app, origenes));

  const port = config.getOrThrow<number>('PORT');
  const entorno = config.getOrThrow<string>('NODE_ENV');

  // La interfaz Swagger solo se publica fuera de produccion. En produccion el
  // contrato se entrega como archivo, sin abrir una consola de pruebas publica.
  if (entorno !== 'production') {
    SwaggerModule.setup('docs', app, crearDocumentoOpenApi(app), {
      jsonDocumentUrl: 'docs-json',
    });
  }

  await app.listen(port);

  // Solo datos no sensibles: nunca el objeto de configuracion completo,
  // que contiene la contrasena de la base.
  new Logger('Bootstrap').log(
    `CourseHub API escuchando en el puerto ${port} | NODE_ENV=${entorno} | ` +
      `synchronize=${app.get(DataSource).options.synchronize}`,
  );
}
await bootstrap();
