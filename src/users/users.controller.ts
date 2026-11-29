import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { ConToken, Prohibido } from '../openapi/respuestas.js';
import { PublicUserSchema } from '../openapi/schemas.js';
import { UserRole } from './entities/user-role.enum.js';
import { UsersService } from './users.service.js';

/**
 * Ruta exclusiva de administracion: ver el listado de cuentas y sus roles.
 * Una identidad valida sin el rol admin recibe 403, no 401: el token es
 * correcto, lo que falta es el permiso.
 */
@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Lista las cuentas. Solo admin' })
  @ConToken('/v1/users')
  @Prohibido('El token es válido, pero la cuenta no es admin.', '/v1/users')
  @ApiOkResponse({
    description: 'Cuentas registradas, sin hash de contraseña.',
    type: [PublicUserSchema],
  })
  findAll() {
    return this.usersService.findAll();
  }
}
