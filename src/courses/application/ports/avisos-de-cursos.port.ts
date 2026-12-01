import { Course } from '../../entities/course.entity.js';

/** Token de inyeccion del puerto de avisos, igual que COURSE_REPOSITORY. */
export const AVISOS_DE_CURSOS = Symbol('AVISOS_DE_CURSOS');

/**
 * Puerto: lo unico que la logica de cursos necesita saber para avisar que
 * algo paso. No sabe si el aviso viaja por WebSocket, por una cola o si nadie
 * lo escucha; eso lo decide el modulo al elegir la implementacion.
 */
export interface AvisosDeCursos {
  cursoCreado(curso: Course): void;
}
