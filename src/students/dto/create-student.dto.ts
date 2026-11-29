import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateStudentDto {
  @ApiProperty({ example: 'Ana Pérez' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'ana.perez@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ minimum: 1, example: 20 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  age: number;

  @ApiProperty({ example: 'Ingeniería de Software' })
  @IsString()
  @IsNotEmpty()
  career: string;

  @ApiProperty({ minimum: 1, maximum: 10, example: 4 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  semester: number;

  @ApiProperty({ example: true })
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @IsBoolean()
  isActive: boolean;
}
