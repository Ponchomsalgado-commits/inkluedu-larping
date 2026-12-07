import { IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator';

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

export class MemberDto {
  studentId: string;
  name: string;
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
  dueDate: string;
}
export class ProgressStudentDto {
  studentId: string;
  name: string;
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
