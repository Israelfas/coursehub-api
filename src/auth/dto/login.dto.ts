import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    example: 'ana@example.com',
    description: 'Se normaliza a minúsculas.',
  })
  @Transform(({ value }) => String(value).trim().toLowerCase())
  @IsEmail()
  email: string;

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
