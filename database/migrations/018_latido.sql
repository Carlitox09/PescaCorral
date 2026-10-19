-- ============================================================================
--  PescaCorral · Migración 018: latido de la tarea diaria
--  Idempotente. Ejecutar en Supabase -> SQL Editor.
--
--  La tarea "Mantener activa la base de datos" (GitHub Actions) consultaba una
--  tabla sin sesión y la base respondía "permission denied". Esa consulta
--  rechazada no cuenta como actividad, y Supabase avisó que iba a pausar el
--  proyecto. Ahora la tarea llama a latido(): la única función que se puede
--  ejecutar sin sesión, sin parámetros, que sólo devuelve si hay algún
--  catamarán cargado (sin ningún dato).
--
--  Después de ejecutarla: pruebas_seguridad.sql (161 casos, 0 fallas) y
--  verificar_base.sql (OK).
-- ============================================================================

create or replace function public.latido()
returns boolean
language sql
stable
security definer
set search_path = public
as $$ select exists (select 1 from public.catamaran) $$;

revoke execute on function public.latido() from public, authenticated;
grant execute on function public.latido() to anon;

select 'Migración 018 aplicada' as resultado, public.latido() as latido;
