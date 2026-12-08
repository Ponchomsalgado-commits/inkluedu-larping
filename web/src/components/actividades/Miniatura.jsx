import { useState } from 'react';
import { temaSkin } from '../shared/temaSkin';
import { iconosSkin } from '../shared/iconosSkin';

/** Miniatura: imagen del material o, si no hay, fondo del tema de la plantilla con su icono. */
export default function Miniatura({ actividad }) {
  const [fallo, setFallo] = useState(false);
  const skin = actividad.template?.skin;
  if (actividad.thumbnailUrl && !fallo) {
    return <img className="ac-mini ac-mini-img" src={actividad.thumbnailUrl} alt="" loading="lazy" decoding="async" onError={() => setFallo(true)} />;
  }
  const hayPlantilla = Boolean(actividad.template);
  return (
    <div className="ac-mini ac-mini-vacia" style={hayPlantilla ? { background: temaSkin(skin).fondo } : undefined} aria-hidden="true">
      <span>{hayPlantilla ? iconosSkin(skin).objetivo : '📎'}</span>
    </div>
  );
}
