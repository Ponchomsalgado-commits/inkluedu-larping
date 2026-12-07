// Genera los tokens de diseño para web (CSS) y móvil (Dart) desde design/tokens.json.
// Uso:  node design/generar-tokens.mjs         (escribe los dos archivos)
//       node design/generar-tokens.mjs --check (falla si están desactualizados; para CI)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = join(aqui, '..');
const t = JSON.parse(readFileSync(join(aqui, 'tokens.json'), 'utf8'));

const kebab = (s) => s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};
const dartColor = (hex) => `Color(0xFF${hex.slice(1).toUpperCase()})`;

// ---------- CSS ----------
const bloque = (c) => Object.entries(c).map(([k, v]) => `  --${kebab(k)}: ${v};`).join('\n');
const curva = `cubic-bezier(${t.movimiento.curva.join(', ')})`;
const sombra = (s) => `0 ${s.y}px ${s.desenfoque}px ${rgba('#1E2433', s.alfa)}`;
const css = `/* GENERADO por design/generar-tokens.mjs desde design/tokens.json. No editar a mano. */
:root {
  --fuente: '${t.tipografia.familia}', system-ui, sans-serif;
${bloque(t.colores.claro)}
${Object.entries(t.radios).map(([k, v]) => `  --radio-${k}: ${v}px;`).join('\n')}
${Object.entries(t.espacio).map(([k, v]) => `  --esp-${k}: ${v / 16}rem;`).join('\n')}
${Object.entries(t.tipografia.tamanos).map(([k, v]) => `  --tam-${k}: ${v / 16}rem;`).join('\n')}
  --tam-base: ${t.tipografia.base / 16}rem;
  --interlineado: ${t.tipografia.interlineado};
  --objetivo-tactil: ${t.objetivoTactil / 16}rem;
  --mov-rapido: ${t.movimiento.rapidoMs}ms;
  --mov-normal: ${t.movimiento.normalMs}ms;
  --curva: ${curva};
  --presion: ${t.movimiento.presion};
  --sombra-suave: ${sombra(t.sombra.suave)};
  --sombra-media: ${sombra(t.sombra.media)};
}
[data-contraste='alto'] {
${bloque(t.colores.alto)}
  --sombra-suave: none;
  --sombra-media: none;
}
`;

// ---------- Dart ----------
const campos = Object.keys(t.colores.claro);
const dartPaleta = (nombre, c) =>
  `  static const ${nombre} = Paleta(\n${campos.map((k) => `    ${k}: ${dartColor(c[k])},`).join('\n')}\n  );`;
const dart = `// GENERADO por design/generar-tokens.mjs desde design/tokens.json. No editar a mano.
import 'package:flutter/animation.dart';
import 'package:flutter/painting.dart';

class Paleta {
  const Paleta({
${campos.map((k) => `    required this.${k},`).join('\n')}
  });
${campos.map((k) => `  final Color ${k};`).join('\n')}

${dartPaleta('claro', t.colores.claro)}

${dartPaleta('alto', t.colores.alto)}
}

class Tokens {
${Object.entries(t.radios).map(([k, v]) => `  static const double radio${k[0].toUpperCase()}${k.slice(1)} = ${v}.0;`).join('\n')}
${Object.entries(t.espacio).map(([k, v]) => `  static const double esp${k[0].toUpperCase()}${k.slice(1)} = ${v}.0;`).join('\n')}
${Object.entries(t.tipografia.tamanos).map(([k, v]) => `  static const double tam${k[0].toUpperCase()}${k.slice(1)} = ${v}.0;`).join('\n')}
  static const String familia = '${t.tipografia.familia.replace(/ /g, '')}';
  static const double interlineado = ${t.tipografia.interlineado};
  static const double objetivoTactil = ${t.objetivoTactil}.0;
  static const Duration movRapido = Duration(milliseconds: ${t.movimiento.rapidoMs});
  static const Duration movNormal = Duration(milliseconds: ${t.movimiento.normalMs});
  static const Curve curva = Cubic(${t.movimiento.curva.join(', ')});
  static const double presion = ${t.movimiento.presion};
  static const List<BoxShadow> sombraSuave = [
    BoxShadow(color: Color(0x${Math.round(t.sombra.suave.alfa * 255).toString(16).padStart(2, '0')}1E2433), offset: Offset(0, ${t.sombra.suave.y}), blurRadius: ${t.sombra.suave.desenfoque}),
  ];
  static const List<BoxShadow> sombraMedia = [
    BoxShadow(color: Color(0x${Math.round(t.sombra.media.alfa * 255).toString(16).padStart(2, '0')}1E2433), offset: Offset(0, ${t.sombra.media.y}), blurRadius: ${t.sombra.media.desenfoque}),
  ];
}
`;

const salidas = [
  [join(raiz, 'web/src/styles/tokens.css'), css],
  [join(raiz, 'mobile/lib/theme/tokens.dart'), dart],
];
const comprobar = process.argv.includes('--check');
let desactualizado = false;
for (const [ruta, contenido] of salidas) {
  if (comprobar) {
    if (!existsSync(ruta) || readFileSync(ruta, 'utf8') !== contenido) {
      console.error(`Desactualizado: ${ruta}`);
      desactualizado = true;
    }
  } else {
    writeFileSync(ruta, contenido);
    console.log(`Escrito ${ruta}`);
  }
}
if (desactualizado) process.exit(1);
