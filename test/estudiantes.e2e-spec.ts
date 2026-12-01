import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { UserRole } from '../src/users/entities/user-role.enum.js';
import {
  crearAppDePrueba,
  crearCuentaConToken,
  vaciarBase,
} from './support/e2e-app.js';

/**
 * Estudiantes y matriculas son datos personales. Hasta la revision final eran
 * publicos: cualquiera sin token podia listarlos, crearlos o borrarlos.
 */
describe('Estudiantes y matrículas protegidos (e2e)', () => {
  let app: INestApplication;
  let admin: { token: string };
  let docente: { token: string };
  let estudiante: { token: string };

  const nuevoEstudiante = {
    name: 'Ana Pérez',
    email: 'ana.perez@e2e.test',
    age: 20,
    career: 'Software',
    semester: 4,
    isActive: true,
  };

  beforeAll(async () => {
    app = await crearAppDePrueba();
    await vaciarBase(app);
    admin = await crearCuentaConToken(app, 'admin@e2e.test', UserRole.ADMIN);
    docente = await crearCuentaConToken(
      app,
      'docente.personal@e2e.test',
      UserRole.TEACHER,
    );
    estudiante = await crearCuentaConToken(
      app,
      'estudiante.personal@e2e.test',
      UserRole.STUDENT,
    );
  });

  afterAll(async () => {
    await vaciarBase(app);
    await app.close();
  });

  it('sin token no se listan ni se crean estudiantes: 401', async () => {
    const servidor = app.getHttpServer();

    await request(servidor).get('/v1/students').expect(401);
    await request(servidor)
      .post('/v1/students')
      .send(nuevoEstudiante)
      .expect(401);
  });

  it('una cuenta student no ve los datos de otros estudiantes: 403', async () => {
    const respuesta = await request(app.getHttpServer())
      .get('/v1/students')
      .set('Authorization', `Bearer ${estudiante.token}`)
      .expect(403);

    expect(respuesta.body.message).toBe(
      'Su cuenta no tiene permiso para esta acción',
    );
  });

  it('un docente registra un estudiante y lo matricula; solo admin lo elimina', async () => {
    const servidor = app.getHttpServer();
    const comoDocente = { Authorization: `Bearer ${docente.token}` };

    const creado = await request(servidor)
      .post('/v1/students')
      .set(comoDocente)
      .send(nuevoEstudiante)
      .expect(201);
    const curso = await request(servidor)
      .post('/v1/courses')
      .set(comoDocente)
      .send({ title: 'Seguridad', level: 'advanced' })
      .expect(201);

    // Sin token la matricula se rechaza; con el docente se crea.
    await request(servidor)
      .post('/v1/enrollments')
      .send({ studentId: creado.body.id, courseId: curso.body.id })
      .expect(401);
    const matricula = await request(servidor)
      .post('/v1/enrollments')
      .set(comoDocente)
      .send({ studentId: creado.body.id, courseId: curso.body.id })
      .expect(201);

    // Borrar un estudiante es solo de admin, igual que borrar un curso.
    await request(servidor)
      .delete(`/v1/students/${creado.body.id}`)
      .set(comoDocente)
      .expect(403);
    await request(servidor)
      .delete(`/v1/enrollments/${matricula.body.id}`)
      .set(comoDocente)
      .expect(200);
    await request(servidor)
      .delete(`/v1/students/${creado.body.id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);
  });
});
