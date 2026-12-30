/** Completa estos datos antes de distribuir la app. */
export const OWNER = '[Nombre del responsable]';
export const CONTACT = '[correo de contacto]';

/** Si cambias los términos, sube la versión para que se vuelvan a aceptar. */
export const TERMS_VERSION = '3';
export const TERMS_DATE = '29 de diciembre de 2026';
const KEY = 'plantilia.terms';

export function termsAccepted(): boolean {
  try {
    return localStorage.getItem(KEY)?.startsWith(TERMS_VERSION + '|') ?? false;
  } catch {
    return false;
  }
}

export function acceptTerms() {
  try {
    localStorage.setItem(KEY, `${TERMS_VERSION}|${new Date().toISOString()}`);
  } catch {
    /* sin almacenamiento del navegador */
  }
}

export const SECTIONS: { title: string; text?: string; items?: string[] }[] = [
  {
    title: '1. Para qué sirve Plantilia',
    text: 'Plantilia es un álbum personal para registrar plantas, flores y el lugar donde las viste. Cualquier otro uso queda fuera de su finalidad.',
  },
  {
    title: '2. Usos no permitidos',
    items: [
      'Fotografiar o registrar personas, en especial niñas, niños y adolescentes. Si alguien aparece por accidente, recorta la foto o repítela.',
      'Vigilar, seguir o acosar a alguien, o anotar sus rutinas, domicilio o lugar de trabajo.',
      'Registrar documentos, matrículas, tarjetas, pantallas u otros datos personales.',
      'Guardar contenido sexual, violento, discriminatorio o ilegal.',
      'Entrar sin permiso en propiedad privada, o dañar o extraer plantas, sobre todo especies protegidas.',
      'Compartir como ciertos datos o ubicaciones falsas para engañar a otras personas.',
    ],
  },
  {
    title: '3. Tu responsabilidad',
    text: 'Eres responsable de las fotos, notas y ubicaciones que guardas y compartes, y de cumplir las leyes del lugar donde estés. Quien incumpla estas condiciones debe dejar de usar la app.',
  },
  {
    title: '4. Identificación y consejos',
    text: 'No consumas ni uses como medicina una planta basándote en esta app o en Google Lens: algunas son tóxicas. Las recomendaciones lunares son saber popular, sin respaldo científico.',
  },
  {
    title: '5. Privacidad',
    items: [
      'Tus fichas y fotos se guardan en tu teléfono. Plantilia no tiene cuentas propias, ni publicidad o rastreadores.',
      'La cámara y la ubicación se usan para crear tus fichas y centrar el mapa. Puedes negar o retirar los permisos en los ajustes del teléfono.',
      'El fondo del mapa se descarga de OpenStreetMap, que recibe tu dirección IP y la zona que consultas.',
      'Si tocas "Sugerir con IA", la foto de la planta se envía a través de un servidor intermedio (Cloudflare) a Pl@ntNet. No se envía la ubicación.',
      'En Ciudad y Lugar, las coordenadas aproximadas (unos 100 m) se envían a través del servidor intermedio a OpenStreetMap para obtener el nombre de la zona. Al compartir se muestra ese nombre, no las coordenadas.',
      'Google Lens, las apps de nube y el menú Compartir reciben lo que tú decidas enviar y aplican sus propias políticas.',
      'Las copias de seguridad de tu sistema (Google o iCloud) pueden incluir datos de la app.',
      'Antes de guardar cada foto se buscan rostros dentro del teléfono; si hay uno, no se guarda. No se identifica a nadie ni se envía la imagen. El filtro puede fallar: las reglas de uso siguen aplicando.',
      'Los respaldos ZIP contienen las ubicaciones de tus fichas. Compártelos con cuidado.',
      'Puedes borrar cualquier ficha desde su pantalla de edición. Los respaldos y copias que hayas hecho se borran aparte.',
    ],
  },
  {
    title: '6. Sin garantías',
    text: 'La app se ofrece tal como está. Haz respaldos: no se garantiza que los datos no puedan perderse.',
  },
  {
    title: '7. Cambios y contacto',
    text: `Si estos términos cambian, se te pedirá aceptarlos de nuevo. Responsable: ${OWNER}. Contacto: ${CONTACT}.`,
  },
];
