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
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { ConToken, DatosInvalidos } from '../openapi/respuestas.js';
import {
  AuthenticatedUserSchema,
  ErrorResponseSchema,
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
  @DatosInvalidos()
  @ApiConflictResponse({
    description: 'Ya existe una cuenta con ese correo.',
    type: ErrorResponseSchema,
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
  @DatosInvalidos()
  @ApiUnauthorizedResponse({
    description:
      'Correo o contraseña incorrectos. El mensaje no dice cuál de los dos falló.',
    type: ErrorResponseSchema,
  })
  @ApiTooManyRequestsResponse({
    description: 'Más de 5 intentos por minuto desde la misma dirección.',
    type: ErrorResponseSchema,
  })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  /** Devuelve únicamente las claims verificadas del Bearer token. */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Identidad de quien envía el token' })
  @ConToken()
  @ApiOkResponse({
    description: 'Claims verificadas del token.',
    type: AuthenticatedUserSchema,
  })
  me(@Req() request: AuthenticatedRequest) {
    return request.user;
  }
}
