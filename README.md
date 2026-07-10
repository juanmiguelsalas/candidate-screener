# Screener de candidatos (CVs) — React + Supabase + NVIDIA API

App multiusuario para reclutamiento: cada quien sube CVs en PDF, se
extraen datos del candidato (experiencia, habilidades, educación), se
definen vacantes con sus requisitos, y la app puntúa y rankea a los
candidatos para cada vacante usando la API de NVIDIA.

> ⚠️ **Uso responsable**: el puntaje automático solo considera experiencia,
> habilidades y formación — el prompt está instruido para ignorarlo todo lo
> demás. La app **no** puntúa ni filtra por edad, género o apariencia física;
> eso sería discriminación en la mayoría de las jurisdicciones (UE y buena
> parte de Latinoamérica incluidas). Lo que sí hace es mostrar una tarjeta
> con los datos extraídos y una vista previa del CV (que puede incluir una
> foto, si el candidato la puso) para que la selección final la haga una
> persona — el puntaje es una ayuda de orden, no un filtro automático.

## Arquitectura

```
React (Vite)  →  Supabase Storage (CVs privados por usuario)
     │
     ├──────→  Supabase Postgres: documents, job_profiles, candidate_scores (RLS)
     │
     ├──────→  Edge Function `classify-document`  (extrae datos del CV)
     │                  └──→ NVIDIA API
     │
     └──────→  Edge Function `score-candidate`    (puntúa candidato x vacante)
                        └──→ NVIDIA API
```

- El texto se extrae **en el cliente** con `pdfjs-dist` al subir el CV.
- `classify-document` extrae datos estructurados del candidato (nombre,
  contacto, experiencia, habilidades, educación) — no depende de ninguna
  vacante.
- Se crean **vacantes** (título + requisitos en texto libre) desde la app.
- `score-candidate` toma los datos ya extraídos de un candidato + los
  requisitos de una vacante y devuelve un puntaje 0-100 con justificación,
  fortalezas y alertas.
- RLS en Postgres y Storage garantiza que cada usuario solo ve sus propios
  candidatos, vacantes y puntajes.

## 1. Crear el proyecto en Supabase

1. Ve a https://supabase.com y crea un proyecto nuevo.
2. En el **SQL Editor**, pega y ejecuta el contenido de `supabase/schema.sql`.
   Esto crea la tabla `documents`, el bucket `pdfs` y todas las políticas RLS.
3. En **Authentication → Providers**, confirma que "Email" esté habilitado
   (viene por defecto). Si no quieres verificación por correo mientras
   pruebas, puedes desactivar "Confirm email" en Authentication → Settings.

## 2. Conseguir una API key de NVIDIA

1. Ve a https://build.nvidia.com y crea una cuenta (tiene tier gratuito).
2. Busca cualquier modelo de chat (ej. `meta/llama-3.1-70b-instruct` o algún
   Nemotron) y genera tu API key desde ahí — empieza con `nvapi-...`.

## 3. Desplegar la Edge Function

Necesitas el [Supabase CLI](https://supabase.com/docs/guides/cli) instalado.

```bash
supabase login
supabase link --project-ref TU_PROJECT_REF

# Required secrets for both Edge Functions:
supabase secrets set ALLOWED_ORIGIN=https://tu-app.vercel.app
supabase secrets set NVIDIA_API_KEY=nvapi-xxxxxxxx
supabase secrets set NVIDIA_MODEL=meta/llama-3.1-70b-instruct # opcional

supabase functions deploy classify-document
supabase functions deploy score-candidate
```

## 4. Configurar el frontend

```bash
cp .env.example .env
```

Rellena `.env` con la URL y anon key de tu proyecto (Project Settings → API
en el dashboard de Supabase).

```bash
npm install
npm run dev
```

Abre `http://localhost:5173`, regístrate con un correo, y ya puedes subir
CVs.

## Uso

1. Sube uno o varios CVs en PDF (se procesan solos: extracción + análisis).
   Se genera también una miniatura de la primera página para la tarjeta.
2. Por defecto ves la vista de **Tarjetas**: foto/vista previa del CV, datos
   extraídos, habilidades y un botón ☆ para preseleccionar candidatos.
   Cambia a **Tabla** si prefieres una vista más densa y comparativa.
3. Crea una vacante con su título y requisitos (experiencia, skills, etc.).
4. Selecciónala y calcula puntajes — aparecen sobre la foto en las tarjetas
   (o como columna en la tabla) y todo se reordena por puntaje.
5. Usa "Solo preseleccionados" para ver únicamente a quienes marcaste con ★
   — esa selección la haces tú, la app no descarta a nadie automáticamente.

## Personalización

- **Campos extraídos del CV**: edita el JSON de salida en
  `supabase/functions/classify-document/index.ts`.
- **Criterio de puntuación**: edita el prompt en
  `supabase/functions/score-candidate/index.ts`.
- **Modelo de NVIDIA**: cambia el secret `NVIDIA_MODEL` — cualquier modelo
  de chat disponible en https://build.nvidia.com sirve, siempre que soporte
  la API de chat completions estilo OpenAI.
- **Límite de páginas leídas por PDF**: en `src/lib/pdfText.ts`, la
  constante `maxPaginas` (por defecto 20).

- PDFs escaneados sin capa de texto no funcionarán tal cual — `pdfjs-dist`
  solo extrae texto seleccionable, no hace OCR.
- El bucket de Storage es privado; los links de descarga son URLs firmadas
  de 60 segundos.
- El puntaje es una ayuda de primer filtro, no un veredicto — revisa
  siempre los CVs de los candidatos mejor rankeados antes de decidir.
- Para producción: desplegar el frontend en Vercel/Netlify y activar
  confirmación de correo en Supabase Auth.

## GDPR — Data Retention Scheduling

The database includes a `purge_old_candidates()` function that deletes candidate data older than 6 months. This function must be **scheduled manually** via a cron job.

### Option A — Supabase pg_cron (recommended for paid plans)

Run this SQL in the Supabase SQL editor to schedule the purge at 02:00 UTC on the 1st of every month:

```sql
-- Requires pg_cron extension (enabled by default on Supabase Pro / Team plans)
SELECT cron.schedule(
  'gdpr-purge-old-candidates',
  '0 2 1 * *',
  $$SELECT public.purge_old_candidates();$$
);
```

To verify the job was created:
```sql
SELECT * FROM cron.job WHERE jobname = 'gdpr-purge-old-candidates';
```

To remove the job:
```sql
SELECT cron.unschedule('gdpr-purge-old-candidates');
```

### Option B — External scheduler

If pg_cron is not available (Supabase free plan), call `purge_old_candidates()` from an external scheduler (e.g., GitHub Actions, a cron endpoint, or a Supabase Edge Function invoked on a schedule):

```sql
-- Run this manually or via an external job
SELECT public.purge_old_candidates();
```

> **Note:** Without scheduling, candidate data is never automatically deleted, which may violate GDPR Article 5(1)(e) (storage limitation principle). Ensure this is set up before going to production.
