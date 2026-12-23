import { Type } from 'class-transformer';
import { RespuestaDto } from '../../attempts/dto/attempt.dto';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsDateString, IsOptional, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';

export class CreateAssignmentDto {
  @IsUUID() activityId: string;
  @IsUUID() classroomId: string;
  /** Fecha límite ISO; `null` u omitida = sin fecha de entrega. */
  @IsOptional() @IsDateString() dueDate?: string | null;
  @IsOptional() @IsBoolean() allowLate?: boolean;
}

export class BulkAssignmentDto {
  @IsUUID() activityId: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(20) @IsUUID('all', { each: true }) classroomIds: string[];
  /** Fecha límite ISO; `null` u omitida = sin fecha de entrega. */
  @IsOptional() @IsDateString() dueDate?: string | null;
  @IsOptional() @IsBoolean() allowLate?: boolean;
}

/** Edición de una asignación ya publicada: solo cambia lo que se envía. */
export class UpdateAssignmentDto {
  /** ISO; `null` = sin fecha de entrega. */
  @IsOptional() @IsDateString() dueDate?: string | null;
  @IsOptional() @IsBoolean() allowLate?: boolean;
  @IsOptional() @IsArray() @ArrayMaxSize(50) @IsString({ each: true }) mediaKeys?: string[];
  @IsOptional() @IsString() @MaxLength(5000) instructions?: string | null;
}

export class BulkAssignmentItemDto {
  id: string;
  classroomId: string;
}

/** Respuestas de una práctica: el servidor las califica contra el snapshot (el móvil no conoce las correctas). */
export class PracticeDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => RespuestaDto)
  respuestas: RespuestaDto[];
}

export class MaterialViewedDto {
  @IsString() @MaxLength(200) key: string;
}

export class AssignmentCreatedDto {
  id: string;
  activityId: string;
  classroomId: string;
  title: string;
  templateType: string | null;
  templateSkin: string | null;
  dueDate: string | null;
  allowLate: boolean;
  createdAt: string;
}

export class AssignmentMeDto {
  id: string;
  title: string;
  /** Última edición del profesor, o null si nunca cambió. */
  editedAt: string | null;
  classroomId: string;
  classroomName: string;
  dueDate: string | null;
  /** pendiente | completada | atrasada */
  estado: string;
  templateType: string | null;
  templateSkin: string | null;
  hasMaterial: boolean;
}

export class PlayMediaDto {
  key: string;
  name: string;
  contentType: string;
  url: string;
}

export class PlayAttemptDto {
  score: number;
  total: number;
  late: boolean;
}

export class PlayDto {
  id: string;
  title: string;
  dueDate: string | null;
  editedAt: string | null;
  templateType: string | null;
  templateSkin: string | null;
  /** Snapshot SIN el campo `correcta`. */
  contentSnapshot: Record<string, any> | null;
  media: PlayMediaDto[];
  instructions: string | null;
  settings: Record<string, any>;
  attempt: PlayAttemptDto | null;
}

export class AssignmentTeacherDto {
  id: string;
  title: string;
  classroomId: string;
  classroomName: string;
  dueDate: string | null;
  allowLate: boolean;
  templateType: string | null;
  templateSkin: string | null;
  submittedCount: number;
  memberCount: number;
  editedAt: string | null;
}

/** Detalle de una asignación para que el profesor la edite. */
export class AssignmentDetailDto {
  id: string;
  title: string;
  classroomId: string;
  classroomName: string;
  /** Tipo de minijuego; `null` = actividad solo de material (no se entrega, no lleva fecha límite). */
  templateType: string | null;
  dueDate: string | null;
  allowLate: boolean;
  instructions: string | null;
  mediaKeys: string[];
  media: PlayMediaDto[];
  editedAt: string | null;
}
