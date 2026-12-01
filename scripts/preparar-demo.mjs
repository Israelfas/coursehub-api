// Prepara el entorno Docker para la demostracion: cuentas de practica con su
// rol y datos minimos, sin improvisar nada frente al publico.
//
//   DEMO_PASSWORD=<clave de practica> node scripts/preparar-demo.mjs [url]
//
// La clave no se guarda en ningun archivo: se lee de la variable de entorno y
// sirve para las tres cuentas. Se puede ejecutar varias veces: lo que ya existe
// se reutiliza. Solo acepta localhost, para no tocar un entorno ajeno.
import { execFileSync } from 'node:child_process';

const base = process.argv[2] ?? 'http://localhost:8080';
const clave = process.env.DEMO_PASSWORD;

if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname)) {
  console.error('Solo se prepara un entorno local (localhost).');
  process.exit(1);
}
if (!clave || clave.length < 8) {
  console.error('Defina DEMO_PASSWORD con al menos 8 caracteres.');
  process.exit(1);
}

const CUENTAS = [
  { email: 'demo.student@coursehub.test', rol: 'student' },
  { email: 'demo.teacher@coursehub.test', rol: 'teacher' },
  { email: 'demo.admin@coursehub.test', rol: 'admin' },
];
const CURSOS = [
  { title: 'Arquitectura en capas', level: 'intermediate' },
  { title: 'Seguridad en APIs', level: 'advanced' },
  { title: 'Desarrollo con NestJS', level: 'beginner' },
];
const ESTUDIANTES = [
  {
    name: 'Ana Pérez',
    email: 'ana.perez@demo.test',
    age: 20,
    career: 'Software',
    semester: 4,
    isActive: true,
  },
  {
    name: 'Luis Mora',
    email: 'luis.mora@demo.test',
    age: 22,
    career: 'Software',
    semester: 6,
    isActive: true,
  },
];

async function api(metodo, ruta, { token, cuerpo } = {}) {
  const respuesta = await fetch(`${base}${ruta}`, {
    method: metodo,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}),
  });
  const datos = await respuesta.json().catch(() => null);
  return { estado: respuesta.status, datos };
}

function exigir(resultado, aceptados, accion) {
  if (!aceptados.includes(resultado.estado)) {
    console.error(`${accion}: respuesta ${resultado.estado}`, resultado.datos);
    process.exit(1);
  }
  return resultado;
}

// 1. Cuentas: el registro publico siempre crea student.
for (const { email } of CUENTAS) {
  const r = await api('POST', '/v1/auth/register', {
    cuerpo: { email, password: clave },
  });
  exigir(r, [201, 409], `Registrar ${email}`);
}

// 2. Roles: no existe una ruta para elevar un rol, a proposito. Se asigna en la
//    base del contenedor, igual que lo haria un administrador.
const sql = CUENTAS.filter((c) => c.rol !== 'student')
  .map((c) => `UPDATE users SET role = '${c.rol}' WHERE email = '${c.email}';`)
  .join(' ');
execFileSync(
  'docker',
  [
    'compose',
    '--env-file',
    '.env.docker',
    'exec',
    '-T',
    'db',
    'sh',
    '-c',
    `psql -q -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "${sql}"`,
  ],
  { stdio: ['ignore', 'ignore', 'inherit'] },
);

// 3. Datos minimos, creados como lo haria el docente.
const login = exigir(
  await api('POST', '/v1/auth/login', {
    cuerpo: { email: CUENTAS[1].email, password: clave },
  }),
  [200],
  'Iniciar sesion como docente',
);
const token = login.datos.accessToken;

const existentes = (await api('GET', '/v1/courses?limit=50')).datos.items;
const cursos = [];
for (const curso of CURSOS) {
  const hallado = existentes.find((c) => c.title === curso.title);
  cursos.push(
    hallado ??
      exigir(
        await api('POST', '/v1/courses', { token, cuerpo: curso }),
        [201],
        `Crear ${curso.title}`,
      ).datos,
  );
}

const registrados = exigir(
  await api('GET', '/v1/students', { token }),
  [200],
  'Listar estudiantes',
).datos;
const estudiantes = [];
for (const estudiante of ESTUDIANTES) {
  const hallado = registrados.find((e) => e.email === estudiante.email);
  estudiantes.push(
    hallado ??
      exigir(
        await api('POST', '/v1/students', { token, cuerpo: estudiante }),
        [201],
        `Registrar ${estudiante.name}`,
      ).datos,
  );
}

exigir(
  await api('POST', '/v1/enrollments', {
    token,
    cuerpo: { studentId: estudiantes[0].id, courseId: cursos[0].id },
  }),
  [201, 409],
  'Matricular',
);

console.log(`Entorno de demostracion listo en ${base}\n`);
console.table(CUENTAS.map((c) => ({ cuenta: c.email, rol: c.rol })));
console.table(
  cursos.map((c) => ({ curso: c.title, id: c.id, nivel: c.level })),
);
console.table(estudiantes.map((e) => ({ estudiante: e.name, id: e.id })));
console.log(
  'Matricula: estudiante',
  estudiantes[0].id,
  'en el curso',
  cursos[0].id,
);
console.log(
  'Las tres cuentas usan la clave de DEMO_PASSWORD; no queda escrita en ningun archivo.',
);
