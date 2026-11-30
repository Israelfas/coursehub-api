# syntax=docker/dockerfile:1

# Imagen multietapa de CourseHub API. Las dos primeras etapas preparan cosas y
# se descartan; la imagen final solo lleva dist/, las dependencias de
# produccion y package.json. No contiene codigo TypeScript, herramientas de
# desarrollo, pruebas ni ningun archivo .env: la configuracion llega como
# variables de entorno al ejecutar el contenedor.

ARG NODE_IMAGE=node:22-bookworm-slim

# --- base: misma version de npm que escribio package-lock.json --------------
# El npm 10 que trae Node 22 considera desincronizado un lockfile de npm 12.
FROM ${NODE_IMAGE} AS base
RUN npm install -g npm@12.0.2
WORKDIR /app

# --- build: dependencias completas y compilacion -----------------------------
FROM base AS build
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run build

# --- deps: solo dependencias de produccion -----------------------------------
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# --- runtime: lo minimo para iniciar la API ----------------------------------
FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./

# Usuario sin privilegios que ya trae la imagen oficial de Node.
USER node
EXPOSE 3000

# GET / es la ruta de salud: publica, sin version y sin tocar datos.
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]

CMD ["node", "dist/main.js"]
