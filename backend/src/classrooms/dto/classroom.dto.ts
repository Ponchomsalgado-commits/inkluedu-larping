import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateClassroomDto {
  @IsString() @MinLength(1) @MaxLength(120) name: string;
  @IsIn(['GRUPO', 'INDIVIDUAL']) type: 'GRUPO' | 'INDIVIDUAL';
}

export class JoinDto {
  @IsString() @MinLength(4) @MaxLength(8) @Matches(/^[A-Za-z0-9]+$/, { message: 'Código inválido' }) joinCode: string;
}

export class ClassroomCreatedDto {
  id: string;
  name: string;
  type: string;
  joinCode: string;
  active: boolean;
  createdAt: string;
}

export class ClassroomMineDto {
  id: string;
  name: string;
  type: string;
  /** Solo para el profesor dueño. */
  joinCode?: string;
  memberCount: number;
  createdAt: string;
}

export class UpdateMemberDto {
  @IsOptional() @Transform(trim) @IsString() @MinLength(1) @MaxLength(120) name?: string;
  @IsOptional() @Transform(trim) @IsString() @MinLength(1) @MaxLength(120) lastName?: string;
}

export class MemberDto {
  studentId: string;
  name: string;
  lastName: string | null;
  avatarId: string | null;
  joinedAt: string;
}

export class JoinResponseDto {
  id: string;
  name: string;
  type: string;
}

export class JoinCodeDto {
  joinCode: string;
}

export class ProgressAssignmentDto {
  id: string;
  title: string;
  dueDate: string | null;
}
export class ProgressStudentDto {
  studentId: string;
  name: string;
  lastName: string | null;
  avatarId: string | null;
}
export class ProgressCellDto {
  studentId: string;
  assignmentId: string;
  /** completado | atrasado | pendiente */
  estado: string;
  score: number | null;
  total: number | null;
  late: boolean | null;
  submittedAt: string | null;
}
export class ProgressDto {
  assignments: ProgressAssignmentDto[];
  students: ProgressStudentDto[];
  cells: ProgressCellDto[];
}

export class OverviewTeacherDto {
  name: string;
  lastName: string | null;
}
export class OverviewAssignmentDto {
  id: string;
  title: string;
  dueDate: string | null;
  /** pendiente | completada | atrasada */
  estado: string;
  hasMaterial: boolean;
  /** Última edición del profesor, o null. */
  editedAt: string | null;
}
export class OverviewBadgeDto {
  code: string;
  name: string;
}
export class OverviewClassmateDto {
  studentId: string;
  name: string;
  /** Inicial del primer apellido ("G.") o null. */
  lastInitial: string | null;
  avatarId: string | null;
  isMe: boolean;
  showcase: OverviewBadgeDto[];
}
export class OverviewDto {
  id: string;
  name: string;
  type: string;
  teacher: OverviewTeacherDto;
  assignments: OverviewAssignmentDto[];
  classmates: OverviewClassmateDto[];
}
