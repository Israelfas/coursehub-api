// Cliente minimo de la extension WebSocket: se conecta con un JWT y muestra
// cada aviso course.created que emite la API.
//
//   COURSEHUB_TOKEN=<accessToken> node scripts/escuchar-cursos.mjs [url]
//
// El token se lee de una variable de entorno para que no quede en el
// historial de la consola ni en este archivo. La URL por defecto es la del
// entorno de docker compose.
import { io } from 'socket.io-client';

const base = process.argv[2] ?? 'http://localhost:8080';
const token = process.env.COURSEHUB_TOKEN;

const cliente = io(`${base}/v1/courses`, {
  auth: token ? { token } : {},
  transports: ['websocket'],
  reconnection: false,
});

cliente.on('connect', () => {
  console.log(`Conectado a ${base}/v1/courses. Esperando cursos nuevos...`);
});

cliente.on('course.created', (curso) => {
  const hora = new Date().toLocaleTimeString();
  console.log(`[${hora}] course.created ${JSON.stringify(curso)}`);
});

cliente.on('connect_error', (error) => {
  console.error(`Conexion rechazada: ${error.message}`);
  process.exit(1);
});
