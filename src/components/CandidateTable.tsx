import { JobProfileRow } from "../lib/supabase";
import { useCandidates } from "../hooks/useCandidates";
import { nivelPuntaje } from "../lib/scoring";
import { supabase } from "../lib/supabase";

interface Props {
  userId: string;
  refreshKey: number;
  vacante: JobProfileRow | null;
  soloSeleccionados: boolean;
  onDelete?: (id: string) => void;
}

export default function CandidateTable({
  userId,
  refreshKey,
  vacante,
  soloSeleccionados,
  onDelete,
}: Props) {
  const { cargando, candidatosOrdenados, scores, alternarSeleccion, eliminar } =
    useCandidates(userId, refreshKey, vacante, soloSeleccionados, onDelete);

  if (cargando) return <p className="estado-vacio">Cargando candidatos…</p>;
  if (candidatosOrdenados.length === 0) {
    return (
      <p className="estado-vacio">
        {soloSeleccionados
          ? "Aún no has preseleccionado a nadie."
          : "Aún no hay CVs cargados. Sube tu primer PDF."}
      </p>
    );
  }

  return (
    <div className="table-wrapper">
      <table className="candidatos-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Candidato</th>
            <th>Contacto</th>
            <th>Exp.</th>
            <th>Educación</th>
            <th>Habilidades</th>
            {vacante && <th>Puntaje</th>}
            <th>Estado</th>
            <th title="Preseleccionar">★</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {candidatosOrdenados.map((c, i) => {
            const score = vacante ? scores[c.id] : null;
            const habilidades = c.campos?.habilidades ?? [];

            return (
              <tr key={c.id} className={c.seleccionado ? "fila-sel" : ""}>
                <td className="col-num">{i + 1}</td>
                <td className="col-nombre">
                  <strong>{c.campos?.nombre || c.file_name}</strong>
                  {score?.status === "done" && score.justificacion && (
                    <p className="tabla-justificacion">{score.justificacion}</p>
                  )}
                </td>
                <td className="col-contacto">
                  {c.campos?.email && <div>{c.campos.email}</div>}
                  {c.campos?.telefono && (
                    <div className="text-muted">{c.campos.telefono}</div>
                  )}
                </td>
                <td className="col-exp">
                  {c.campos?.anios_experiencia != null
                    ? `${c.campos.anios_experiencia} a.`
                    : "—"}
                </td>
                <td className="col-edu">{c.campos?.nivel_educativo || "—"}</td>
                <td className="col-skills">
                  <div className="habilidades-tags">
                    {habilidades.slice(0, 3).map((h, idx) => (
                      <span key={`${h}-${idx}`} className="skill-tag">{h}</span>
                    ))}
                    {habilidades.length > 3 && (
                      <span className="skill-tag skill-tag--extra">
                        +{habilidades.length - 3}
                      </span>
                    )}
                  </div>
                </td>
                {vacante && (
                  <td className="col-puntaje">
                    {score?.status === "done" && score.puntaje !== null ? (
                      <span
                        className={`puntaje-badge puntaje--${nivelPuntaje(score.puntaje)}`}
                      >
                        {score.puntaje}
                      </span>
                    ) : score?.status === "processing" ? (
                      <span className="puntaje-badge puntaje--procesando">…</span>
                    ) : (
                      "—"
                    )}
                  </td>
                )}
                <td className="col-status">
                  <span
                    className={`status-dot status--${c.status}`}
                    title={c.status}
                  />
                </td>
                <td className="col-star">
                  <button
                    id={`star-table-${c.id}`}
                    className="estrella-btn"
                    onClick={() => alternarSeleccion(c)}
                    title={c.seleccionado ? "Quitar" : "Preseleccionar"}
                  >
                    {c.seleccionado ? "★" : "☆"}
                  </button>
                </td>
                <td className="col-actions">
                  <button
                    className="tabla-btn-ver"
                    onClick={async () => {
                      const { data } = await supabase.storage
                        .from("pdfs")
                        .createSignedUrl(c.storage_path, 60);
                      if (data?.signedUrl)
                        window.open(data.signedUrl, "_blank", "noopener,noreferrer");
                    }}
                    title="Ver CV"
                  >
                    Ver
                  </button>
                  <button
                    className="tabla-btn-del"
                    onClick={() => eliminar(c)}
                    title="Eliminar"
                  >
                    ✕
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
