import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({
    example: 'ana@example.com',
    description: 'Único. Se normaliza a minúsculas.',
  })
  @Transform(({ value }) => String(value).trim().toLowerCase())
  @IsEmail()
  email: string;

  /**
   * La contrasena no se recorta ni se pasa a minusculas: cambiarla en silencio
   * alteraria el secreto que la persona eligio. El tope de 72 responde a como
   * bcrypt procesa la entrada.
   */
  @ApiProperty({
    minLength: 8,
    maxLength: 72,
    format: 'password',
    example: 'una-clave-de-prueba',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;
}
