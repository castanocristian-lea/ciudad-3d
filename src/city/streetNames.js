// Nombres de calles: mezcla al azar (pero fija para cada calle) de Praga y Buenos Aires
export const PRAGA = [
  'Národní', 'Vodičkova', 'Spálená', 'Žitná', 'Ječná', 'Karlova', 'Celetná', 'Pařížská', 'Na Příkopě', 'Vinohradská',
  'Korunní', 'Slezská', 'Francouzská', 'Italská', 'Belgická', 'Mánesova', 'Polská', 'Londýnská', 'Americká', 'Nerudova',
  'Mostecká', 'Újezd', 'Vítězná', 'Štefánikova', 'Plzeňská', 'Holečkova', 'Milady Horákové', 'Letohradská', 'Dlouhá',
  'Revoluční', 'Hybernská', 'Senovážná', 'Jindřišská', 'Opletalova', 'Washingtonova', 'Legerova', 'Sokolská', 'Bělehradská',
  'Rumunská', 'Anglická', 'Budečská', 'Kodaňská', 'Krymská', 'Kubelíkova', 'Seifertova', 'Husitská', 'Koněvova', 'Táborská',
  'Nuselská', 'Na Poříčí', 'Křižíkova', 'Sokolovská', 'Thámova', 'Wenzigova', 'Jugoslávská', 'Lublaňská', 'Řeznická',
  'Vladislavova', 'Myslíkova', 'Resslova', 'Dittrichova', 'Masarykovo nábřeží', 'Smetanovo nábřeží', 'Kaprova', 'Široká',
  'Bílkova', 'Haštalská', 'Truhlářská', 'Petrská', 'Biskupská', 'Lannova', 'Dukelských hrdinů', 'Veletržní', 'Dělnická',
]
export const BUENOS_AIRES = [
  'Av. Corrientes', 'Av. Santa Fe', 'Av. Rivadavia', 'Florida', 'Lavalle', 'Av. de Mayo', 'Av. Callao', 'Av. Córdoba',
  'Tucumán', 'Viamonte', 'Paraguay', 'Uruguay', 'Talcahuano', 'Libertad', 'Cerrito', 'Esmeralda', 'Maipú', 'Suipacha',
  'Reconquista', 'San Martín', 'Perú', 'Bolívar', 'Defensa', 'Balcarce', 'Chacabuco', 'Piedras', 'Tacuarí',
  'Bernardo de Irigoyen', 'Av. Belgrano', 'Venezuela', 'México', 'Chile', 'Av. Independencia', 'Estados Unidos',
  'Carlos Calvo', 'Humberto Primo', 'Av. San Juan', 'Cochabamba', 'Av. Pueyrredón', 'Av. Las Heras', 'Junín', 'Ayacucho',
  'Riobamba', 'Rodríguez Peña', 'Montevideo', 'Paraná', 'Av. Scalabrini Ortiz', 'Gurruchaga', 'Thames', 'Serrano',
  'Honduras', 'Guatemala', 'Armenia', 'Malabia', 'Av. Dorrego', 'Av. Juan B. Justo', 'Av. Cabildo', 'Juramento',
  'Echeverría', 'Av. Triunvirato', 'Av. Corrientes', 'Billinghurst', 'Bulnes', 'Gascón', 'Acuña de Figueroa', 'Medrano',
  'Av. Díaz Vélez', 'Hipólito Yrigoyen', 'Alsina', 'Moreno', 'Av. Entre Ríos', 'Saavedra', 'Jean Jaurès', 'Anchorena',
]
export const AUTOPISTAS = [
  'Autopista 25 de Mayo', 'Av. General Paz', 'Pražský okruh', 'Jižní spojka', 'Autopista Perito Moreno', 'Severojižní magistrála',
  'Autopista Illia', 'Strakonická', 'Panamericana', 'Autopista Dellepiane', 'Štěrboholská radiála', 'Acceso Oeste',
]
const PRAGA_SET = new Set([...PRAGA, 'Pražský okruh', 'Jižní spojka', 'Severojižní magistrála', 'Strakonická', 'Štěrboholská radiála'])
// Estilo del cartel: Praga = placa blanca con borde rojo; Buenos Aires = cartel negro con letras blancas
export const nameStyle = (name) => (PRAGA_SET.has(name) ? 'praga' : 'ba')
export const CITY_NAMES = [...new Set([...PRAGA, ...BUENOS_AIRES])]
