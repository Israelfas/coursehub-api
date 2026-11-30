// Carga basica y controlada contra una instancia LOCAL o autorizada de la API.
// No es una prueba de capacidad: mide latencia y errores con una cantidad
// pequena de solicitudes, para observar el comportamiento, no para certificarlo.
//
//   node scripts/carga-basica.mjs [url] [segundos] [concurrencia]
//
// Por defecto: GET http://localhost:8080/v1/courses?limit=10, 10 s, 5 clientes.

const url = process.argv[2] ?? 'http://localhost:8080/v1/courses?limit=10';
const segundos = Number(process.argv[3] ?? 10);
const concurrencia = Number(process.argv[4] ?? 5);

// Limites de seguridad: este script no esta pensado para saturar nada.
const { hostname } = new URL(url);
if (!['localhost', '127.0.0.1', '[::1]'].includes(hostname)) {
  console.error(
    `Solo se permite carga contra localhost (recibido: ${hostname}).`,
  );
  process.exit(1);
}
if (segundos > 60 || concurrencia > 20) {
  console.error('Limite del script: 60 s y 20 clientes concurrentes.');
  process.exit(1);
}

const latencias = [];
const codigos = new Map();
let fallosDeRed = 0;
const fin = Date.now() + segundos * 1000;

async function cliente() {
  while (Date.now() < fin) {
    const inicio = performance.now();
    try {
      const respuesta = await fetch(url);
      await respuesta.arrayBuffer();
      latencias.push(performance.now() - inicio);
      codigos.set(respuesta.status, (codigos.get(respuesta.status) ?? 0) + 1);
    } catch {
      fallosDeRed++;
    }
  }
}

function percentil(ordenadas, p) {
  if (ordenadas.length === 0) return 0;
  const i = Math.min(
    ordenadas.length - 1,
    Math.ceil((p / 100) * ordenadas.length) - 1,
  );
  return ordenadas[i];
}

console.log(`Carga basica: GET ${url}`);
console.log(`Duracion ${segundos} s | ${concurrencia} clientes concurrentes\n`);

await Promise.all(Array.from({ length: concurrencia }, cliente));

const ordenadas = [...latencias].sort((a, b) => a - b);
const total = latencias.length;
const ms = (v) => `${v.toFixed(1)} ms`;

console.table({
  solicitudes: { valor: total },
  'por segundo': { valor: (total / segundos).toFixed(1) },
  'latencia p50': { valor: ms(percentil(ordenadas, 50)) },
  'latencia p95': { valor: ms(percentil(ordenadas, 95)) },
  'latencia p99': { valor: ms(percentil(ordenadas, 99)) },
  'latencia max': { valor: ms(ordenadas.at(-1) ?? 0) },
  'fallos de red': { valor: fallosDeRed },
});

console.log('Codigos de respuesta:');
for (const [codigo, cantidad] of [...codigos].sort((a, b) => a[0] - b[0])) {
  console.log(`  ${codigo}: ${cantidad}`);
}
