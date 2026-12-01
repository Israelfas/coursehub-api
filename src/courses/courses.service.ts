import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsOrder, Repository } from 'typeorm';
import { CoursesQueryDto } from './dto/courses-query.dto.js';
import { CreateCourseDto } from './dto/create-course.dto.js';
import { AuthenticatedUser } from '../auth/types/jwt-payload.type.js';
import { AVISOS_DE_CURSOS } from './application/ports/avisos-de-cursos.port.js';
import type { AvisosDeCursos } from './application/ports/avisos-de-cursos.port.js';
import { Course } from './entities/course.entity.js';

type PaginatedCourses = {
  items: Course[];
  meta: { total: number; page: number; limit: number; totalPages: number };
};

@Injectable()
export class CoursesService {
  constructor(
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    // El servicio avisa a traves de un puerto: no depende de Socket.IO.
    @Inject(AVISOS_DE_CURSOS)
    private readonly avisos: AvisosDeCursos,
  ) {}

  async findAll(query: CoursesQueryDto): Promise<PaginatedCourses> {
    const { level, page, limit, sortBy, order } = query;

    const [items, total] = await this.courses.findAndCount({
      where: level ? { level } : {},
      order: { [sortBy]: order } as FindOptionsOrder<Course>,
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      items,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: number): Promise<Course> {
    const course = await this.courses.findOneBy({ id });

    if (!course) {
      throw new NotFoundException(`Curso con id ${id} no encontrado`);
    }

    return course;
  }

  async create(
    createCourseDto: CreateCourseDto,
    actor: AuthenticatedUser,
  ): Promise<Course> {
    // El dueno sale de la identidad autenticada, nunca del cuerpo HTTP: si el
    // cliente pudiera enviarlo, cualquiera se declararia dueno de un curso.
    const curso = await this.courses.save(
      this.courses.create({ ...createCourseDto, createdByUserId: actor.id }),
    );

    // Se avisa despues de guardar: un cliente nunca recibe un curso que luego
    // no exista. Si nadie esta conectado, el aviso simplemente no llega a nadie.
    this.avisos.cursoCreado(curso);
    return curso;
  }

  async remove(id: number): Promise<Course> {
    const course = await this.findOne(id);

    await this.courses.remove(course);
    return course;
  }
}
