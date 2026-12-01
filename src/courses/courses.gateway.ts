import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Namespace } from 'socket.io';
import type { JwtPayload } from '../auth/types/jwt-payload.type.js';
import type { AvisosDeCursos } from './application/ports/avisos-de-cursos.port.js';
import { Course } from './entities/course.entity.js';

/** Espacio de nombres versionado, igual que las rutas REST. */
export const ESPACIO_CURSOS = '/v1/courses';
export const EVENTO_CURSO_CREADO = 'course.created';

/** Lo que viaja en el aviso: los mismos campos publicos de GET /v1/courses/:id. */
export type CursoCreado = Pick<Course, 'id' | 'title' | 'level'>;

/**
 * Extension de la semana 15, deliberadamente pequena: un solo evento de
 * servidor a cliente cuando se crea un curso. No recibe mensajes ni reemplaza
 * ninguna ruta REST; crear, editar y borrar siguen pasando por HTTP con sus
 * guards, DTO y pruebas.
 *
 * Es la implementacion por WebSocket del puerto AvisosDeCursos: CoursesService
 * solo conoce el puerto, no esta clase.
 */
@WebSocketGateway({ namespace: ESPACIO_CURSOS })
export class CoursesGateway implements OnGatewayInit, AvisosDeCursos {
  private readonly logger = new Logger(CoursesGateway.name);

  @WebSocketServer()
  private readonly server?: Namespace;

  constructor(private readonly jwt: JwtService) {}

  /**
   * La conexion se autentica una vez, en el handshake, con el mismo JWT de
   * la API: { auth: { token } }. Sin token o con uno invalido o vencido, el
   * cliente recibe connect_error y nunca queda suscrito.
   */
  afterInit(server: Namespace): void {
    server.use((socket, next) => {
      const token: unknown = socket.handshake.auth?.token;

      if (typeof token !== 'string') {
        next(new Error('Unauthorized'));
        return;
      }

      this.jwt
        .verifyAsync<JwtPayload>(token)
        .then((payload) => {
          socket.data.usuario = { id: payload.sub, role: payload.role };
          next();
        })
        .catch(() => next(new Error('Unauthorized')));
    });
  }

  cursoCreado(curso: Course): void {
    const aviso: CursoCreado = {
      id: curso.id,
      title: curso.title,
      level: curso.level,
    };
    this.server?.emit(EVENTO_CURSO_CREADO, aviso);
    this.logger.log(`Aviso ${EVENTO_CURSO_CREADO} del curso ${curso.id}`);
  }
}
