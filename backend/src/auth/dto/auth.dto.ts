import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'Amina El Mansouri' })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name!: string;

  @ApiProperty({ example: 'amina@ecoblueher.com' })
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiPropertyOptional({ example: '+212 661 00 00 00' })
  @IsString()
  @IsOptional()
  @MaxLength(40)
  phone?: string;

  @ApiProperty({ minLength: 6, example: 'Secret@2026' })
  @IsString()
  @MinLength(6)
  @MaxLength(128)
  password!: string;

  @ApiPropertyOptional({ example: 'ECO-ADMIN' })
  @IsString()
  @IsOptional()
  @MaxLength(40)
  referralCode?: string;
}

export class LoginDto {
  @ApiProperty({ example: 'webmaster@9-shen.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: '1234567890' })
  @IsString()
  @MinLength(1)
  password!: string;
}
