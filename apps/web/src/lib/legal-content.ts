/**
 * Textos legales de BitHauss. Se publican como páginas propias (/terminos,
 * /seguridad, /privacidad) para que tengan una dirección fija: el registro
 * pide aceptarlos y el aviso de privacidad remite a www.bithauss.com/privacidad.
 *
 * El contenido es responsabilidad del área legal: cualquier cambio de texto
 * aquí debe venir revisado por el abogado. Deben describir lo que la
 * plataforma hace de verdad (p. ej. el Certificado BRC NO usa blockchain).
 *
 * Los datos de la persona moral viven en LEGAL_ENTITY; una prueba impide
 * publicar mientras alguno siga como «PENDIENTE».
 */

export type LegalDoc = 'terminos' | 'politica' | 'privacidad'

export const LEGAL_ENTITY = {
  /** Razón social completa, tal como aparece en el acta constitutiva. */
  razonSocial: 'PROTOCOLO DIGITAL REAL ESTATE, S.A. DE C.V.',
  /** Domicilio completo: calle, número, colonia, alcaldía/municipio, C.P., estado. */
  domicilio:
    'Calle Poniente 140 número 839, Colonia Industrial Vallejo, Alcaldía Azcapotzalco, C.P. 02300, Ciudad de México',
}

export const LEGAL_UPDATED_AT = '16 de diciembre de 2026'

const E = LEGAL_ENTITY

export const legalContent: Record<LegalDoc, { title: string; sections: { heading: string; body: string }[] }> = {
  terminos: {
    title: 'Términos y Condiciones de Uso',
    sections: [
      {
        heading: '1. Identidad del responsable',
        body: `${E.razonSocial} (en adelante, "BitHauss" o "la empresa"), con domicilio en ${E.domicilio}, es responsable del sitio web www.bithauss.com y de la prestación de servicios de tecnología aplicada al sector inmobiliario, incluyendo la operación de una plataforma que digitaliza el proceso de compraventa de inmuebles en México. Para efectos legales, se entenderá como proveedor conforme a la Ley Federal de Protección al Consumidor.`,
      },
      {
        heading: '2. Aceptación de los Términos',
        body: 'El acceso, navegación y uso del sitio web implica la aceptación expresa de los presentes Términos y Condiciones. Al crear una cuenta, el usuario declara haberlos leído y aceptado. En caso de no aceptarlos, el usuario deberá abstenerse de utilizar el sitio y los servicios ofrecidos.',
      },
      {
        heading: '3. Descripción de los servicios',
        body: 'BitHauss ofrece una plataforma digital para el sector inmobiliario que incluye: publicación de propiedades en el portal, herramientas de gestión de clientes (CRM) para brokers e inmobiliarias, la emisión del Certificado BRC (Bien Raíz Certificado) y servicios relacionados de soporte y consultoría.',
      },
      {
        heading: '4. Certificado BRC — Bien Raíz Certificado',
        body: 'El Certificado BRC es un certificado digital emitido por BitHauss que hace constar que la documentación de un inmueble fue revisada por el equipo legal de BitHauss y validada por un Notario Público. Cada certificado tiene un folio único con dígito verificador y un código QR que lleva a su registro oficial en www.bithauss.com, donde cualquier persona puede comprobar que el certificado existe, si está vigente y que los datos del documento que tiene en mano coinciden con los registrados. El Certificado BRC aplica únicamente a propiedades edificadas: BitHauss no certifica terrenos, remates ni preventas. El certificado refleja el estado de la documentación a la fecha de su emisión, tiene la vigencia indicada en el propio certificado y no sustituye la escritura pública, el certificado de libertad de gravámenes ni los actos que la ley reserva a los notarios y al Registro Público de la Propiedad.',
      },
      {
        heading: '5. Uso permitido del sitio web',
        body: 'El usuario se compromete a utilizar el sitio web de forma lícita, evitando cualquier conducta que pueda afectar la disponibilidad, integridad o confidencialidad de la información, sistemas o servicios. Queda prohibido el uso del sitio para actividades ilícitas, fraudulentas o que vulneren derechos de terceros, incluyendo la publicación de información falsa sobre propiedades o personas, la suplantación de identidad, y cualquier intento de falsificación o alteración de Certificados BRC. El usuario que publica una propiedad declara contar con la autorización de su propietario para hacerlo.',
      },
      {
        heading: '6. Membresías, precios y pagos',
        body: 'Las membresías se contratan por periodos trimestrales, semestrales o anuales, según el catálogo publicado en el sitio. Todos los precios están expresados en pesos mexicanos y no incluyen IVA, que se agrega al momento del cobro. El pago puede hacerse en una sola exhibición o mediante cargos mensuales domiciliados a tarjeta de crédito o débito. El Plan Anual pagado por anticipado tiene un precio especial que solo aplica si se paga completo al contratar. El cambio a un nivel superior puede hacerse en cualquier momento; el cambio a un nivel inferior se trata como la cancelación de la membresía vigente y la contratación de una nueva. Solo la membresía PLATINO permite acumular membresías adicionales. Los rubros marcados como "próximamente" se liberarán sin costo adicional para las membresías que los incluyen. El precio del Certificado BRC se muestra con IVA incluido antes de pagarlo, considera el descuento que corresponda a la membresía del usuario y se paga en línea a través del proveedor de pagos.',
      },
      {
        heading: '7. Periodo de prueba',
        body: 'Las membresías pueden iniciar con un periodo de prueba de 7 días naturales, con las funciones y límites que se indican al iniciarlo. La prueba se ofrece una sola vez por cliente. Durante la prueba no se realiza ningún cargo; para continuar al terminarla, el usuario debe contratar y pagar el plan elegido. BitHauss no realiza cargos sin la autorización del usuario.',
      },
      {
        heading: '8. Cancelación y reembolsos',
        body: 'Las membresías pagadas por anticipado no son reembolsables: si el usuario cancela, no procede la devolución de ninguna parte del monto pagado. El pago del Certificado BRC cubre un servicio que se presta desde que se ingresa la solicitud: la revisión documental y las consultas que el Notario realiza ante el Registro Público de la Propiedad, el Catastro y el organismo operador del agua, cuyos derechos paga la Notaría a las autoridades y no son reembolsables. Por ello, si la solicitud de Certificado BRC es rechazada, no procede reembolso; BitHauss informará al usuario las inconsistencias encontradas y lo que debe hacer para solucionarlas, y le otorgará un descuento del 20% sobre el precio del Certificado BRC cuando vuelva a ingresar el trámite. Cuando, durante la revisión, BitHauss requiera documentación adicional y otorgue un plazo para entregarla, no se realiza un nuevo cobro: el trámite continúa con el mismo pago una vez que el usuario la entregue dentro de dicho plazo. El usuario puede solicitar la cancelación de su membresía escribiendo a contacto@bithauss.com. La falta de pago de un cargo domiciliado podrá dar lugar a la suspensión o cancelación de la membresía.',
      },
      {
        heading: '9. Propiedad Intelectual',
        body: 'Los derechos de propiedad intelectual e industrial relacionados con el sitio web, plataformas digitales, servicios, desarrollos, software, código fuente, interfaces, bases de datos, diseños, metodologías de certificación, el sistema BRC, documentación técnica y demás elementos asociados, son propiedad exclusiva de la empresa, sus afiliados, proveedores o licenciantes, y se encuentran protegidos por la Ley Federal del Derecho de Autor, la Ley Federal de Protección a la Propiedad Industrial y los tratados internacionales aplicables.',
      },
      {
        heading: '10. Acceso y Uso de las Plataformas Digitales',
        body: 'El acceso a las plataformas digitales se concede como un derecho de uso limitado, no exclusivo, revocable e intransferible, sujeto al cumplimiento de los presentes Términos y Condiciones. El usuario se obliga a utilizar las plataformas únicamente para los fines autorizados, absteniéndose de realizar cualquier acto que implique reproducción, modificación, distribución, descompilación, ingeniería inversa o acceso indebido. El usuario es responsable de la confidencialidad de su contraseña y de la actividad realizada desde su cuenta.',
      },
      {
        heading: '11. Privacidad y Protección de Datos Personales',
        body: 'BitHauss es responsable del tratamiento de los datos personales de sus usuarios y de las personas que la contactan a través del sitio, en los términos de su Aviso de Privacidad Integral, disponible en www.bithauss.com/privacidad. Respecto de la información de terceros que los brokers e inmobiliarias registran en el CRM para su propia operación (por ejemplo, datos de sus clientes y prospectos), BitHauss actúa como encargado del tratamiento por cuenta de dicho broker o inmobiliaria, quien es el responsable frente a esas personas.',
      },
      {
        heading: '12. Disponibilidad del Servicio',
        body: 'La empresa implementa medidas razonables para asegurar la disponibilidad del sitio y servicios, sin embargo, no garantiza la continuidad ininterrumpida. Podrán existir interrupciones por mantenimiento, fallas técnicas o causas externas.',
      },
      {
        heading: '13. Seguridad de la Información',
        body: 'La empresa implementa medidas de seguridad administrativas, técnicas y físicas para proteger la información conforme a la legislación aplicable, incluyendo control de acceso, cifrado de la información en tránsito y en reposo, bitácoras de actividad y procesos de identificación y tratamiento de riesgos. Los detalles se describen en la Política de Seguridad de la Información, disponible en www.bithauss.com/seguridad.',
      },
      {
        heading: '14. Responsabilidad y Garantías',
        body: 'El uso de las plataformas digitales se realiza bajo responsabilidad del usuario. La información de las propiedades publicadas es proporcionada por los brokers, inmobiliarias y vendedores que las publican, quienes son responsables de su veracidad; BitHauss solo responde por la revisión documental de las propiedades que cuentan con Certificado BRC, en los términos del apartado 4. En la máxima medida permitida por la legislación aplicable, la empresa no será responsable por daños indirectos, incidentales, especiales o consecuenciales derivados del uso o imposibilidad de uso de las plataformas o servicios.',
      },
      {
        heading: '15. Modificaciones a los Términos y Servicios',
        body: 'La empresa se reserva el derecho de modificar, actualizar o ajustar en cualquier momento los presentes Términos y Condiciones. Las modificaciones serán publicadas en www.bithauss.com/terminos indicando la fecha de su última actualización. El uso continuo de las plataformas digitales después de la publicación de las modificaciones implica la aceptación de los Términos y Condiciones actualizados.',
      },
      {
        heading: '16. Legislación Aplicable y Jurisdicción',
        body: 'Los presentes Términos y Condiciones se rigen por las leyes de los Estados Unidos Mexicanos. Para la interpretación, cumplimiento y ejecución de estos términos, las partes se someten a la jurisdicción de los tribunales competentes en la Ciudad de México, sin perjuicio de los derechos que la Ley Federal de Protección al Consumidor otorga a los consumidores ante la Procuraduría Federal del Consumidor.',
      },
      {
        heading: '17. Medios de Contacto',
        body: `Para cualquier duda, aclaración, queja o solicitud: contacto@bithauss.com. Para asuntos relacionados con privacidad y protección de datos personales: privacidad@bithauss.com. Última actualización: ${LEGAL_UPDATED_AT}.`,
      },
    ],
  },
  politica: {
    title: 'Política de Seguridad de la Información',
    sections: [
      {
        heading: 'Declaración de la Dirección',
        body: 'La Dirección de BitHauss establece, aprueba y comunica la presente política como parte fundamental del marco de seguridad de la información de la plataforma, asegurando la provisión de los recursos necesarios para su implementación, operación, mantenimiento y mejora continua, con el objetivo de garantizar la confidencialidad, integridad, disponibilidad y resiliencia de la información procesada, almacenada y transmitida en la Plataforma Tecnológica.',
      },
      {
        heading: 'Alcance',
        body: 'Esta política aplica a todos los activos de información, procesos, sistemas, aplicaciones, empleados, contratistas y terceros que interactúan con BitHauss en el tratamiento de información de la plataforma tecnológica, y se establece como marco de referencia para definir objetivos de seguridad de la información y asegurar el cumplimiento de los requisitos legales, reglamentarios y contractuales aplicables.',
      },
      {
        heading: 'Medidas de seguridad',
        body: 'Entre las medidas que aplica BitHauss se encuentran: cifrado de la información en tránsito (HTTPS) y en reposo; control de acceso por roles, de modo que cada usuario solo ve la información que le corresponde; bitácoras de las acciones relevantes; protección del Certificado BRC mediante folio con dígito verificador y verificación en línea contra su registro oficial en www.bithauss.com; límites de uso y filtros contra envíos automatizados; y monitoreo de errores de la plataforma.',
      },
      {
        heading: 'Compromisos de la Organización',
        body: 'En el marco de esta política, BitHauss se compromete a: alinear los objetivos de seguridad con la estrategia de negocio; integrar la seguridad en los procesos organizacionales; definir y mantener un enfoque basado en riesgos, incluyendo los riesgos específicos asociados a la emisión y verificación del Certificado BRC; garantizar los principios de confidencialidad, integridad, disponibilidad y resiliencia; realizar auditorías internas y revisiones periódicas; y promover la capacitación y concienciación en materia de seguridad entre los colaboradores.',
      },
      {
        heading: 'Responsabilidades',
        body: 'La Dirección de BitHauss es responsable de proporcionar liderazgo, recursos y apoyo para garantizar que las medidas de seguridad de la información cumplan su propósito. Los propietarios de procesos y activos son responsables de la aplicación de medidas de seguridad en su ámbito de trabajo. Todos los colaboradores y terceros deben cumplir con las directrices de esta política y con los controles establecidos por la organización.',
      },
      {
        heading: 'Reporte de vulnerabilidades e incidentes',
        body: 'Si identificas una posible vulnerabilidad o un incidente de seguridad en la plataforma, repórtalo a contacto@bithauss.com con el asunto "Seguridad". En caso de una vulneración de seguridad que afecte de forma significativa los derechos patrimoniales o morales de los titulares, BitHauss les informará de forma inmediata, conforme a la ley aplicable.',
      },
      {
        heading: 'Consideraciones sobre Cambio Climático y Continuidad',
        body: 'BitHauss reconoce que el cambio climático puede constituir un factor relevante que afecte la seguridad de la información y la continuidad de sus operaciones. En consecuencia, la Dirección se compromete a considerar los posibles impactos derivados del cambio climático en el contexto de la seguridad de la información, integrando este aspecto en la valoración de riesgos y en la planificación de la continuidad del negocio.',
      },
      {
        heading: 'Vigencia y Actualización',
        body: `La presente política entró en vigor en agosto de 2025 y es revisada periódicamente por la Dirección. Cualquier modificación será comunicada a los colaboradores, contratistas y terceros relevantes a través de los canales oficiales de BitHauss. Última actualización: ${LEGAL_UPDATED_AT}.`,
      },
    ],
  },
  privacidad: {
    title: 'Aviso de Privacidad Integral',
    sections: [
      {
        heading: 'Identidad y domicilio del Responsable',
        body: `${E.razonSocial} (en adelante, "BitHauss"), con domicilio en ${E.domicilio} y portal de internet www.bithauss.com, es responsable del tratamiento de sus datos personales y, en cumplimiento de la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (la "Ley"), pone a su disposición el presente Aviso de Privacidad Integral.`,
      },
      {
        heading: '1. Datos personales que serán tratados',
        body: 'BitHauss trata las siguientes categorías de datos personales: datos de identificación (nombre, identificación oficial, RFC, CURP); datos de contacto (correo electrónico, teléfono, domicilio); datos laborales y profesionales (empresa o inmobiliaria, cargo, cédula o registro como broker); datos patrimoniales relacionados con inmuebles (titularidad, escrituras, datos registrales, boletas prediales y demás documentación necesaria para el Certificado BRC); datos de facturación y pago (los datos completos de tarjeta los procesa directamente el proveedor de pagos, no BitHauss); los datos que usted escribe en el formulario de contacto de una propiedad (nombre, correo, teléfono y mensaje); y lo que escribe o dice al asistente de búsqueda (la grabación de voz solo se usa para convertirla a texto y no se conserva). BitHauss no solicita datos personales sensibles.',
      },
      {
        heading: '2. Finalidades del tratamiento',
        body: 'Finalidades primarias, necesarias para el servicio: crear y administrar su cuenta; publicar y mostrar propiedades; hacer llegar su mensaje al broker o inmobiliaria que publica la propiedad por la que pregunta; integrar expedientes y emitir, gestionar y permitir la verificación del Certificado BRC; verificar la identidad de brokers; procesar pagos y facturación de membresías y certificados; atender solicitudes de soporte; convertir a texto las búsquedas por voz y responder las búsquedas que usted escribe al asistente con inteligencia artificial; extraer de forma automática los datos de las escrituras e identificaciones que se cargan al expediente, para agilizar su revisión; ubicar las propiedades en el mapa; cumplir obligaciones legales, fiscales y contractuales; y mantener la seguridad de la plataforma (control de accesos, prevención de fraude y abuso). Finalidades secundarias: enviarle información sobre novedades y promociones de BitHauss. Si no desea que sus datos se usen para finalidades secundarias, escríbanos a privacidad@bithauss.com; su negativa no afectará los servicios que contrató.',
      },
      {
        heading: '3. Consentimiento del titular',
        body: 'El tratamiento de sus datos personales se realizará conforme a los principios establecidos en la Ley. El consentimiento será tácito para las finalidades primarias, salvo que usted manifieste su oposición. Tratándose de datos personales financieros o patrimoniales, BitHauss recabará su consentimiento expreso previamente a su tratamiento.',
      },
      {
        heading: '4. Transferencias y proveedores',
        body: 'BitHauss podrá transferir sus datos personales, sin requerir su consentimiento, a: autoridades competentes en cumplimiento de obligaciones legales; notarios públicos y fedatarios que participan en la validación del Certificado BRC; y empresas del mismo grupo que operen bajo las mismas políticas. Cuando usted envía un mensaje sobre una propiedad, sus datos de contacto se comparten con el broker o inmobiliaria que la publica, para que pueda responderle. Para operar la plataforma, BitHauss se apoya en proveedores que tratan datos por su cuenta (encargados), como servicios de alojamiento y base de datos en la nube, procesamiento de pagos, envío de correos, monitoreo de errores, servicios de inteligencia artificial (asistente de búsqueda, transcripción de voz y lectura automática de documentos) y servicios de mapas y geolocalización; algunos de ellos almacenan o procesan la información en servidores ubicados fuera de México, incluidos los Estados Unidos de América, con las medidas de protección que exige la Ley.',
      },
      {
        heading: '5. Uso de cookies y tecnologías similares',
        body: 'El sitio utiliza cookies y almacenamiento local del navegador estrictamente necesarios para mantener su sesión iniciada y recordar preferencias (por ejemplo, la vista del listado o el avance del recorrido de bienvenida), así como una herramienta de monitoreo que registra los errores técnicos de la plataforma para corregirlos. BitHauss no utiliza cookies de publicidad. Puede borrar las cookies desde la configuración de su navegador; si lo hace, tendrá que volver a iniciar sesión.',
      },
      {
        heading: '6. Opciones para limitar el uso o divulgación de sus datos',
        body: 'Usted podrá limitar el uso o divulgación de sus datos personales mediante solicitud dirigida a privacidad@bithauss.com.',
      },
      {
        heading: '7. Derechos ARCO y revocación del consentimiento',
        body: 'Usted tiene derecho a acceder a sus datos personales, rectificarlos cuando sean inexactos, cancelarlos cuando considere que no se requieren y oponerse a su tratamiento para fines específicos (derechos ARCO), así como a revocar el consentimiento que nos haya otorgado. Para ello, envíe su solicitud a privacidad@bithauss.com indicando: su nombre y un medio para comunicarle la respuesta; copia de una identificación oficial (o, en su caso, de la representación legal); la descripción clara de los datos y del derecho que desea ejercer; y cualquier documento que facilite localizar sus datos. BitHauss le comunicará su respuesta en un plazo máximo de veinte días hábiles y, de resultar procedente, la hará efectiva dentro de los quince días hábiles siguientes. La revocación del consentimiento puede impedir que sigamos prestándole el servicio.',
      },
      {
        heading: '8. Cambios en el Aviso de Privacidad',
        body: `BitHauss se reserva el derecho de efectuar en cualquier momento modificaciones o actualizaciones al presente Aviso de Privacidad. Dichas modificaciones estarán disponibles en www.bithauss.com/privacidad. Última actualización: ${LEGAL_UPDATED_AT}.`,
      },
    ],
  },
}

export const LEGAL_PATH: Record<LegalDoc, string> = {
  terminos: '/terminos',
  politica: '/seguridad',
  privacidad: '/privacidad',
}
