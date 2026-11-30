import { INestApplication } from '@nestjs/common';
import { io, Socket } from 'socket.io-client';
import request from 'supertest';
import {
  ESPACIO_CURSOS,
  EVENTO_CURSO_CREADO,
} from '../src/courses/courses.gateway.js';
import { UserRole } from '../src/users/entities/user-role.enum.js';
import {
  crearAppDePrueba,
  crearCuentaConToken,
  vaciarBase,
} from './support/e2e-app.js';

describe('Avisos de cursos por WebSocket (e2e)', () => {
  let app: INestApplication;
  let url: string;
  let docente: { id: number; token: string };
  let estudiante: { id: number; token: string };
  const clientes: Socket[] = [];

  /** Conecta un cliente real de Socket.IO al espacio de cursos. */
  function conectar(token?: string): Socket {
    const cliente = io(`${url}${ESPACIO_CURSOS}`, {
      auth: token ? { token } : {},
      transports: ['websocket'],
      reconnection: false,
    });
    clientes.push(cliente);
    return cliente;
  }

  /** Espera el primer evento con ese nombre, o falla al vencer el plazo. */
  function esperar<T>(cliente: Socket, evento: string): Promise<T> {
    return new Promise((resolve, reject) => {
      const plazo = setTimeout(
        () => reject(new Error(`No llegó "${evento}"`)),
        5_000,
      );
      cliente.once(evento, (dato: T) => {
        clearTimeout(plazo);
        resolve(dato);
      });
    });
  }

  beforeAll(async () => {
    app = await crearAppDePrueba();
    // El gateway necesita un puerto real: el 0 deja que el sistema elija uno libre.
    await app.listen(0);
    const { port } = app.getHttpServer().address() as { port: number };
    url = `http://127.0.0.1:${port}`;

    await vaciarBase(app);
    docente = await crearCuentaConToken(
      app,
      'docente.avisos@e2e.test',
      UserRole.TEACHER,
    );
    estudiante = await crearCuentaConToken(
      app,
      'estudiante.avisos@e2e.test',
      UserRole.STUDENT,
    );
  });

  afterEach(() => {
    clientes.splice(0).forEach((cliente) => cliente.disconnect());
  });

  afterAll(async () => {
    await vaciarBase(app);
    await app.close();
  });

  it('un cliente con JWT recibe el curso apenas se crea', async () => {
    const cliente = conectar(estudiante.token);
    await esperar(cliente, 'connect');
    const aviso = esperar<Record<string, unknown>>(
      cliente,
      EVENTO_CURSO_CREADO,
    );

    const creado = await request(app.getHttpServer())
      .post('/v1/courses')
      .set('Authorization', `Bearer ${docente.token}`)
      .send({ title: 'Avisos en tiempo real', level: 'beginner' })
      .expect(201);

    // Solo los campos publicos: el aviso no revela quien creo el curso.
    expect(await aviso).toEqual({
      id: creado.body.id,
      title: 'Avisos en tiempo real',
      level: 'beginner',
    });
  });

  it('sin token la conexión se rechaza y no llega ningún aviso', async () => {
    const cliente = conectar();

    const error = await esperar<Error>(cliente, 'connect_error');

    expect(error.message).toBe('Unauthorized');
    expect(cliente.connected).toBe(false);
  });

  it('con un token falso o alterado la conexión también se rechaza', async () => {
    const alterado = `${docente.token.slice(0, -4)}AAAA`;
    const cliente = conectar(alterado);

    const error = await esperar<Error>(cliente, 'connect_error');

    expect(error.message).toBe('Unauthorized');
  });

  it('un intento rechazado de crear curso no genera aviso', async () => {
    const cliente = conectar(estudiante.token);
    await esperar(cliente, 'connect');
    let avisos = 0;
    cliente.on(EVENTO_CURSO_CREADO, () => avisos++);

    // El estudiante no puede crear cursos: 403 y nada se guarda.
    await request(app.getHttpServer())
      .post('/v1/courses')
      .set('Authorization', `Bearer ${estudiante.token}`)
      .send({ title: 'No permitido', level: 'beginner' })
      .expect(403);
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(avisos).toBe(0);
  });
});
