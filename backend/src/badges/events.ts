/**
 * Evento genérico "revisa las insignias de este alumno". Lo emiten los servicios cuando cambia algo
 * que puede darle una (unirse a un salón, editar el perfil, cambiar la contraseña, abrir material,
 * guardar una práctica). Las reglas leen el historial completo, así que no importa qué lo disparó.
 */
export const BADGES_EVALUATE = 'badges.evaluate';
export interface BadgesEvaluateEvent {
  studentId: string;
}
