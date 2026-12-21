import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsDateString, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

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

export class BulkAssignmentItemDto {
  id: string;
  classroomId: string;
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
}
