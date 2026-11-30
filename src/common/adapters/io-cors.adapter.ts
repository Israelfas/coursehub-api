import { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { ServerOptions } from 'socket.io';

/**
 * Socket.IO con los mismos origenes web que la API REST. Sin esto, un gateway
 * sin opcion cors rechaza a cualquier navegador, y uno con cors: true acepta
 * a todos. Igual que en HTTP, CORS no autoriza: el gateway sigue pidiendo JWT.
 */
export class IoAdapterConCors extends IoAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly origenes: string[],
  ) {
    super(app);
  }

  override createIOServer(port: number, options?: ServerOptions) {
    // Nest pasa opciones parciales (namespace, path); solo se agrega cors.
    return super.createIOServer(port, {
      ...options,
      cors: { origin: this.origenes },
    } as ServerOptions);
  }
}
