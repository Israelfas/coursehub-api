# CourseHub API

API REST construida con NestJS para gestionar los cursos, estudiantes y
matrículas de una institución educativa. Tiene cuentas con roles, un contrato
OpenAPI versionado, pruebas automatizadas, una imagen Docker reproducible y
avisos en tiempo real cuando se crea un curso.

## Problema, alcance y actores

**Problema.** Una institución necesita publicar su oferta de cursos y llevar el
registro de estudiantes y matrículas, sin que cualquiera pueda modificar los
cursos ni leer datos personales.

| Actor | Qué hace en la API |
| ----- | ------------------ |
| `student` | Se registra, inicia sesión, consulta los cursos y su propia identidad, y recibe el aviso de cursos nuevos. |
| `teacher` | Crea cursos y edita solo los suyos; registra estudiantes y gestiona matrículas. |
| `admin` | Todo lo anterior, además de eliminar cursos y estudiantes y listar las cuentas. |
| Cliente externo | Consume la API a partir del contrato OpenAPI o de la colección de Postman. |

**Dentro del alcance:** cuentas con JWT y roles, cursos con dueño, estudiantes,
matrículas, contrato `/v1`, pruebas, integración continua, Docker y un aviso
WebSocket.

**Fuera del alcance:** interfaz web, calificaciones o pagos, varias instancias
de la API y migraciones de base de datos. Lo que falta está en
[Límites conocidos y mejora futura](#límites-conocidos-y-mejora-futura-priorizada).

## Guía rápida

| Quiero | Cómo | Detalle |
| ------ | ---- | ------- |
| Levantar la API sin instalar PostgreSQL | `cp .env.docker.example .env.docker` y `docker compose --env-file .env.docker up --build -d` | [Docker](#docker-imagen-y-entorno-reproducible) |
| Ejecutar en local | `npm ci`, `cp .env.example .env` y `npm run start:dev` | [Puesta en marcha](#puesta-en-marcha) |
| Ver el contrato | `/docs` y `/docs-json` con la API en marcha, fuera de producción | [Contrato OpenAPI](#contrato-openapi-y-versionado) |
| Probar el flujo con un cliente | Colección de Postman o `npx newman run ...` | [Colección de Postman](#colección-de-postman) |
| Correr las pruebas | `npm test` y `npm run test:e2e` | [Pruebas unitarias](#pruebas-unitarias), [Pruebas e2e](#pruebas-e2e) |
| Preparar la demostración | `DEMO_PASSWORD=<clave> node scripts/preparar-demo.mjs` con Docker en marcha | [Demostración](#demostración) |
| Verificar todo antes de subir | Lint, pruebas, auditoría y compilación | [Verificaciones locales](#verificaciones-locales-antes-de-subir-cambios) |

Ningún comando necesita una credencial real: cada plantilla `.example` trae
valores de práctica que la persona reemplaza por los suyos.

## Índice

- [Requisitos](#requisitos) y [variables de entorno](#variables-de-entorno)
- [Puesta en marcha](#puesta-en-marcha) y [desarrollo y producción](#desarrollo-y-producción)
- [Cuentas de usuario](#cuentas-de-usuario) y [autorización](#autorización-roles-y-propiedad)
- [Controles de consumo](#controles-de-consumo) y [componentes transversales](#componentes-transversales)
- [Capas del módulo de cursos](#capas-del-módulo-de-cursos) y [persistencia](#persistencia)
- [Códigos de respuesta](#códigos-de-respuesta) y endpoints de [cursos](#endpoints-de-cursos), [estudiantes](#endpoints-de-estudiantes) y [matrículas](#endpoints-de-matrículas)
- [Contrato OpenAPI y versionado](#contrato-openapi-y-versionado)
- [Docker](#docker-imagen-y-entorno-reproducible), [carga básica](#carga-básica) y [extensión WebSocket](#extensión-avisos-de-cursos-por-websocket)
- [Pruebas unitarias](#pruebas-unitarias), [pruebas e2e](#pruebas-e2e) y [verificaciones locales](#verificaciones-locales-antes-de-subir-cambios)
- [Demostración: preparación, guion y plan alterno](#demostración)
- [Decisiones técnicas y su evidencia](#decisiones-técnicas-y-su-evidencia)
- [Revisión final](#revisión-final)
- [Límites conocidos y mejora futura](#límites-conocidos-y-mejora-futura-priorizada)

## Requisitos

- Node.js 22 y npm 12, las versiones que usan GitHub Actions y la imagen Docker.
- PostgreSQL 14 o superior en ejecución local.
- Una base de datos vacía llamada `coursehub`:

```bash
createdb coursehub
```

## Variables de entorno

La configuración vive fuera del código. Copie `.env.example` como `.env` y
complete los valores de su instalación local:

```bash
cp .env.example .env
```

| Variable      | Descripción                   | Por defecto   | Obligatoria |
| ------------- | ----------------------------- | ------------- | ----------- |
| `NODE_ENV`    | `development`, `test` o `production` | `development` | No   |
| `PORT`        | Puerto donde escucha la API   | `3000`        | No          |
| `DB_HOST`     | Host de PostgreSQL            | -             | Sí          |
| `DB_PORT`     | Puerto de PostgreSQL          | `5432`        | No          |
| `DB_NAME`     | Nombre de la base de datos    | -             | Sí          |
| `DB_USER`     | Usuario de PostgreSQL         | -             | Sí          |
| `DB_PASSWORD` | Contraseña del usuario        | -             | Sí          |
| `JWT_SECRET` | Secreto para firmar y verificar JWT (mínimo 32 caracteres). | - | Sí |
| `JWT_EXPIRES_IN` | Duración del access token. | `15m` | No |
| `CORS_ORIGINS` | Orígenes web permitidos, separados por comas. También aplican al WebSocket. | `http://localhost:3000` | No |
| `DB_SYNCHRONIZE` | Fuerza `synchronize` de TypeORM. Sin valor, sigue a `NODE_ENV`. | según `NODE_ENV` | No |
| `THROTTLE_LIMIT` | Solicitudes permitidas por dirección en cada ventana. | `20` | No |
| `THROTTLE_TTL_MS` | Duración de la ventana del límite, en milisegundos. | `60000` | No |

`.env` está excluido del repositorio y nunca debe publicarse. `.env.example` sí
se comparte: lleva los nombres esperados con valores ficticios, para que otra
persona pueda reproducir la configuración sin recibir credenciales.

### La configuración se valida al arrancar

`ConfigModule` valida el entorno con un esquema de Joi **antes** de que la
aplicación intente conectarse a PostgreSQL. Una variable ausente o con un valor
imposible detiene el arranque y nombra la variable:

```
Error: Config validation error: DB_PORT: "DB_PORT" must be a number
Error: Config validation error: DB_NAME: "DB_NAME" is required
Error: Config validation error: NODE_ENV: "NODE_ENV" must be one of [development, test, production]
```

Fallar así, temprano y con el nombre de la variable, es preferible a arrancar con
una configuración incompleta y romperse después con un error de conexión que no
explica la causa real.

El puerto se cambia editando `PORT` en el `.env`, sin tocar TypeScript.

## Puesta en marcha

```bash
npm install
createdb coursehub          # o créela desde pgAdmin con ese nombre exacto
cp .env.example .env        # y complete DB_PASSWORD con su contraseña local
npm run start:dev
```

La API queda escuchando en el puerto indicado por `PORT`. Al arrancar imprime
una línea con el puerto, el ambiente y el estado de `synchronize`; nunca
imprime la contraseña ni el objeto de configuración completo.

```
[Bootstrap] CourseHub API escuchando en el puerto 3333 | NODE_ENV=development | synchronize=true
```

## Desarrollo y producción

`synchronize` se decide a partir de `NODE_ENV`, no de un comentario que alguien
deba acordarse de editar antes de publicar:

```ts
synchronize:
  config.get<boolean>('DB_SYNCHRONIZE') ?? entorno !== 'production',
```

`DB_SYNCHRONIZE` solo existe para una base desechable de práctica, como la del
entorno Docker de abajo, que nace vacía y necesita sus tablas. Una base con
datos reales nunca lo activa.

| Decisión           | `development`                | `production`                     |
| ------------------ | ---------------------------- | -------------------------------- |
| Fuente de valores  | `.env` local                 | Variables del entorno de despliegue |
| `synchronize`      | `true`                       | `false`                          |
| Cambios de esquema | Ajuste local desechable      | Migraciones revisadas            |

Con `synchronize: true`, TypeORM ajusta las tablas para que coincidan con las
entidades, y eso incluye **eliminar** columnas que ya no aparecen en ellas. En
una base con datos reales esa pérdida sería silenciosa e irreversible, así que
fuera de desarrollo el esquema se cambia únicamente con migraciones.

Esta configuración deja la aplicación en posición de adoptar migraciones, pero
todavía no las implementa.

## Cuentas de usuario

`User` representa una cuenta que puede autenticarse ante la API. **No se
relaciona con `Student`**: no todo estudiante tiene cuenta, ni toda cuenta
corresponde a un estudiante.

| Método | Endpoint         | Descripción                        |
| ------ | ---------------- | ---------------------------------- |
| POST   | `/v1/auth/register` | Registra una cuenta y devuelve sus datos públicos. |

```json
{
  "email": "ana@example.com",
  "password": "<su contraseña>"
}
```

```json
{
  "id": 1,
  "email": "ana@example.com",
  "createdAt": "2026-10-19T19:34:12.841Z"
}
```

| Método | Endpoint      | Descripción                                   |
| ------ | ------------- | --------------------------------------------- |
| POST   | `/v1/auth/login` | Comprueba las credenciales y devuelve un access token. |

```json
{
  "email": "ana@example.com",
  "password": "<su contraseña>"
}
```

Responde `200` y no `201` porque no se crea ningún recurso. Tras validar la
contraseña, devuelve `accessToken` y un usuario seguro. El token es una
credencial: no se publica ni se incluye como ejemplo real en este README.

### Rutas públicas y protegidas

| Ruta | Acceso | Comportamiento |
| --- | --- | --- |
| `POST /v1/auth/register` | Pública | Permite crear una cuenta. |
| `POST /v1/auth/login` | Pública | Emite el access token tras validar credenciales. |
| `GET /v1/auth/me` | Requiere JWT | Devuelve `{ id, email, role }` para un Bearer válido; sin token, alterado o expirado responde `401`. |
| `POST /v1/courses` | Requiere JWT | Conserva las validaciones del DTO: un JWT válido no convierte un body inválido en válido. |

Las rutas protegidas requieren el encabezado `Authorization: Bearer <accessToken>`.
Esta etapa solo autentica identidad; todavía no implementa roles ni permisos.

Los ejemplos de este README nunca llevan una contraseña escrita, ni siquiera de
prueba: un documento compartido no es sitio para un secreto, y la costumbre de
escribirlos ahí es la que termina filtrando uno real.

### El mismo error para dos fallos distintos

Un correo no registrado y una contraseña incorrecta devuelven **exactamente la
misma respuesta**:

```json
{ "message": "Credenciales inválidas", "error": "Unauthorized", "statusCode": 401 }
```

Si la API dijera "ese correo no existe", cualquiera podría probar una lista de
direcciones y descubrir cuáles son cuentas reales. En el registro sí se informa
que un correo está ocupado, porque ahí la amenaza es distinta y el usuario
necesita saber por qué no puede continuar.

Los errores de formato siguen siendo claros: un correo mal escrito o una
contraseña corta responden `400` con el detalle, porque ni siquiera llegan al
servicio y no revelan nada sobre las cuentas existentes.

### La contraseña nunca se guarda

```
cliente → DTO valida la forma → AuthService calcula el hash con bcrypt
       → PostgreSQL guarda solo passwordHash → la respuesta omite ambos
```

El texto original existe en un único punto: dentro de `AuthService.register`,
entre que llega el DTO y se calcula el hash. No se registra en consola, no entra
en un mensaje de error y no aparece en ninguna respuesta.

| Decisión | Regla |
| --- | --- |
| Correo | Se recorta y pasa a minúsculas antes de guardar y de buscar, así que `ANA@EXAMPLE.COM` y `ana@example.com` son la misma cuenta. |
| Contraseña | Entre 8 y 72 caracteres. **No** se recorta ni se pasa a minúsculas: eso cambiaría el secreto elegido. |
| Hash | bcrypt con 12 rondas, con sal incorporada. |
| Columna | Se llama `passwordHash` y lleva `select: false`, para que una consulta normal no la arrastre por accidente. |
| Correo repetido | `409`, tanto por la comprobación del servicio como por la restricción `UNIQUE` de la base. |

`UsersService.create` recibe un hash ya calculado, nunca la contraseña. Así no
existe un método `create(email, password)` que pudiera persistir el secreto por
descuido.

En el login, la contraseña **no se descifra**: un hash no es cifrado y no tiene
vuelta atrás. Tampoco se vuelve a hashear para comparar con `===`, porque bcrypt
incorpora una sal y dos hashes de la misma contraseña son distintos.
`bcrypt.compare` recibe el texto recibido y el hash guardado, y devuelve una
decisión booleana.

Como `passwordHash` es `select: false`, el hash no viaja en ninguna consulta
normal. Solo `UsersService.findByEmailWithPassword` lo carga, con `addSelect`, y
existe únicamente para el flujo de autenticación.

## Autorización: roles y propiedad

La autenticación responde *quién sos*; la autorización, *si podés hacer esta
acción*. Un JWT válido demuestra la identidad, no el permiso.

| Código | Significado |
| ------ | ----------- |
| `401`  | No hay identidad válida: falta el token, o su firma o vencimiento no verifican. |
| `403`  | La identidad existe pero no tiene permiso para esa acción. |

### Roles

| Rol       | Puede |
| --------- | ----- |
| `student` | Rol por defecto de toda cuenta nueva. Ve los cursos y su propia identidad; no administra cursos ni ve datos de otros estudiantes. |
| `teacher` | Crea cursos y modifica **solo los que creó**. Registra estudiantes y gestiona matrículas. |
| `admin`   | Administra cualquier curso, incluido eliminarlo, y es el único que elimina estudiantes. |

Una cuenta nueva nace siempre como `student`, el rol de menor privilegio. El rol
se cambia de forma explícita en la base; no hay ruta que permita a nadie
elevarse solo.

### Política por ruta

| Ruta                  | Política |
| --------------------- | -------- |
| `GET /v1/users`          | **Solo `admin`.** Ruta exclusiva de administración: lista las cuentas y sus roles. |
| `GET /v1/courses`        | Pública. |
| `POST /v1/courses`       | `admin` o `teacher`. El creador queda como dueño. |
| `PATCH /v1/courses/:id`  | `admin`, o el `teacher` que creó ese curso. |
| `DELETE /v1/courses/:id` | Solo `admin`. |
| `GET`, `POST` y `PATCH` en `/v1/students` | `admin` o `teacher`. Son datos personales: nombre, correo y edad. |
| `DELETE /v1/students/:id` | Solo `admin`. |
| Todas las rutas de matrículas | `admin` o `teacher`. |

Hasta la revisión final, estudiantes y matrículas eran públicos: cualquiera sin
token podía listar sus datos, crearlos o borrarlos. Ahora la política se
declara una sola vez en cada controlador, `@UseGuards(JwtAuthGuard, RolesGuard)`
con `@Roles(UserRole.ADMIN, UserRole.TEACHER)`, y la ruta `DELETE` de
estudiantes la sobrescribe con `@Roles(UserRole.ADMIN)`. Las pruebas de
`test/estudiantes.e2e-spec.ts` comprueban el 401, el 403 y los permisos.

El orden de los guards importa: `@UseGuards(JwtAuthGuard, RolesGuard)` comprueba
primero la identidad y después el permiso. `RolesGuard` lee `request.user.role`,
que solo existe si `JwtAuthGuard` ya verificó el token.

**La propiedad se comprueba en el caso de uso, no en el guard.** Un guard de
roles no sabe quién creó un curso sin consultarlo, y esa consulta pertenece a la
regla de negocio. Por eso `PATCH` deja pasar a cualquier `teacher` en el guard y
es `UpdateCourseUseCase` quien compara `createdByUserId` con el actor.

**El dueño sale de la identidad autenticada, nunca del cuerpo HTTP.** Si el
cliente pudiera enviar `createdByUserId`, cualquiera se declararía dueño de un
curso ajeno. El `ValidationPipe` además rechaza ese campo con `400` por no estar
en el DTO.

El rol viaja dentro del JWT para que el guard no consulte la base en cada
petición. A cambio, un cambio de rol surte efecto cuando vence el token actual.

## Controles de consumo

La seguridad es por capas: el JWT protege la identidad, los DTO protegen la
entrada, los roles protegen las acciones, y estos controles reducen el abuso.

### CORS

`CORS_ORIGINS` lista los orígenes web autorizados, separados por comas.

```
CORS_ORIGINS=http://localhost:3000
```

CORS decide qué páginas web pueden **leer** la respuesta desde un navegador.
**No es autorización**: Postman, un script o un servidor externo llaman a la API
igual, porque esa restricción la aplica el navegador, no el servidor. Por eso las
rutas protegidas siguen exigiendo JWT y rol aunque el origen esté permitido.

### Límite de solicitudes

| Ámbito           | Límite |
| ---------------- | ------ |
| Toda la API      | 20 solicitudes por minuto, ajustable con `THROTTLE_LIMIT` y `THROTTLE_TTL_MS`. |
| `POST /v1/auth/login` | 5 intentos por minuto, fijo en el código. |

El límite de login es más estricto porque esa ruta recibe credenciales y es el
blanco natural de una prueba masiva de contraseñas. Al superarlo responde `429`
con un mensaje genérico que **no** dice si el correo o la contraseña eran
correctos.

### HTTPS

En desarrollo local se usa `http://localhost`. **En producción la API requiere
HTTPS**: sin él, un Bearer token viaja legible y puede interceptarse en una red
no confiable, y la firma correcta del token no lo impide. La terminación TLS
suele resolverse en un proxy, un balanceador o la plataforma de despliegue.

## Componentes transversales

El recorrido de una solicitud es: **middleware → guard → pipe → controlador
→ interceptor → respuesta**. Si algo lanza una excepción, la traduce un filter.

| Componente | Responsabilidad | En CourseHub |
| ---------- | --------------- | ------------ |
| Middleware | Trabajo HTTP general | `RequestLoggerMiddleware` registra método, ruta, estado y duración. |
| Guard      | Decide si la solicitud continúa | `JwtAuthGuard` y `RolesGuard`. |
| Pipe       | Transforma o valida antes del método | `ValidationPipe` global y `ParseIntPipe` en los ids. |
| Interceptor| Actúa antes y después del método | `TimingInterceptor` mide la duración. |
| Filter     | Traduce excepciones a respuestas | `HttpErrorFilter` y `DatabaseConstraintFilter`. |

### Formato único de error

Todos los errores salen con la misma forma, para que un cliente no tenga que
distinguir dos formatos:

```json
{
  "statusCode": 404,
  "path": "/courses/999999",
  "timestamp": "2026-11-11T19:13:12.970Z",
  "message": "Curso con id 999999 no encontrado"
}
```

Un `500` **no** revela la causa: una traza, una consulta SQL o el nombre de una
variable de entorno le sirven a quien busca una vía de entrada. El detalle queda
en el registro interno; la respuesta solo dice `Error interno del servidor`.

### Qué no se registra

El middleware anota método, ruta, estado y duración, y **nada más**. No registra
la cabecera `Authorization`, ni el cuerpo, ni los parámetros: ahí viajan tokens y
contraseñas, y un archivo de registro se copia, se comparte y sobrevive mucho
más que una petición.

## Capas del módulo de cursos

Actualizar un curso está separado en capas para que su regla no dependa ni de
HTTP ni de TypeORM:

```
CoursesController  →  UpdateCourseUseCase  →  CourseRepository  →  TypeOrmCourseRepository  →  PostgreSQL
   (traduce HTTP)      (regla de negocio)        (puerto)              (adaptador)
```

| Pieza | Qué sabe |
| ----- | -------- |
| `CoursesController` | De HTTP: rutas, códigos, DTOs. Nada de reglas. |
| `UpdateCourseUseCase` | De la regla: quién puede editar un curso. No conoce Express ni PostgreSQL. |
| `CourseRepository` | Es un contrato de dos métodos: `findById` y `save`. Solo lo que ese caso de uso necesita. |
| `TypeOrmCourseRepository` | La única clase que sabe que detrás hay TypeORM. |

La pregunta que justifica la separación: **si se cambiara de ORM, se reescribe
`TypeOrmCourseRepository`; si cambiara la regla de propiedad, se edita
`UpdateCourseUseCase`.** Son dos clases distintas, y por eso la separación sirve
de algo.

El puerto tiene dos métodos a propósito. Una interfaz con todo el CRUD
obligaría a cualquier implementación a escribir métodos que este caso de uso no
usa.

Solo se refactorizó esta operación. El resto del módulo sigue en `CoursesService`,
porque la arquitectura no es la cantidad de carpetas.

### Avisos de cursos: segundo puerto

Crear un curso emite el aviso WebSocket de la semana 15. En la revisión final
se detectó que `CoursesService` dependía directamente de `CoursesGateway`, es
decir, de Socket.IO: la lógica de cursos conocía el transporte. Se corrigió con
el mismo patrón del caso de uso:

```
CoursesService  →  AvisosDeCursos  →  CoursesGateway  →  Socket.IO
                      (puerto)          (adaptador)
```

`CoursesModule` decide la implementación con
`{ provide: AVISOS_DE_CURSOS, useExisting: CoursesGateway }`. Cambiar el
WebSocket por una cola de mensajes, o apagar los avisos, no obliga a tocar
`CoursesService`.

`src/courses/courses.service.spec.ts` lo comprueba sin Socket.IO ni base de
datos: el aviso sale con el curso ya guardado y su id real, y si guardar
falla no se avisa de un curso que no existe.

## Persistencia

Los tres recursos se guardan en PostgreSQL mediante TypeORM.

| Tabla         | Entidad      | Restricciones                                        |
| ------------- | ------------ | ---------------------------------------------------- |
| `courses`     | `Course`     | Clave primaria autogenerada.                         |
| `students`    | `Student`    | `email` único.                                       |
| `enrollments` | `Enrollment` | Claves foráneas a `students` y `courses`; la pareja `studentId` + `courseId` es única. |

Las matrículas usan relaciones reales: `enrollments.studentId` y
`enrollments.courseId` son claves foráneas con `ON DELETE RESTRICT`. Esto
significa que **un curso o un estudiante con matrículas no se puede eliminar**:
la API responde `409` y pide cancelar primero las matrículas.

Se eligió `RESTRICT` y no `CASCADE` a propósito. Con `CASCADE`, borrar un curso
haría desaparecer en silencio el historial de quiénes estaban inscritos en él.
Perder datos debe ser una decisión explícita, no un efecto secundario.

## Códigos de respuesta

| Código | Cuándo se usa                                                              |
| ------ | --------------------------------------------------------------------------- |
| `400`  | Datos inválidos en el body o la ruta, y matricular a un estudiante inactivo. |
| `404`  | El curso, el estudiante o la matrícula no existen.                           |
| `409`  | Correo repetido, matrícula duplicada, o borrar un recurso con matrículas.      |

El estudiante inactivo responde `400` y no `409` porque el recurso no está en
conflicto: la petición es la que no es válida y el cliente debe corregirla.

### Dos defensas para las reglas de unicidad

El correo del estudiante y la pareja estudiante-curso se protegen en dos capas:

1. **El servicio** consulta antes de guardar y lanza un `409` con un mensaje
   comprensible. Es el camino habitual.
2. **PostgreSQL** tiene la restricción `UNIQUE`, que es la garantía definitiva.

La segunda capa no es redundante. Si dos solicitudes llegan casi a la vez, ambas
pueden ver el correo libre antes de que ninguna haya guardado, y la que pierde la
carrera choca contra la restricción de la base.

Ese choque no debe salir como un `500` sin contexto. El filtro global
[`DatabaseConstraintFilter`](src/common/filters/database-constraint.filter.ts) atrapa el
`QueryFailedError` con código `23505` de PostgreSQL y lo convierte en el mismo
`409` que habría devuelto el servicio. El filtro identifica la columna en
conflicto leyendo el campo `detail` del error, no el nombre de la restricción,
porque TypeORM genera esos nombres de forma automática.

El mismo filtro traduce los códigos `23001` y `23503`, que PostgreSQL usa cuando
una clave foránea impide una operación. Son dos códigos distintos: `23001` es el
de `ON DELETE RESTRICT` y `23503` el de una fila referenciada que no existe.

## Endpoints de cursos

El recurso `courses` se guarda en la tabla `courses` de PostgreSQL. Los ids los
genera la base de datos y no se reutilizan después de eliminar un registro.

| Método | Endpoint                  | Descripción                                                          |
| ------ | ------------------------- | -------------------------------------------------------------------- |
| GET    | `/v1/courses`                | Lista cursos paginados; admite `level`, `page`, `limit`, `sortBy` y `order`. |
| GET    | `/v1/courses?level=beginner` | Lista cursos filtrados por nivel.                                    |
| GET    | `/v1/courses/:id`            | Consulta un curso por id; responde 404 si no existe.                 |
| POST   | `/v1/courses`                | Crea un curso; requiere Bearer JWT válido.                          |
| PATCH  | `/v1/courses/:id`            | Actualiza parte de un curso; 400 por datos inválidos y 404 si falta. |
| DELETE | `/v1/courses/:id`            | Elimina un curso; responde 404 si no existe.                         |

### Listado paginado

`GET /v1/courses` devuelve una página de resultados, no la tabla completa.

| Parámetro | Valor por defecto | Reglas                                      |
| --------- | ----------------- | ------------------------------------------- |
| `level`   | sin filtro        | Opcional; igualdad exacta.                  |
| `page`    | `1`               | Entero ≥ 1.                                 |
| `limit`   | `10`              | Entero entre 1 y 50.                        |
| `sortBy`  | `id`              | Solo `id`, `title` o `level`.               |
| `order`   | `ASC`             | Solo `ASC` o `DESC`; no distingue mayúsculas. |

```
GET /v1/courses?level=beginner&page=1&limit=3&sortBy=title&order=ASC
```

```json
{
  "items": [
    { "id": 1, "title": "Algoritmos y estructuras", "level": "beginner" },
    { "id": 5, "title": "Expresiones regulares", "level": "beginner" },
    { "id": 6, "title": "Fundamentos de TypeScript", "level": "beginner" }
  ],
  "meta": { "total": 4, "page": 1, "limit": 3, "totalPages": 2 }
}
```

`meta.total` cuenta todos los cursos que cumplen el filtro, mientras que
`items.length` solo cuenta los de esta página. Por eso el cliente sabe que hay
una segunda página sin tener que pedir todos los datos.

El ordenamiento se aplica siempre, incluso sin `sortBy`. Sin un orden explícito
PostgreSQL puede devolver las filas en cualquier secuencia, y un mismo curso
podría aparecer en dos páginas distintas o no aparecer en ninguna.

`sortBy` se compara contra una lista cerrada y un valor fuera de ella responde
`400`. El nombre de una columna no puede pasarse como parámetro de la consulta
igual que se pasa un valor, así que aceptarlo tal cual abriría la puerta a
inyección SQL.

Ejemplo de body para `POST /v1/courses`:

```json
{
  "title": "Testing NestJS",
  "level": "intermediate"
}
```

`POST /v1/courses` responde `201 Created` con ese body válido. Responde `400 Bad
Request` si `title` está vacío, si `level` no es `beginner`, `intermediate` o
`advanced`, o si se envían campos adicionales.

En `PATCH /v1/courses/:id` se envían únicamente los campos que se desean cambiar:

```json
{
  "title": "Testing APIs with NestJS"
}
```

Las reglas de validación de creación se aplican también a los campos enviados en
PATCH. Por ejemplo, `level` debe ser `beginner`, `intermediate` o `advanced`.

## Endpoints de estudiantes

El recurso `students` se guarda en la tabla `students` de PostgreSQL. Todas sus
rutas exigen el JWT de una cuenta `admin` o `teacher`, y eliminar exige `admin`.

| Método | Endpoint               | Descripción                                                                     |
| ------ | ---------------------- | ------------------------------------------------------------------------------- |
| GET    | `/v1/students`            | Lista estudiantes; admite filtros combinados `career`, `semester` e `isActive`. |
| GET    | `/v1/students/:id`        | Consulta un estudiante por id.                                                  |
| POST   | `/v1/students`            | Registra un estudiante.                                                         |
| PATCH  | `/v1/students/:id`        | Actualiza parcialmente un estudiante.                                           |
| PATCH  | `/v1/students/:id/status` | Cambia únicamente el estado activo.                                             |
| DELETE | `/v1/students/:id`        | Elimina un estudiante activo.                                                   |

Ejemplo de body para `POST /v1/students`:

```json
{
  "name": "Ana Pérez",
  "email": "ana@example.com",
  "age": 20,
  "career": "Software Engineering",
  "semester": 4,
  "isActive": true
}
```

`semester` debe ser un entero entre 1 y 10. Los correos son únicos, los ids deben
ser enteros positivos y no se puede eliminar a un estudiante inactivo. Los datos
inválidos responden `400`, los estudiantes inexistentes `404` y los conflictos de
reglas de negocio `409`.

## Endpoints de matrículas

Las matrículas relacionan un estudiante activo con un curso existente mediante
claves foráneas. Todas sus rutas exigen el JWT de una cuenta `admin` o `teacher`. Las consultas devuelven también los datos públicos del estudiante
y del curso, sin exponer el correo.

| Método | Endpoint                           | Descripción                                                 |
| ------ | ---------------------------------- | ----------------------------------------------------------- |
| POST   | `/v1/enrollments`                     | Registra una matrícula.                                     |
| GET    | `/v1/enrollments`                     | Lista matrículas paginadas; admite `search`, `studentId`, `courseId`, `activeOnly`, `page` y `limit`. |
| GET    | `/v1/students/:studentId/enrollments` | Lista las matrículas de un estudiante existente.            |
| GET    | `/v1/courses/:courseId/enrollments`   | Lista las matrículas de un curso existente.                 |
| DELETE | `/v1/enrollments/:id`                 | Cancela una matrícula.                                      |

Ejemplo de request y respuesta exitosa para `POST /v1/enrollments`:

```json
{
  "studentId": 1,
  "courseId": 1
}
```

```json
{
  "id": 1,
  "studentId": 1,
  "courseId": 1,
  "student": {
    "id": 1,
    "name": "Ana Pérez",
    "career": "Software Engineering",
    "semester": 4,
    "isActive": true
  },
  "course": {
    "id": 1,
    "title": "NestJS con PostgreSQL",
    "level": "intermediate"
  }
}
```

### Búsqueda de matrículas

`GET /v1/enrollments` usa `QueryBuilder` porque la consulta atraviesa dos
relaciones y combina condiciones opcionales.

| Parámetro    | Efecto                                                               |
| ------------ | -------------------------------------------------------------------- |
| `search`     | Coincidencia parcial sin distinguir mayúsculas sobre el nombre del estudiante **o** el título del curso. |
| `studentId`  | Matrículas de ese estudiante.                                        |
| `courseId`   | Matrículas de ese curso.                                             |
| `activeOnly` | `true` deja solo las de estudiantes activos.                         |
| `page`       | Página a devolver; por defecto `1`.                                   |
| `limit`      | Tamaño de página entre 1 y 50; por defecto `10`.                      |

```
GET /v1/enrollments?search=nest&activeOnly=true&page=1&limit=5
```

Los filtros se acumulan con `andWhere` y se combinan sin sobrescribirse. Las dos
alternativas de `search` van entre paréntesis para que el `OR` no se mezcle con
los demás filtros.

El texto buscado viaja como parámetro `:search` y nunca se concatena dentro del
SQL. Una entrada como `' OR 1=1 --` se busca literalmente y devuelve cero
resultados, en lugar de convertirse en una condición siempre verdadera.

Una búsqueda sin coincidencias responde `200` con `items: []` y `total: 0`, no
`404`: la colección de matrículas existe aunque ninguna fila coincida.

`activeOnly` se recibe como texto y se compara con `'true'`. No se convierte con
`Boolean()`, porque `Boolean('false')` es `true` en JavaScript e invertiría el
significado del filtro.

El endpoint responde `409 Conflict` para una matrícula duplicada, `400 Bad Request`
para un estudiante inactivo o datos inválidos, y `404 Not Found` si el estudiante o
el curso no existen. Ejemplo de filtro: `GET /v1/enrollments?studentId=1&courseId=1`.

## Contrato OpenAPI y versionado

### Versión explícita en la URI

Todas las rutas de recursos llevan la versión en la URI: `/v1/courses`,
`/v1/auth/login`, `/v1/students`. La única excepción es `GET /`, la
comprobación de salud, que es neutral a la versión para que un monitor no
cambie de URL. La ruta sin versión, por ejemplo `/courses`, responde `404`.

Política de versionado:

- Un cambio compatible, como agregar un campo opcional o una ruta nueva, se
  publica dentro de `v1`.
- Un cambio incompatible, como quitar o renombrar un campo, cambiar un tipo o
  endurecer una validación, se publica como `v2`. `v1` sigue disponible hasta
  que se anuncie su retiro; no se retira en el mismo cambio.
- El versionado se activa en `src/app.setup.ts` antes de generar el documento
  OpenAPI, así la documentación muestra las rutas reales.

### Swagger

Con la API en marcha y fuera de producción:

| Recurso | URL |
| ------- | --- |
| Interfaz Swagger | `http://localhost:3333/docs` |
| Documento OpenAPI en JSON | `http://localhost:3333/docs-json` |

El contrato describe cada recurso, sus DTO de entrada, sus respuestas y los
errores `400`, `401`, `403`, `404`, `409` y `429` con la forma común
`ErrorResponseSchema`. Cada error trae un ejemplo con el mensaje real que
devuelve esa ruta. Las rutas protegidas aparecen con candado y declaran el
esquema `bearer` (JWT). Para probarlas desde Swagger: iniciar sesión en
`POST /v1/auth/login`, copiar `accessToken` y pegarlo en **Authorize**.

En producción la interfaz no se publica.

`test/contrato.e2e-spec.ts` comprueba que el contrato y la API coinciden.

### Colección de Postman

`postman/CourseHub-API-v1.postman_collection.json` recorre el flujo principal:
salud, registro, inicio de sesión, lectura de cursos, operación protegida,
rechazos `401` y `403`, y creación y edición de un curso como docente. Cada
solicitud tiene pruebas que comparan la respuesta con el contrato.

La colección no guarda credenciales:

- La cuenta de estudiante se crea en cada ejecución con correo y contraseña
  generados.
- Los tokens se guardan en variables de la colección mientras corre.
- La cuenta de docente se lee del entorno. Copiar
  `postman/CourseHub-local.postman_environment.example.json` como
  `postman/CourseHub-local.postman_environment.json`, que está en
  `.gitignore`, y completar `teacherEmail` y `teacherPassword` con una cuenta
  de práctica que tenga rol `teacher`.

Para ejecutarla, con la API en marcha, importar la colección y el entorno en
Postman y usar **Run collection**, o correrla desde la consola:

```bash
npx newman run postman/CourseHub-API-v1.postman_collection.json \
  -e postman/CourseHub-local.postman_environment.json
```

Las 10 solicitudes deben pasar sin fallos. El inicio de sesión admite 5
intentos por minuto, así que dos ejecuciones seguidas pueden recibir `429`.

## Docker: imagen y entorno reproducible

### Imagen multietapa

`Dockerfile` separa la compilación de la ejecución:

| Etapa | Qué hace | ¿Llega a la imagen final? |
| ----- | -------- | ------------------------- |
| `base` | Node 22 slim con npm 12, la versión que escribió `package-lock.json`. | No |
| `build` | `npm ci` completo y `npm run build`. | Solo `dist/` |
| `deps` | `npm ci --omit=dev`: dependencias de producción. | Solo `node_modules/` |
| `runtime` | Node 22 slim, `NODE_ENV=production`, usuario `node` sin privilegios. | Sí |

La imagen final no contiene código TypeScript, pruebas, herramientas de
desarrollo ni archivos `.env`. `.dockerignore` deja fuera del contexto de
construcción `node_modules`, `dist`, los `.env`, `.git`, las pruebas y la
documentación. Tiene un `HEALTHCHECK` que consulta `GET /`.

`typescript` sí aparece dentro de la imagen, pero no por un error de la
construcción: `@nestjs/swagger` 12 lo declara como dependencia de producción.

### Configuración externa

La imagen recibe nombres de variables, nunca valores. `docker-compose.yml` los
lee de `.env.docker`, que está en `.gitignore`; `.env.docker.example` documenta
cada uno con valores de práctica que hay que reemplazar:

| Variable en `.env.docker` | Llega a la API como | Uso |
| ------------------------- | ------------------- | --- |
| `API_PORT` | - | Puerto del equipo donde se publica la API. Por defecto `8080`. |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Crean la base del contenedor `db` y conectan la API a ella. |
| `API_JWT_SECRET` | `JWT_SECRET` | Secreto de firma de los JWT, mínimo 32 caracteres, propio de cada entorno. |
| `API_JWT_EXPIRES_IN` | `JWT_EXPIRES_IN` | Duración del access token. |
| `API_CORS_ORIGINS` | `CORS_ORIGINS` | Orígenes web permitidos para HTTP y WebSocket. |
| `API_DB_SYNCHRONIZE` | `DB_SYNCHRONIZE` | `true` solo porque esta base es desechable y nace vacía. |
| `API_THROTTLE_LIMIT`, `API_THROTTLE_TTL_MS` | `THROTTLE_LIMIT`, `THROTTLE_TTL_MS` | Límite general de solicitudes. |

Los nombres son distintos a los del `.env` de desarrollo a propósito. Compose
lee por su cuenta el `.env` de la carpeta del proyecto; si los nombres
coincidieran, la contraseña y el secreto JWT locales terminarían en el
contenedor sin que nadie lo note. Si falta una variable obligatoria,
`docker compose` se detiene y la nombra en lugar de arrancar con un valor por
defecto inseguro:

```
required variable POSTGRES_DB is missing a value: falta POSTGRES_DB en .env.docker
``` La base no publica su
puerto: solo la API la alcanza, por la red interna de Docker.

### Guía de ejecución

Requisito: Docker Desktop o Docker Engine con Compose.

```bash
cp .env.docker.example .env.docker     # y reemplazar las claves de práctica
docker compose --env-file .env.docker up --build -d
docker compose --env-file .env.docker ps   # api y db deben estar "healthy"
curl http://localhost:8080/                 # CourseHub API esta en linea!
```

La API corre con `NODE_ENV=production`, así que `/docs` no se publica. El flujo
principal se recorre igual que en local, cambiando la URL base a
`http://localhost:8080`: registro, inicio de sesión, `GET /v1/courses` y
`GET /v1/auth/me`. Para crear cursos hace falta una cuenta `teacher`; en este
entorno el rol se asigna dentro del contenedor de la base:

```bash
docker compose --env-file .env.docker exec db \
  psql -U coursehub -d coursehub \
  -c "UPDATE users SET role = 'teacher' WHERE email = 'correo@ejemplo.test';"
```

Para detener el entorno: `docker compose --env-file .env.docker down`. Con
`down -v` también se borra el volumen de la base.

## Carga básica

`scripts/carga-basica.mjs` envía solicitudes repetidas a una ruta y mide
latencia y códigos de respuesta. Es una observación, no una certificación de
capacidad. Solo acepta `localhost`, como máximo 60 segundos y 20 clientes, para
que no pueda usarse contra un servicio ajeno.

```bash
node scripts/carga-basica.mjs [url] [segundos] [concurrencia]
node scripts/carga-basica.mjs http://localhost:8080/v1/courses?limit=10 10 5
```

Para medir la ruta sin el límite general, solo en el entorno de práctica, se
reinicia la API con otro valor y después se vuelve al normal:

```bash
API_THROTTLE_LIMIT=100000 docker compose --env-file .env.docker up -d api
node scripts/carga-basica.mjs
docker compose --env-file .env.docker up -d api   # límite de .env.docker
```

**Hipótesis.** Con 5 clientes durante 10 segundos contra el entorno Docker,
`GET /v1/courses?limit=10` responde sin errores 5xx y con p95 menor a 50 ms. El
límite general de 20 solicitudes por minuto debería cortar casi todo con `429`.

**Resultado observado** en un equipo de desarrollo con Docker Desktop y 9
cursos en la base:

| Configuración | Solicitudes | 200 | 429 | p50 | p95 | p99 |
| ------------- | ----------- | --- | --- | --- | --- | --- |
| Límite por defecto, 20 por minuto | 19 370 | 20 | 19 350 | 2.1 ms | 5.4 ms | 8.2 ms |
| `API_THROTTLE_LIMIT=100000`, solo para medir | 8 657 | 8 657 | 0 | 4.7 ms | 12.6 ms | 16.7 ms |

**Observaciones.**

- Con el límite real, solo 20 solicitudes llegan a la base. El resto se
  rechaza antes de llegar al controlador, por eso el `429` es más rápido que
  una respuesta normal.
- Para medir la ruta en sí hubo que subir el límite, solo en el entorno de
  práctica. Con eso no hubo errores ni fallos de red y el p95 quedó en unos
  13 ms, dentro de la hipótesis.
- El resultado depende del equipo, de que la base esté en la misma máquina y
  de que la tabla sea pequeña. No dice cuántos usuarios soporta un servidor
  real.

## Extensión: avisos de cursos por WebSocket

De las tres extensiones posibles se eligió **WebSocket**, porque resuelve un
caso visible del dominio sin cambiar la API REST. Una pantalla que lista cursos
se entera de un curso nuevo sin volver a consultar `GET /v1/courses`.

**Alcance, deliberadamente pequeño:** un único evento del servidor al cliente.

| Elemento | Valor |
| -------- | ----- |
| Espacio de nombres | `/v1/courses`, versionado igual que las rutas REST |
| Evento | `course.created` con `{ id, title, level }` |
| Cuándo se emite | Después de guardar un curso creado con `POST /v1/courses` |
| Autenticación | JWT de la API en el handshake: `{ auth: { token } }` |

El aviso solo lleva los campos públicos del curso, no `createdByUserId`. Una
conexión sin token o con un token inválido o vencido recibe `connect_error`
con `Unauthorized` y nunca queda suscrita. Los orígenes web permitidos son los
de `CORS_ORIGINS`.

Fuera del alcance: mensajes del cliente al servidor, salas por curso, avisos de
edición o borrado y escalar los sockets a varias instancias. Crear, editar y
borrar siguen pasando por HTTP, con sus guards, DTO y pruebas.

**Cómo comprobarla.** Con la API en marcha, por ejemplo con Docker, y un
`accessToken` obtenido en `POST /v1/auth/login`:

```bash
COURSEHUB_TOKEN=<accessToken> node scripts/escuchar-cursos.mjs http://localhost:8080
```

El script queda esperando. Al crear un curso con una cuenta `teacher` o `admin`
imprime el aviso. Sin `COURSEHUB_TOKEN` muestra
`Conexion rechazada: Unauthorized` y termina.

`test/avisos.e2e-spec.ts` lo verifica con un cliente real de Socket.IO.

## Pruebas unitarias

Las pruebas unitarias usan Vitest y no necesitan PostgreSQL, red ni el archivo
`.env`: el repositorio y el caso de uso se reemplazan por dobles controlados.

```bash
# todas las pruebas unitarias
npm test

# solo las del caso de uso que actualiza cursos
npm test -- update-course

# solo las del controlador de cursos
npm test -- courses.controller

# cobertura
npm run test:cov
```

| Archivo | Qué protege |
| ------- | ----------- |
| `src/courses/application/update-course.use-case.spec.ts` | El docente dueño y el administrador pueden actualizar; un curso inexistente da `NotFoundException`; otro docente, o un curso sin dueño, da `ForbiddenException` y no se guarda nada. |
| `src/courses/courses.controller.spec.ts` | El controlador entrega al caso de uso el id, el DTO y la identidad autenticada, y propaga sus errores sin convertirlos en éxito. |

## Pruebas e2e

Levantan la API completa y le envían solicitudes HTTP reales con Supertest.
Usan una base de datos exclusiva de pruebas, nunca la de desarrollo.

1. Crear la base `coursehub_test` en el PostgreSQL local:

   ```bash
   createdb coursehub_test
   ```

2. Copiar la plantilla y completar la contraseña local y un secreto JWT de prueba:

   ```bash
   cp .env.test.example .env.test
   ```

3. Ejecutar:

   ```bash
   npm run test:e2e
   ```

`npm run test:e2e` activa `NODE_ENV=test`, así que la API lee `.env.test`.
En ese modo la base debe terminar en `_test`, de lo contrario la API no arranca:
al iniciar se borra y se recrea el esquema, y antes de cada caso se vacían las
tablas. Por eso el conjunto da el mismo resultado cada vez que se ejecuta.

| Archivo | Qué verifica |
| ------- | ------------ |
| `test/app.e2e-spec.ts` | Ruta pública `GET /`. |
| `test/contrato.e2e-spec.ts` | Que cada operación del contrato OpenAPI exista en la API, que las rutas protegidas declaren Bearer, 401 y 403, que cada error documentado traiga un ejemplo de su propio código y que el contrato no exponga secretos. |
| `test/avisos.e2e-spec.ts` | Extensión WebSocket: un cliente con JWT recibe `course.created` al crear un curso; sin token o con un token alterado la conexión se rechaza; un intento rechazado con 403 no genera aviso. |
| `test/estudiantes.e2e-spec.ts` | Estudiantes y matrículas: 401 sin token, 403 para `student`, un `teacher` registra y matricula, y solo `admin` elimina un estudiante. |
| `test/courses.e2e-spec.ts` | Ruta pública `GET /v1/courses`; ruta protegida `PATCH /v1/courses/:id` con el token del docente dueño; rechazos con 401 sin token, 403 con otro docente y 400 con un id inválido. |

## Verificaciones locales antes de subir cambios

Son las mismas que ejecuta GitHub Actions en `.github/workflows/quality.yml`
en cada push a `main` y en cada pull request:

```bash
npm ci              # instala exactamente lo que fija package-lock.json
npm audit --omit=dev --audit-level=high   # sin vulnerabilidades altas en producción
npm run lint        # análisis estático
npm test            # pruebas unitarias
npm run test:e2e    # pruebas e2e contra coursehub_test
npm run build       # compilación
```

`package-lock.json` se generó con npm 12 y el flujo usa esa misma versión. Con
el npm 10 que trae Node 22, `npm ci` lo rechaza como desincronizado.

En las pull requests también corre la revisión de dependencias de GitHub, que
avisa si un cambio agrega un paquete con vulnerabilidades conocidas.

`npm audit` no reporta vulnerabilidades. En la revisión final había seis en
dependencias de producción, una crítica y cuatro altas, entre ellas `multer`,
`proxy-addr` y `body-parser`, que llegaban a la imagen Docker. Se corrigieron
con `npm audit fix`, sin `--force`, para no cambiar versiones mayores sin
control. Los paquetes de Nest quedaron en la misma versión 12.6, y se quitó
`@nestjs/mau`, una herramienta de la plantilla que el proyecto no usaba y que
arrastraba vulnerabilidades altas.

Para que no vuelva a pasar en silencio, el flujo de GitHub Actions ejecuta
`npm audit --omit=dev --audit-level=high` después de `npm ci` y falla si
aparece una vulnerabilidad alta o crítica en lo que llega a producción:

```bash
npm audit --omit=dev --audit-level=high
```

## Demostración

### Preparación: cuentas y datos de práctica

La demostración no improvisa datos ni usa cuentas personales. Con el entorno
Docker en marcha:

```bash
cp .env.docker.example .env.docker          # y reemplazar las claves de práctica
docker compose --env-file .env.docker up --build -d
DEMO_PASSWORD=<clave de práctica> node scripts/preparar-demo.mjs
```

`scripts/preparar-demo.mjs` deja:

- Tres cuentas, una por rol: `demo.student@coursehub.test`,
  `demo.teacher@coursehub.test` y `demo.admin@coursehub.test`. Las tres usan la
  clave de `DEMO_PASSWORD`, que no queda escrita en ningún archivo. Los roles se
  asignan dentro del contenedor de la base, porque la API no tiene una ruta para
  elevar roles.
- Tres cursos, dos estudiantes y una matrícula.

Se puede ejecutar varias veces sin duplicar nada, y solo acepta `localhost`.
Para correr la colección de Postman contra este entorno, el entorno local de
Postman usa `baseUrl=http://localhost:8080` y la cuenta `demo.teacher`.

### Guion

| Parte | Qué se muestra | Cómo |
| ----- | -------------- | ---- |
| 1. Problema y alcance | Actores, qué hace la API y qué no | [Problema, alcance y actores](#problema-alcance-y-actores) |
| 2. Arquitectura | `PATCH /v1/courses/:id`: controlador, caso de uso, puerto y repositorio TypeORM | `CoursesController` → `UpdateCourseUseCase` → `CourseRepository` → `TypeOrmCourseRepository` |
| 3. Seguridad | 401 sin token, 403 con `student` y 200 con `teacher` en `GET /v1/students`; 403 al editar un curso ajeno | Postman con las cuentas de práctica |
| 4. Calidad | Una prueba unitaria, una e2e y la automatización | `npm test`, `npm run test:e2e` y la última ejecución de GitHub Actions |
| 5. Contrato y operación | OpenAPI, configuración externa y ejecución reproducible | `/docs` con `npm run start:dev`; `docker compose ps` y la colección con `npx newman run` contra `http://localhost:8080` |
| 6. Extensión, límite y mejora | Aviso `course.created` en vivo; límites conocidos | `node scripts/escuchar-cursos.mjs` y crear un curso como `demo.teacher`; [Límites](#límites-conocidos-y-mejora-futura-priorizada) |

Swagger no está en el entorno Docker porque corre en producción. Para la parte
del contrato se usa la API local en desarrollo.

### Plan alterno

Si Docker o la red fallan durante la presentación, la API se levanta en local
con `npm run start:dev` y el flujo se repite contra `http://localhost:3000`.
Las capturas de la entrega y la salida de `newman` explican cada paso como
contingencia, pero no reemplazan el sistema en funcionamiento.

## Decisiones técnicas y su evidencia

### Arquitectura: la regla no depende de HTTP, TypeORM ni Socket.IO

**Decisión.** La regla de editar un curso vive en `UpdateCourseUseCase` y habla
con dos puertos: `CourseRepository` para guardar y `AvisosDeCursos` para avisar.
El controlador solo traduce HTTP; TypeORM y Socket.IO quedan en adaptadores.

**Por qué.** Es la regla con más riesgo, porque decide quién puede tocar un
curso ajeno. Aislada, se prueba sin levantar la aplicación ni la base, y cambiar
de ORM o de transporte no obliga a tocarla.

**Evidencia.** `src/courses/application/update-course.use-case.spec.ts` y
`src/courses/courses.service.spec.ts` corren con dobles, sin PostgreSQL.

**Límite aceptado.** El resto del CRUD sigue en servicios con TypeORM directo.
Se separó solo donde había una regla que proteger.

### Seguridad: identidad, permiso y propiedad por separado

| Pregunta | Quién responde | Error |
| -------- | -------------- | ----- |
| ¿Quién eres? | `JwtAuthGuard` verifica firma y vencimiento del JWT | `401` |
| ¿Tu rol puede hacer esto? | `RolesGuard` con `@Roles(...)` | `403` |
| ¿Este curso es tuyo? | `UpdateCourseUseCase` compara `createdByUserId` | `403` |

Además, las contraseñas se guardan con bcrypt y ninguna respuesta incluye el
hash. El login admite 5 intentos por minuto. Los datos personales de estudiantes
solo los ve el personal. Swagger no se publica en producción, y los secretos
llegan solo por variables de entorno.

**Evidencia.** `test/courses.e2e-spec.ts` comprueba el 401 y el 403 sobre un
curso ajeno. `test/estudiantes.e2e-spec.ts` comprueba los permisos de datos
personales, y `test/contrato.e2e-spec.ts` que cada ruta protegida declare Bearer,
401 y 403.

### Calidad: qué prueba detecta qué regresión

| Si alguien... | Falla |
| ------------- | ----- |
| Quita la comprobación de dueño al editar un curso | `update-course.use-case.spec.ts` y el caso 403 de `courses.e2e-spec.ts` |
| Deja una ruta sin guard | `contrato.e2e-spec.ts` y, en estudiantes o matrículas, `estudiantes.e2e-spec.ts` |
| Documenta una ruta que no existe o un error con otro código | `contrato.e2e-spec.ts` |
| Hace que un curso no guardado genere aviso | `courses.service.spec.ts` |
| Agrega una dependencia de producción con una vulnerabilidad alta | El paso de auditoría de GitHub Actions |
| Rompe el Dockerfile | El trabajo de construcción de la imagen en GitHub Actions |

GitHub Actions ejecuta lint, auditoría, pruebas unitarias, e2e contra un
PostgreSQL desechable, compilación y la imagen Docker en cada push a `main` y en
cada pull request.

### Operación: otra persona la ejecuta sin recibir secretos

**Decisión.** Toda la configuración entra por variables de entorno validadas al
arrancar. El repositorio solo contiene plantillas `.example` con valores de
práctica. El entorno Docker usa nombres propios, `POSTGRES_*` y `API_*`, para
que nunca tome el `.env` de desarrollo.

**Cómo inicia otra persona.** Clona, copia `.env.docker.example` como
`.env.docker`, pone sus propias claves y ejecuta
`docker compose --env-file .env.docker up --build -d`. Si falta una variable,
Compose se detiene y la nombra; si un valor es inválido, la API no arranca y
nombra la variable.

**Evidencia.** La imagen se construye desde un clon limpio y en GitHub
Actions. La imagen final no contiene `.env`, código fuente ni dependencias de
desarrollo. Ver [Docker](#docker-imagen-y-entorno-reproducible).

### Extensión: un solo aviso por WebSocket

Se eligió un único evento, `course.created`, del servidor al cliente y con
JWT en el handshake. Resuelve un caso visible sin cambiar la API REST, y es lo
bastante pequeño para probarlo, documentarlo y defenderlo. Ver
[Extensión](#extensión-avisos-de-cursos-por-websocket).

## Revisión final

Se recorrió el proyecto con cinco preguntas verificables: arquitectura,
seguridad, calidad, contrato y operación. Se registraron estos riesgos:

| Riesgo | Impacto | Esfuerzo | Estado |
| ------ | ------- | -------- | ------ |
| Estudiantes y matrículas sin autenticación: cualquiera leía y borraba datos personales | Alto | Bajo | Corregido |
| Dependencias de producción con vulnerabilidades conocidas dentro de la imagen: una crítica y cuatro altas | Alto | Bajo | Corregido |
| `CoursesService` dependía de `CoursesGateway`: la lógica conocía Socket.IO | Medio | Bajo | Corregido |
| Sin migraciones: el esquema depende de `synchronize` | Alto | Medio-alto | Mejora futura 1 |
| El límite por dirección IP no distingue clientes detrás de un proxy | Medio | Medio | Mejora futura 2 |
| Una conexión WebSocket sigue abierta después de que vence su token | Bajo | Medio | Mejora futura 3 |

Cada corrección tiene su prueba y su documentación:

| Corrección | Cómo se comprobó |
| ---------- | ---------------- |
| Estudiantes y matrículas exigen JWT y rol `admin` o `teacher`; eliminar un estudiante, `admin` | `test/estudiantes.e2e-spec.ts` y la prueba de contrato |
| `npm audit fix` sin `--force`, paquetes de Nest alineados en 12.6, sin `@nestjs/mau` | `npm audit` en cero y un paso de auditoría en GitHub Actions |
| Puerto `AvisosDeCursos` entre el servicio y el gateway | `src/courses/courses.service.spec.ts` y `test/avisos.e2e-spec.ts` |

**Fuera de alcance de esta revisión:** no se reemplazó la arquitectura ni se
agregaron funcionalidades nuevas. Solo se hicieron cambios pequeños que
pudieran probarse antes del cierre.

## Límites conocidos y mejora futura priorizada

1. **Migraciones de base de datos. Prioridad alta.** Hoy las tablas se crean
   con `synchronize` en desarrollo, en pruebas y en la base desechable de
   Docker. Una base con datos reales necesita migraciones de TypeORM generadas y
   revisadas, ejecutadas antes de iniciar la API, con `DB_SYNCHRONIZE=false` en
   todo entorno que no sea de pruebas. Es lo primero porque, sin ellas, la API
   no puede desplegarse sobre una base que ya tiene datos.
2. **Límite de solicitudes detrás de un proxy.** El límite se aplica por
   dirección IP. Detrás de un proxy o balanceador, todos los clientes compartirían
   una sola dirección. Habría que confiar explícitamente en el proxy con
   `trust proxy` para usar la IP real del cliente.
3. **Vencimiento del token en WebSocket.** El JWT se verifica al conectar. Si
   vence después, la conexión sigue recibiendo avisos públicos. Se resolvería
   desconectando al cliente cuando llegue el vencimiento del token.
4. **Una sola instancia.** Los avisos WebSocket y el límite de solicitudes viven
   en la memoria de un proceso. Con varias instancias harían falta un adaptador
   compartido, por ejemplo Redis, para ambos.
5. **HTTPS.** El entorno Docker publica HTTP en el equipo local. En un despliegue
   real la terminación TLS va en un proxy o en la plataforma.

## Licencia

Proyecto académico sin licencia de distribución (`UNLICENSED` en
`package.json`).
