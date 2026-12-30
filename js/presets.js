/**
 * Nocturne 2027 — Relationship Presets & Selectable Wishes Library.
 * Covers romantic (playful novios vs deep esposos), family, parents,
 * siblings, children, friends, formal, and general wishes.
 */

export const RELATIONSHIP_PRESETS = {
  novios: {
    id: 'novios',
    label: 'Novio / Novia',
    defaultTheme: 'pink',
    defaultPreGreeting: 'Feliz Año Nuevo anticipado',
    defaultHeadline: 'Feliz Año Nuevo 2027',
    sampleLetter:
      'Otro año juntos y sigues siendo mi lugar favorito en el mundo. Gracias por tus risas, tus locuras, los abrazos que arreglan todo y por elegirme cada día. En este 2027 te prometo más aventuras, más planes improvisados y seguir queriéndote bonito (y molestándote un poquito también).',
    wishes: [
      'Más citas espontáneas, risas infinitas y viajes juntos en 2027',
      'Que nunca nos falten ganas de abrazarnos y celebrarnos',
      'Cumplir juntos cada meta que nos pusimos este año',
      'Seguir eligiéndonos bonito en los días buenos y en los difíciles',
      'Más fotos, más canciones dedicadas y más recuerdos inolvidables',
      'Que tu sonrisa siga iluminando todos mis días',
      'Salud, paz y muchísima complicidad en cada capítulo nuevo',
    ],
  },
  esposos: {
    id: 'esposos',
    label: 'Esposo / Esposa',
    defaultTheme: 'gold',
    defaultPreGreeting: 'Feliz Año Nuevo anticipado',
    defaultHeadline: 'Feliz Año Nuevo 2027',
    sampleLetter:
      'Gracias por caminar a mi lado un año más, por ser mi calma en medio de la prisa y mi equipo en cada paso. Todo lo que construimos juntos es mi mayor regalo. Que este 2027 nos encuentre unidos, sanos, agradecidos y con nuevos sueños por cumplir bajo el mismo techo.',
    wishes: [
      'Salud y bienestar para seguir construyendo nuestro hogar',
      'Tiempo de calidad juntos, sin prisas y con mucha calma',
      'Que nuestro amor siga madurando con respeto, ternura y gratitud',
      'Prosperidad y sabiduría en cada proyecto que emprendamos',
      'Más viajes y tardes tranquilas compartiendo un café',
      'Paz en casa y alegría en los pequeños detalles de cada día',
      'Celebrar muchos años nuevos más tomados de la mano',
    ],
  },
  familia: {
    id: 'familia',
    label: 'Familia',
    defaultTheme: 'gold',
    defaultPreGreeting: 'Feliz Año Nuevo anticipado',
    defaultHeadline: 'Feliz Año Nuevo 2027',
    sampleLetter:
      'Si algo agradezco de todo corazón es tenerlos en mi vida. Gracias por el apoyo incondicional, las sobremesas largas y ese cariño que nunca falla. Que el 2027 nos traiga salud, unión, mucha mesa compartida y motivos de sobra para brindar juntos.',
    wishes: [
      'Salud y protección para cada integrante de nuestra familia',
      'Más reencuentros, sobremesas largas y abrazos sinceros',
      'Que nunca falte paz, armonía y buena energía en casa',
      'Éxitos y puertas abiertas para todos nuestros proyectos',
      'Sabiduría y unión para superar cualquier reto juntos',
      'Celebrar cada pequeño logro como si fuera el más grande',
      'Un 2027 lleno de tranquilidad, cariño y nuevas memorias',
    ],
  },
  padres: {
    id: 'padres',
    label: 'Mamá / Papá',
    defaultTheme: 'emerald',
    defaultPreGreeting: 'Feliz Año Nuevo anticipado',
    defaultHeadline: 'Feliz Año Nuevo 2027',
    sampleLetter:
      'No alcanzan las palabras para agradecer todo lo que me has dado: tu ejemplo, tu paciencia y ese amor que sostiene incluso cuando no lo digo en voz alta. Que este 2027 te regale salud plena, descanso merecido y la certeza de cuánto te amo y te admiro.',
    wishes: [
      'Mucha salud, vitalidad y tranquilidad en cada día del 2027',
      'Tiempo para descansar, disfrutar y consentirte como mereces',
      'Que recibas multiplicado todo el cariño que nos has dado',
      'Momentos felices en familia llenos de calma y sonrisas',
      'Fuerza y paz en cada paso y decisión de este nuevo año',
      'Seguir compartiendo consejos, cafés y abrazos por muchos años',
      'Abundancia, bienestar y cero preocupaciones innecesarias',
    ],
  },
  hermanos: {
    id: 'hermanos',
    label: 'Hermano / Hermana',
    defaultTheme: 'purple',
    defaultPreGreeting: 'Feliz Año Nuevo anticipado',
    defaultHeadline: 'Feliz Año Nuevo 2027',
    sampleLetter:
      'Aunque nos peleemos por tonterías, sabes que siempre vas a contar conmigo para todo. Gracias por ser cómplice, apoyo real y parte fundamental de mi historia. Que este 2027 la rompas en grande, cumplas lo que te propones y nos siga tocando celebrar juntos.',
    wishes: [
      'Que te vaya increíble en cada meta y proyecto del 2027',
      'Más risas, planes improvisados y anécdotas para contar',
      'Salud, energía y buena suerte en todo lo que te propongas',
      'Rodéate siempre de gente leal que sume a tu vida',
      'Que nunca se pierda la confianza y el respaldo que tenemos',
      'Un año de crecimiento enorme, viajes y nuevas experiencias',
      'Muchos éxitos y celebraciones merecidas este 2027',
    ],
  },
  hijos: {
    id: 'hijos',
    label: 'Hijo / Hija',
    defaultTheme: 'sky',
    defaultPreGreeting: 'Feliz Año Nuevo anticipado',
    defaultHeadline: 'Feliz Año Nuevo 2027',
    sampleLetter:
      'Verte crecer y convertirte en la persona que eres es mi orgullo más grande. Gracias por llenar mi vida de luz, aprendizajes y alegría. Deseo que en este 2027 confíes siempre en tu talento, sueñes en grande y sepas que aquí estaré siempre para aplaudirte y abrazarte.',
    wishes: [
      'Que nunca pierdas la curiosidad ni las ganas de aprender',
      'Confianza total en tu talento y valentía para intentar cosas nuevas',
      'Salud, protección y alegría en cada etapa de este 2027',
      'Amistades sinceras que te impulsen a ser cada día mejor',
      'Cumplir cada sueño grande con esfuerzo y corazón tranquilo',
      'Recordar siempre cuánto te amo y lo orgulloso que estoy de ti',
      'Un año lleno de luz, descubrimientos y momentos inolvidables',
    ],
  },
  amigos: {
    id: 'amigos',
    label: 'Amigo / Amiga',
    defaultTheme: 'electric',
    defaultPreGreeting: 'Feliz Año Nuevo anticipado',
    defaultHeadline: 'Feliz Año Nuevo 2027',
    sampleLetter:
      'Gracias por estar en las buenas, en las malas y en las risas sin sentido que nos salvaron el año. Brindo por nuestra amistad y porque este 2027 te llegue con metas cumplidas, tranquilidad, viajes épicos y muchas razones para celebrar juntos.',
    wishes: [
      'Que cumplas todas las metas que traes en mente para el 2027',
      'Más juntadas, viajes y risas hasta que duela la panza',
      'Salud, estabilidad y buenas noticias en el trabajo o estudios',
      'Suerte, oportunidades nuevas y valor para aprovecharlas',
      'Rodearte solo de personas con buena vibra y lealtad real',
      'Paz mental y días más ligeros durante todo el año',
      'Que nuestra amistad siga sumando años y grandes recuerdos',
    ],
  },
  formal: {
    id: 'formal',
    label: 'Formal / General',
    defaultTheme: 'gold',
    defaultPreGreeting: 'Mis mejores deseos',
    defaultHeadline: 'Feliz Año Nuevo 2027',
    sampleLetter:
      'Al cierre de este año quiero agradecer su confianza, apoyo y cada momento compartido. Le deseo un 2027 colmado de salud, bienestar, prosperidad y grandes logros personales y profesionales.',
    wishes: [
      'Salud, bienestar y serenidad en cada mes del 2027',
      'Éxitos sostenidos en sus proyectos personales y profesionales',
      'Nuevas oportunidades de crecimiento y aprendizaje constante',
      'Armonía y momentos valiosos junto a sus seres queridos',
      'Claridad, energía y buenos resultados en cada decisión',
      'Un año próspero, equilibrado y lleno de satisfacciones',
    ],
  },
};

export const GENERAL_WISHES = [
  'Que este año te vaya súper bien en todo lo que emprendas',
  'Salud plena y tranquilidad para disfrutar cada día',
  'Cumplir tus metas más importantes con constancia y calma',
  'Nuevos viajes, paisajes y experiencias inolvidables',
  'Abundancia, buenas noticias y puertas abiertas en 2027',
  'Tiempo real para las personas y cosas que más quieres',
  'Soltar lo que pesa y recibir el 2027 con energía renovada',
  'Éxito, inspiración y mucha gratitud durante todo el año',
];
