import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import {
  Conflicto,
  ConToken,
  CUERPO_INVALIDO,
  DatosInvalidos,
  DemasiadosIntentos,
  NoAutenticado,
} from '../openapi/respuestas.js';
import {
  AuthenticatedUserSchema,
  LoginResponseSchema,
  PublicUserSchema,
} from '../openapi/schemas.js';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { AuthenticatedUser } from './types/jwt-payload.type.js';

type AuthenticatedRequest = Request & { user: AuthenticatedUser };

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Crea una cuenta con rol student' })
  @ApiCreatedResponse({
    description:
      'Cuenta creada. La respuesta nunca incluye la contraseña ni su hash.',
    type: PublicUserSchema,
  })
  @DatosInvalidos(CUERPO_INVALIDO, {
    path: '/v1/auth/register',
    message: ['password must be longer than or equal to 8 characters'],
  })
  @Conflicto('Ya existe una cuenta con ese correo.', {
    path: '/v1/auth/register',
    message: 'Ya existe una cuenta con este correo',
  })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  // 200 y no el 201 por defecto de POST: no se crea ningun recurso.
  // Limite mas estricto que el global porque esta ruta recibe credenciales:
  // 5 intentos por minuto frenan la prueba masiva de contrasenas.
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Inicia sesión y entrega un access token' })
  @ApiOkResponse({
    description: 'Credenciales correctas.',
    type: LoginResponseSchema,
  })
  @DatosInvalidos(CUERPO_INVALIDO, {
    path: '/v1/auth/login',
    message: ['email must be an email'],
  })
  @NoAutenticado(
    'Correo o contraseña incorrectos. El mensaje no dice cuál de los dos falló.',
    { path: '/v1/auth/login', message: 'Credenciales inválidas' },
  )
  @DemasiadosIntentos(
    'Más de 5 intentos por minuto desde la misma dirección.',
    '/v1/auth/login',
  )
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  /** Devuelve únicamente las claims verificadas del Bearer token. */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Identidad de quien envía el token' })
  @ConToken('/v1/auth/me')
  @ApiOkResponse({
    description: 'Claims verificadas del token.',
    type: AuthenticatedUserSchema,
  })
  me(@Req() request: AuthenticatedRequest) {
    return request.user;
  }
}
