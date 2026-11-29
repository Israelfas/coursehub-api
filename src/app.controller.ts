import { Controller, Get, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service.js';

/**
 * Comprobacion de que la API esta en linea. Es neutral a la version: un
 * balanceador o un monitor no deberia cambiar de URL cuando sale una v2.
 */
@ApiTags('salud')
@Controller({ version: VERSION_NEUTRAL })
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOkResponse({
    description: 'La API responde.',
    schema: { type: 'string', example: 'CourseHub API esta en linea!' },
  })
  getHello(): string {
    return this.appService.getHello();
  }
}
