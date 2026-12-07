import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, ValidateNested,
} from 'class-validator';

export class RespuestaDto {
  @IsString() @MaxLength(40) preguntaId: string;
  @IsInt() @Min(0) opcionId: number;
  @IsOptional() @IsInt() @Min(0) @Max(3_600_000) responseMs?: number;
}

export class EnviarIntentoDto {
  @IsUUID('4') id: string;
  @IsUUID() assignmentId: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => RespuestaDto)
  respuestas: RespuestaDto[];
}

export class DetalleDto {
  questionId: string;
  isCorrect: boolean;
}

export class ResultadoIntentoDto {
  score: number;
  total: number;
  late: boolean;
  detalle: DetalleDto[];
}
