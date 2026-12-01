import type { Repository } from 'typeorm';
import type { AuthenticatedUser } from '../auth/types/jwt-payload.type.js';
import { UserRole } from '../users/entities/user-role.enum.js';
import type { AvisosDeCursos } from './application/ports/avisos-de-cursos.port.js';
import { CoursesService } from './courses.service.js';
import { Course } from './entities/course.entity.js';

/**
 * CoursesService recibe los avisos por el puerto AvisosDeCursos. Estas pruebas
 * lo usan con un doble: no levantan Socket.IO, ni Nest, ni PostgreSQL.
 */
describe('CoursesService.create', () => {
  const docente: AuthenticatedUser = {
    id: 7,
    email: 'docente@example.test',
    role: UserRole.TEACHER,
  };

  function crearServicio(save: (curso: Course) => Promise<Course>) {
    const repositorio = {
      create: vi.fn((datos: Partial<Course>) => ({ ...datos }) as Course),
      save: vi.fn(save),
    };
    const avisos: AvisosDeCursos = { cursoCreado: vi.fn() };
    const servicio = new CoursesService(
      repositorio as unknown as Repository<Course>,
      avisos,
    );
    return { servicio, repositorio, avisos };
  }

  it('guarda el curso con el docente autenticado como dueño y avisa con el curso guardado', async () => {
    const { servicio, repositorio, avisos } = crearServicio(
      async (curso) => ({ ...curso, id: 12 }) as Course,
    );

    const creado = await servicio.create(
      { title: 'Arquitectura en capas', level: 'intermediate' },
      docente,
    );

    expect(repositorio.create).toHaveBeenCalledWith({
      title: 'Arquitectura en capas',
      level: 'intermediate',
      createdByUserId: 7,
    });
    expect(creado.id).toBe(12);
    // El aviso lleva el curso ya guardado, con su id real.
    expect(avisos.cursoCreado).toHaveBeenCalledExactlyOnceWith(creado);
  });

  it('si guardar falla, no avisa de un curso que no existe', async () => {
    const { servicio, avisos } = crearServicio(async () => {
      throw new Error('la base no respondió');
    });

    await expect(
      servicio.create({ title: 'Nunca guardado', level: 'beginner' }, docente),
    ).rejects.toThrow('la base no respondió');
    expect(avisos.cursoCreado).not.toHaveBeenCalled();
  });
});
