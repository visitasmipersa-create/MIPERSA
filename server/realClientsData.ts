// Padrón real de 414 clientes con direcciones extraído de CLIENTES Y DIRECCIONES.pdf (Páginas 1-45).
// Sin coordenadas geográficas previas: se cargan en estado 'pending' para su geolocalización automática en 2 pasos.

export interface RealPdfClientSeed {
  code: string;
  name: string;
  address: string;
  district: string;
  province: string;
  department: string;
  salesperson: string;
}

export const REAL_PDF_CLIENTS: RealPdfClientSeed[] = [
  {
    "code": "C20392995006",
    "name": "ZAMINE SERVICE PERU SAC",
    "address": "(NRO. S/N CONCESIÓN CERRO VERDE N 1 (CIA MINERA CERRO VERDE)",
    "district": "YARABAMBA",
    "province": "AREQUIPA",
    "department": "AREQUIPA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20306363761",
    "name": "REMICSA DRILLING S.A.",
    "address": "Alameda Don Virgilio 176",
    "district": "CHORRILLOS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20518373634",
    "name": "CLISERVIS & GEN S.A.C.",
    "address": "ALM.SAN LORENZO CEDROS DE VILLA MZA. D1 LOTE. 11",
    "district": "CHORRILLOS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C20606288931",
    "name": "3 D & B SERVICIOS GENERALES S.A.C.",
    "address": "ALTO PUENTE PIEDRA MZA. H LOTE. 5 ASC. PEQ AVIC ZAPALLAL",
    "district": "PUENTE PIEDRA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20380289360",
    "name": "MIXERCON S.A",
    "address": "ALTURA KM 7.5 CARRETERA VENTANILLA CALLAO - SECTOR PLAYA OQUENDO 2",
    "district": "VENTANILLA",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20458841714",
    "name": "FABRICACIONES ALCANTARA E.I.R.L.",
    "address": "Antigua Panamericana Sur",
    "district": "CHILCA",
    "province": "CAÑETE",
    "department": "LIMA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20159475191",
    "name": "INVERSIONES PECUARIAS LURIN S A",
    "address": "ANTIGUA PANAMERICANA SUR KM 40 (AL COSTADO DEL PUENTE ARICA)",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20552908229",
    "name": "CROMASA S.A.C",
    "address": "ARTURO IBAÑEZ 130",
    "district": "AREQUIPA",
    "province": "AREQUIPA",
    "department": "AREQUIPA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20256265916",
    "name": "ELECNOR PERU S.A.C.",
    "address": "Asoc Campo Sol de Carapongo Lurigancho-Chosica",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20100152356",
    "name": "SERV AGUA POTAB Y ALCANT DE LIMA-SEDAPAL",
    "address": "AUTOP.RAMIRO PRIALE NRO. 210 LA ATARJEA (KM. 1 AUTOPISTA RAMIRO PRIALE)",
    "district": "EL AGUSTINO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20508853727",
    "name": "ANALYTICA MINERAL SERVICES SOCIEDAD ANONIMA CERRADA",
    "address": "AUXILIAR VÍA DE EVITAMIENTO 1680, ESQUINA CON CALLE MICHELL FARADAY",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20517307719",
    "name": "MINERA CASTOR SOCIEDAD ANONIMA CERRADA",
    "address": "AUXILIAR VÍA DE EVITAMIENTO 1680, ESQUINA CON CALLE MICHELL FARADAY",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20609649519",
    "name": "CORPORACION INDUSTRIAL CES S.A.C.",
    "address": "AV BAMBUES 832",
    "district": "SAN JUAN DE LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20607482226",
    "name": "PROYECTOS METALICOS INTERSTEEL S.A.C.",
    "address": "Av DUEÑAS 1062.",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20546883699",
    "name": "TECNOTAL S.A.",
    "address": "Av El Sol 1275",
    "district": "CHORRILLOS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20509051527",
    "name": "INFADEM SOCIEDAD ANONIMA",
    "address": "AV MARIA PARADO DE BELLIDO 1372 PARCELACION RUSTICA DEL FUNDO CHACRACERRO",
    "district": "COMAS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20487300358",
    "name": "SOLDADURAS DEL CENTRO EIRL",
    "address": "AV MARISCAL CASTILLA 2769 REF FRENTE AL COLEGIO ANDRES BELLO",
    "district": "EL TAMBO",
    "province": "HUANCAYO",
    "department": "JUNIN",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20606566442",
    "name": "INDUSTRIA CHIROQUE ABURTO RENGIFO DUEÑAS S.A.C.",
    "address": "av pumacahua 500 cerro colorado 04017",
    "district": "CERRO COLORADO",
    "province": "AREQUIPA",
    "department": "AREQUIPA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20548831378",
    "name": "INMEPA E.I.R.L.",
    "address": "AV. A MZA. N2 LOTE. 23 A.V. LOS JARDINES DE CHILLON (2CDRAS DEL MCDO LOS PORTALES DE CHILLON)",
    "district": "PUENTE PIEDRA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20602352758",
    "name": "MEPAR SOCIEDAD ANONIMA CERRADA",
    "address": "AV. A SUB LOTE A-1 MZA 1-0 URB . LOTE CAMPOY 2DA ETAPA",
    "district": "SAN JUAN DE LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20514745031",
    "name": "INDUSTRIA METALICA BULLON S.A.C.",
    "address": "AV. ACAPULCO # 197",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20535689394",
    "name": "OVERPRIME MANUFACTURING S.A.C.",
    "address": "AV. ALAMEDA MZA.Q LT. 1 (INGRESO POR LA ALAMEDA SAN ALFONSO)",
    "district": "CHORRILLOS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20600854446",
    "name": "CANUT DE BON SAC",
    "address": "AV. ALBERTO DEL CAMPO NRO. 411 URB. CAMPO DE POLO (PISO 10 ADC OF OP10)",
    "district": "SAN ISIDRO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20131376503",
    "name": "SERVIC NAC DE ADIESTRAM EN TRABAJ INDUST - SENATI",
    "address": "AV. ALFREDO MENDIOLA NRO. 3520 CARR. PANAMERICANA NORTE KM.15.2",
    "district": "INDEPENDENCIA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20504082564",
    "name": "LIMA TRAYLERS S.A.C.",
    "address": "AV. ALFREDO MENDIOLA NRO. 8082 URB. PRO (PASANDO LA 1RA DE PRO A DOS CUADRAS)",
    "district": "SAN MARTIN DE PORRES",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20613541919",
    "name": "IMPORTACION Y DISTRIBUCION C & D S.A.C.",
    "address": "AV. AMERICA SUR NRO. 263 URB. ANDRES RAZURI ET. 1 (LOCAL A)",
    "district": "TRUJILLO",
    "province": "TRUJILLO",
    "department": "LA LIBERTAD",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20548820929",
    "name": "INGENIERIA RIO NEGRO S.A.C.",
    "address": "AV. AMEZAGA 15081",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20512864644",
    "name": "CONDUTO PERU S.A.C.",
    "address": "AV. ANTONIO MIROQUESADA NRO. 457 (PISO 8 Y 9)",
    "district": "MAGDALENA DEL MAR",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20611378123",
    "name": "FRABAQ PERU S.A.C.",
    "address": "AV. ARGENTINA CENTRO COMERCIAL NICOLINI PSJ 3 STAND. AS - 9",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C10428748951",
    "name": "PERALTA FERNANDEZ, JESUS BERNABE",
    "address": "AV. ARGENTINA N° 639 Calle 6 puesto C89 . C. C. Udampe . Las malvinas",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C20377761902",
    "name": "ITALMECAN S.A.C.",
    "address": "AV. ARGENTINA NRO. 1659 URB. INDUSTRIAL LA CHALACA",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20606142499",
    "name": "DETROIT POWER SYSTEM PERU LIMITADA S.R.L.",
    "address": "AV. ARGENTINA NRO. 2020",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20100456495",
    "name": "POLIMETALES S.A.C",
    "address": "AV. ARGENTINA NRO. 2787 Z.I. ZONA INDUST",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20545963591",
    "name": "FAMITEC MINING S.A.C.",
    "address": "AV. ARGENTINA NRO. 3157 (CERCADO)",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20605880038",
    "name": "CASA DEL SOLDADOR PERU LESSU E.I.R.L.",
    "address": "AV. ARGENTINA NRO. 327 INT. E1",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C20100001579",
    "name": "FUNDICION CALLAO S A",
    "address": "AV. ARGENTINA NRO. 3719 URB. PEDRO RUIZ GALLO",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C10266041239",
    "name": "MURRUGARRA BARDALES, YRIS MARISOL",
    "address": "Av. Atahualpa",
    "district": "CAJAMARCA",
    "province": "CAJAMARCA",
    "department": "CAJAMARCA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20474868312",
    "name": "SC INGENIERIA Y CONSTRUCCION S.A.C.",
    "address": "Av. Atocongo 2440, Villa María del Triunfo. (UNACEM)",
    "district": "VILLA MARIA DEL TRIUNFO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20554063242",
    "name": "CIDELCO MINERALS SOCIEDAD ANONIMA CERRADA - CIDELCO MINERALS S.A.C.",
    "address": "Av. CAMINO DEL INCA 244 URB SAN JUAN BAUTISTA DE VILLA",
    "district": "CHORRILLOS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20515792831",
    "name": "INGENIERIA METALMECANICA NACIONAL S.A.C. - INMENA S.A.C.",
    "address": "AV. CANTA CALLAO MZA. Q LOTE. 2 URB. VIRGEN DE ROSARIO",
    "district": "SAN MARTIN DE PORRES",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20611827971",
    "name": "T & A ESTRUCTURAS METALICAS S.A.C.",
    "address": "AV. CANTO GRANDE MZA. C LOTE. 6 ASC. DE VIVIENDA EL TRIUNFO",
    "district": "SAN JUAN DE LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20293774308",
    "name": "TRACTO CAMIONES USA S.A.C.",
    "address": "AV. CARRETERA CENTRAL MZ. A LT. 1-2 - ATE, Santa Clara - Frente a UTP",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20477784764",
    "name": "SUM VEHICULOS S.A.",
    "address": "AV. CASIMIRO ULLOA NRO. 265 URB. SAN ANTONIO",
    "district": "MIRAFLORES",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20600626567",
    "name": "ZINC POWER S.A.",
    "address": "AV. CENTRAL MZA. 42 LOTE. C URB. PARQUE INDUSTRIAL DE PORCINOS",
    "district": "VENTANILLA",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20543792005",
    "name": "INGEMETALES PERU S.A.C",
    "address": "AV. CENTRAL MZA. 54 LOTE. B URB. PARQUE PORCINO",
    "district": "VENTANILLA",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20605906991",
    "name": "BH INGENIEROS S.A.C.",
    "address": "AV. CHACRA CERRO 58, COMAS 15316",
    "district": "COMAS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20602467016",
    "name": "SERVICIOS MINEROS RF S.A.C. - SERMIN RF S.A.C.",
    "address": "AV. CHILLON MZA. G LOTE. 9 A.V. EL TREBOL DE CHACRA CERRO",
    "district": "COMAS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20478158948",
    "name": "INDUSTRIAL YALE DEL PERU S.A.C - YAHLE",
    "address": "AV. CIRCUNVALACION NRO. 617 FND. SANTA MARIA DE HUACHIPA",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20100003351",
    "name": "SERVICIOS INDUSTRIALES DE LA MARINA S.A.",
    "address": "AV. CONTRALMIRANTE MORA NRO. 1102 BASE NAVAL",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20433763221",
    "name": "TECHINT S.A.C.",
    "address": "Av. Coronel Nestor Gambetta nro. 3235 (alt. km. 3.6)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20330791684",
    "name": "SUDAMERICANA DE FIBRAS S.A.",
    "address": "AV. CORONEL NESTOR GAMBETTA NRO. 6815",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20553327971",
    "name": "PENTATECH CONSTRUCCION S.A.C.",
    "address": "AV. DE LAS ARTES SUR 327",
    "district": "SAN BORJA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20505911661",
    "name": "INDUSTRIAS IMIM SAC",
    "address": "AV. DEL BOSQUE NRO. 927 URB. CANTO GRAND",
    "district": "SAN JUAN DE LURIGANCHO",
    "province": "",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20477793674",
    "name": "QUICORNAC S.A.C.",
    "address": "AV. EL DERBY NRO. 250 DPTO. 1208 URB. EL DERBY LIMA",
    "district": "SANTIAGO DE SURCO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C20100160707",
    "name": "INDELAT SAC",
    "address": "AV. EL PACIFICO NRO. 397 URB. INDUSTRIAL PANAMERICANA NORTE",
    "district": "INDEPENDENCIA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20601692474",
    "name": "GRUAS CHOICE SOCIEDAD ANONIMA CERRADA",
    "address": "AV. EL SOL MZA. I1 LOTE. 7 COO. LAS VERTIENTES DE LA TABLADA DE LURIN (CERCA A LOS ALMACENES DE SAGA",
    "district": "VILLA EL SALVADOR",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20492134091",
    "name": "GRUAS ETAC PERU S.A.C.",
    "address": "AV. EL SOL MZA. J-1 LOTE. 1B (CRUCE CALLE LOS FORESTALES)",
    "district": "VILLA EL SALVADOR",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20422320173",
    "name": "FABRICACION DISTRIBUCION COMERCIALIZACION Y CONSTRUCCION SOCIEDAD ANONIMA CERRADA - FADICO SAC",
    "address": "AV. EL SOL NRO. 651 URB. SAN CARLOS - PRIMERA ETAP (ALT. CDRA. 1 AV. WIESSE)",
    "district": "SAN JUAN DE LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C76758933-6",
    "name": "HAUG LIMITADA",
    "address": "AV. ELMER FAUCETT 2879",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20100114349",
    "name": "SGS DEL PERU S.A.C.",
    "address": "AV. ELMER FAUCETT NRO. 3348 Z.I. URB.INDUSTRIAL BOCANEGRA",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20613927051",
    "name": "KJ - UPLC",
    "address": "AV. ELMER FAUCETT S/N (CRUCE CON AV BOCANEGRA) ESTACION 3 DE LINEA 4 DE METRO",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C10329083301",
    "name": "ALVA VENEGAS MANUEL TEODORO",
    "address": "AV. ENRIQUE MEIGGS 2457",
    "district": "CHIMBOTE",
    "province": "SANTA",
    "department": "ANCASH",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20419952461",
    "name": "DEPOSITOS QUIMICOS MINEROS S.A.",
    "address": "AV. ENRIQUE MEIGGS NRO. 240 URB. CHACARITAS (1 CDRA PLAZA CONSTITUCION)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20418885123",
    "name": "INOXIDABLES Y DERIVADOS S.R.L.",
    "address": "AV. ENRIQUE MEIGGS NRO. 341 INT. 2 PQUE DE IND.Y COMERCIO",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20299214584",
    "name": "PRODUCTOS DERIVADOS DEL METAL S.R.LTDA.",
    "address": "AV. ENRIQUE MEIGGS NRO. 347 URB. PARQUE INTERNACIONAL DE INDUSTRIA Y COMERCIO",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20511538476",
    "name": "POSTES PERU SAC",
    "address": "AV. FLORES DE PRIMAVERA NRO. 540 INT. 101 URB. LAS FLORES (ALT PARADERO 3)",
    "district": "SAN JUAN DE LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20603002068",
    "name": "INTERSTEEL PERU S.A.C.",
    "address": "AV. FRANCIA MZA. C LT. 7-8 AV. COSTA MAR EX. FUNDO. OQUENDO",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20297687655",
    "name": "COBRECON S.A.",
    "address": "AV. GERARDO UNGER NRO. 5365 URB. INDUSTRIAL INFANTAS (KM. 18.2 PANAM.NORTE)",
    "district": "LOS OLIVOS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20307713382",
    "name": "EMPRESA SUMINISTRADORA DEL NORTE DE PRODUCTOS INDUSTRIALES S.A - EMSUNIR S.A",
    "address": "AV. GUILLERMO DANSEY NRO. 2075 URB. INDUSTRIAL",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C10107262852",
    "name": "PALACIN MONTAÑEZ DE VIA, MARIA ELENA",
    "address": "AV. GUILLERMO DANSEY NRO. 828 INT. D099",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C20453668984",
    "name": "COMIN S.A.C.",
    "address": "AV. HEROES DEL PACIFICO 269",
    "district": "JULIACA",
    "province": "SAN ROMAN",
    "department": "PUNO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20547735014",
    "name": "APUMAYO S.A.C.",
    "address": "AV. HUACHIPA 146 MZ. L SUB LOTE 2 (LOTE 20) PARCELACION RUSTICA LA CAPITANA",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20565683013",
    "name": "ZAMBON ACERORACK PERU SAC",
    "address": "AV. HUACHIPA MZA. L LOTE. 38 C.P. HUACHIPA-CHOSICA LURIGANCHO LIMA - LIMA - LURIGANCHO",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C46031996",
    "name": "FERNANDEZ GONZALES, JEANS MIGUEL",
    "address": "AV. HUSARES DE JUNIN  MZ. L  LT. 4 URB. BARBADILLO",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20516368994",
    "name": "FLESAN DEL PERU S.A.C.",
    "address": "Av. Ignacio Merino F-11",
    "district": "PARIÑAS",
    "province": "TALARA",
    "department": "PIURA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20600590244",
    "name": "FUERZA INDUCTIVA METALURGICA SOCIEDAD ANONIMA CERRADA",
    "address": "AV. INCA LLOQUE YUPANQUI MZA. AD LOTE. 7 LA QUEBRADA CANTO GRANDE (SECTOR LAS LOMAS ALT GRIFO S JICA",
    "district": "SAN ANTONIO",
    "province": "HUAROCHIRI",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20551480586",
    "name": "STEELSER SOCIEDAD ANONIMA CERRADA - STEELSER S.A.C.",
    "address": "AV. INCA WIRACOCHA MZA. AE LOTE. 16 ANX. EL CERCADO DE JICAMARCA - ANEXO 22",
    "district": "SAN ANTONIO",
    "province": "HUAROCHIRI",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20100020441",
    "name": "DISTRIBUCIONES DIESEL PERU S.A.C.",
    "address": "AV. INDUSTRIAL 780 - URB.CONDE DE LAS TORRES (CRUCE AV.INDUSTRIAL Y AV.ARGENTINA)",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20454109431",
    "name": "MUNDO HIDRAULICO SOCIEDAD ANONIMA CERRADA-MUNDO HIDRAULICO S.A.C.",
    "address": "AV. INDUSTRIAL NRO. 105 URB. APIMA (PARQUE INDUSTRIAL APIMA)",
    "district": "PAUCARPATA",
    "province": "AREQUIPA",
    "department": "AREQUIPA",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C20108725614",
    "name": "FABRICANTES Y CONSTRUCTORES S.R.L.",
    "address": "AV. INDUSTRIAL NRO. 3360 URB. PANAMERICANA NORTE",
    "district": "INDEPENDENCIA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20606113502",
    "name": "NAVAMS S.A.C.",
    "address": "AV. INDUSTRIAL NRO. 3617 URB. INDUSTRIAL PANAMERICANA NORTE",
    "district": "INDEPENDENCIA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20100028698",
    "name": "FERREYROS SOCIEDAD ANÓNIMA",
    "address": "AV. INDUSTRIAL NRO. 675 URB. FUNDO DE LAS TORRES",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20529648147",
    "name": "MANTENIMIENTO E INGENIERIA INDUSTRIAL S.R.L.",
    "address": "AV. INTIHUATANA NRO. 617 URB. RESIDENCIAL HIGUERETA",
    "district": "SANTIAGO DE SURCO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20543679021",
    "name": "GERMAN ENGINEERING & CIE. S.A.C.",
    "address": "AV. JAVIER PRADO ESTE NRO. 4019 URB. SANTA CONSTANZA",
    "district": "SANTIAGO DE SURCO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20509685615",
    "name": "SUMINCO S.A.",
    "address": "AV. JAVIER PRADO ESTE NRO. 7069 URB. MAYORAZGO 5TA ETAPA (OVALO HUAROCHIRI FRENTE COLEGIO ALPAMAYO)",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20613569619",
    "name": "JUROC S.A.C.",
    "address": "AV. JORGE BASADRE NRO. 233 INT. 602",
    "district": "SAN ISIDRO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20602625363",
    "name": "EIFFAGE GENIE CIVIL INTERNATIONAL & MARINE SUCURSAL DEL PERÚ",
    "address": "AV. JUAN DE ARONA NRO. 151 INT. 802 (CENTRO EMPRESARIAL JUAN DE ARONA)",
    "district": "SAN ISIDRO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20516259516",
    "name": "J.C.B. ESTRUCTURAS S.A.C.",
    "address": "AV. JUNIN MZA DÑ LT 14",
    "district": "SAN ANTONIO",
    "province": "HUAROCHIRI",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20515146378",
    "name": "UNICONTROL SOCIEDAD ANONIMA CERRADA",
    "address": "AV. LA ALBORADA NRO. 1291 URB. LAS BRISAS 2DA ETAPA",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20418453177",
    "name": "TRUPAL S.A.",
    "address": "AV. LA CAPITANA NRO. 190 INT. 240 (FRENTE A POZO 1 HUACHIPA)",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20429563411",
    "name": "SAGER SOCIEDAD ANONIMA SUCURSAL PERU",
    "address": "AV. LA MAR NRO. 699 URB. VULCANO (ENTRE SEPARADORA IND.Y AV.LA MOLINA)",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20184905443",
    "name": "C & M SERVICIOS S.A.C.",
    "address": "Av. La Marina N° 225 Urb. San Vicente (Entre el Ov. Grau y Ov. La Marina)",
    "district": "TRUJILLO",
    "province": "TRUJILLO",
    "department": "LA LIBERTAD",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20203866497",
    "name": "SIMA IQUITOS S R LTDA",
    "address": "AV. LA MARINA NRO. 1079 (FRENTE A ENAPU PERU)",
    "district": "PUNCHANA",
    "province": "MAYNAS",
    "department": "LORETO",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20481569169",
    "name": "INGEMEC PERU SAC",
    "address": "AV. LA MARINA NRO. 93 INT. B SEC. CURVA DEL SUN LA LIBERTAD",
    "district": "MOCHE",
    "province": "TRUJILLO",
    "department": "LA LIBERTAD",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20610659005",
    "name": "PRINCIPIA GROUP S.A.C.",
    "address": "AV. LAS AMERICAS NRO. 448 C.P. MAZO (ANTIGUA PANAMERICA NORTE)",
    "district": "VEGUETA",
    "province": "HUAURA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20604269009",
    "name": "CHINA CIVIL ENGINEERING CONSTRUCTION CORPORATION SUCURSAL DEL PERU",
    "address": "AV. LAS CAMELIAS NRO. 280 (280-290 LAS CAMELIAS)",
    "district": "SAN ISIDRO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20604443700",
    "name": "CONACERO S.A.C.",
    "address": "AV. LAS TORRES MZ. K LOTEC 7C HUACHIPA NORTE - CHOSICA",
    "district": "",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20605064478",
    "name": "CENTRO NACIONAL DE TECNOLOGIA 3D S.A.C - CENATEC 3D S.A.C",
    "address": "AV. LOS ANGELES MZA. G LOTE. 7 OTR. CENTRO URBANO INFORMAL ASOCIACION PROGRAMA DE VIVIENDA EL ROSARI",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20357259976",
    "name": "CONFIPETROL ANDINA S.A.",
    "address": "aV. LOS CIPRESES 180",
    "district": "SANTA ANITA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20611276983",
    "name": "SERVICIOS & CONSULTORIAS MCE E.I.R.L.",
    "address": "AV. LOS CISNES MZA. E2 LOTE. 16 EL CLUB HUACHIPA",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20615115895",
    "name": "SUMINISTROS Y SERVICIOS GENERALES MCE E.I.R.L.",
    "address": "AV. LOS CISNES MZA. E2 LOTE. 16 URB. EL CLUB HUACHIPA",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20545585465",
    "name": "PALCON PERU SOCIEDAD ANONIMA CERRADA - PALCON PERU S.A.C.",
    "address": "Av. Los Eucaliptos. Mz E Lte 2, Urb. Santa Genoveva, Lurín. (Alt. Puente Arica)",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20102279256",
    "name": "CORMEI CONTRATISTAS GENERALES S.A.C.",
    "address": "AV. LOS FAISANES NRO. 284 URB. LA CAMPIÑA ZONA DOS",
    "district": "CHORRILLOS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20504968996",
    "name": "INVERSIONES PESQUERAS LIGURIA S.A.C.",
    "address": "AV. LOS FERROLES NRO. S/N Z.I. SANTO DOMINGO DE BOCANEGRA",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20492418952",
    "name": "LIMA BUS INTERNACIONAL 1 S.A.",
    "address": "AV. LOS INCAS NRO. S/N (FINAL PARQUE SINCHI ROCA)",
    "district": "COMAS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20100146895",
    "name": "IESA S A",
    "address": "AV. LOS INSURGENTES NRO. 1075",
    "district": "LA PERLA",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20602421911",
    "name": "MAJER METAL S.A.C.",
    "address": "AV. LOS JAZMINES MZA. D LOTE. 06 COO. EL NARANJAL",
    "district": "SAN MARTIN DE PORRES",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20102002882",
    "name": "FLUIDTEK S R L",
    "address": "AV. LOS LIBERTADORES NRO. 595",
    "district": "SAN ISIDRO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20110343907",
    "name": "U.S. ITEM S.A.",
    "address": "AV. LOS MATERIALES NRO. 2915 URB. INDUSTRIAL WIESE",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20607388416",
    "name": "ALEACIONES FERROSAS Y METALICAS S.A.C.",
    "address": "AV. LOS ROSALES NRO. 655 COO. VEINTISIETE DE ABRIL",
    "district": "SANTA ANITA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20609937727",
    "name": "IRONMET S.A.C.",
    "address": "AV. LOS SAUCES NRO. 393 (A 1 CUADRA DEL OVALO)",
    "district": "ANDAHUAYLAS",
    "province": "ANDAHUAYLAS",
    "department": "APURIMAC",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20254556654",
    "name": "MDH-PD S.A.C.",
    "address": "AV. MALECON CHECA NRO. 3677",
    "district": "SAN JUAN DE LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20470407442",
    "name": "MUR - WY S.A.C.",
    "address": "AV. MALECÓN CHECA NRO. 3777 URB. CAMPOY",
    "district": "SAN JUAN DE LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20100009472",
    "name": "CONSORCIO METALURGICO S.A.",
    "address": "AV. MAQUINARIAS  3150",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20100267684",
    "name": "INDUSTRIAL FACTORY S A",
    "address": "AV. MAQUINARIAS NRO. 1963 URB. SAN REMO",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20308467458",
    "name": "FACTORIA INDUSTRIAL ROBERTO ACEVEDO S.A.C.",
    "address": "AV. MAQUINARIAS NRO. 2130",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20538094995",
    "name": "LININGS S.A.",
    "address": "AV. MAQUINARIAS NRO. 2645 CERCADO",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20604279870",
    "name": "WELDER POWER E.I.R.L.",
    "address": "AV. MARISCAL OSCAR R. BENAVIDES NRO. 102 URB. LIMA INDUSTRIAL",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C20555075112",
    "name": "MASTER SERVICE MINING SOCIEDAD ANONIMA CERRADA",
    "address": "AV. MARISCAL OSCAR R. BENAVIDES NRO. 1491 URB. CHACRA RIOS NORTE",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20107717651",
    "name": "TECNICA INDUSTRIAL LOLI SAC",
    "address": "AV. MARISCAL OSCAR R. BENAVIDES NRO. 3046 INT. 302 (TORRE SAUCE - CONDOMINIO ALTO COLONIAL)",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20380498791",
    "name": "VALVULAS Y CONEXIONES DEL PACIFICO S.A.C",
    "address": "AV. MRCAL O.R. BENAVIDES NRO. 2004 URB. URB.INDUSTRIAL CONDE",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20563578310",
    "name": "IMTACT S.A.C.",
    "address": "AV. NESTOR GAM,BETA MZ. B21 LOTE 12 CPV",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20506342563",
    "name": "PERU LNG S.R.L.",
    "address": "AV. NESTOR GAMBETA 3235 RANSA COMERCIAL",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20507430555",
    "name": "OEM ELECTRIC SOCIEDAD ANONIMA CERRADA",
    "address": "Av. Nestor Gambeta Km.13.5 – Callao.",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20254053822",
    "name": "PRODUCTOS DE ACERO CASSADO SA PRODAC SA",
    "address": "AV. NESTOR GAMBETA NRO. 6429",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20524538793",
    "name": "DSI UNDERGROUND PERU S.A.C",
    "address": "AV. NESTOR GAMBETTA NRO. 458 URB. INDUSTRIAL LA CHALACA (A 2 CUADRAS DEL OVALO CENTENARIO)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20521679574",
    "name": "LINEA PLASTICA PERU S.A.",
    "address": "AV. NÉSTOR GAMBETTA NRO. 9528 NÉSTOR GAMBETTA",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20515302761",
    "name": "MECANICOS DEL PLASTICO S.A.C.",
    "address": "AV. NICOLAS AYLLON 2480",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20544903994",
    "name": "GRUPO CRJ SERVICES S.A.C.",
    "address": "AV. NICOLAS DE PIEROLA NRO. 390 FND. LA ESTRELLA (COSTADO DE REVISIONES TECNICAS LIDERCOM)",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20606124792",
    "name": "SOLUCIONES INTEGRALES CBC TRUCKS & PARTS S.A.C.",
    "address": "Av. Nicolas de Pierola Nro. 390 Fnd. la Estrella (Costado de Revisiones Tecnicas Lidercom)",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20557635930",
    "name": "HPI MANUFACTURING SAC",
    "address": "AV. OMICRON NRO. 672",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "EMP45737180",
    "name": "TAYPE SALCEDO, JHONATAN GREGORIO",
    "address": "AV. OSCAR R BENAVIDES 5071",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C44954399",
    "name": "JACINTO COCCA, CRISTHIAN OMAR",
    "address": "Av. Óscar R. Benavides 5071, Callao 07006",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20605289348",
    "name": "STEEL ENGIL S.A.C.",
    "address": "AV. OSCAR R. BENAVIDES NRO. 5328 URB. URB. SAN JOAQUIN",
    "district": "BELLAVISTA",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20101386717",
    "name": "INGENIEROS & TECNICOS EJECUTORES S A",
    "address": "AV. OSCAR R. BENAVIDES NRO. 5393 URB. PARQUE INDUST. DEL CALLAO",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20601345910",
    "name": "HYDEXCORP S.A.C.",
    "address": "AV. PACHACUTEC MZA. 7 LOTE. 2 Z.I. PARQUE INDUSTRIAL (PARCELA 1 A 2 CUADRAS DE SENATI)",
    "district": "VILLA EL SALVADOR",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20200162723",
    "name": "ELECTROMECANICA EL DETALLE SRL",
    "address": "AV. PACHACUTEC MZA. G1 LOTE. 5-2 PRQIND DE VILLA EL SALVAD (FRENTE AL COLEGIO MARIA MILAGROSA)",
    "district": "VILLA EL SALVADOR",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20302241598",
    "name": "KOMATSU-MITSUI MAQUINARIAS PERU S.A.",
    "address": "Av. Panamericana Sur Lote N1 Lateral F-14, Ctra. Panamericana Sur",
    "district": "LA JOYA",
    "province": "AREQUIPA",
    "department": "AREQUIPA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20420187085",
    "name": "ELECTRO CAUTI SOCIEDAD ANONIMA",
    "address": "AV. PERU NRO. 2596 (ENTRE AV.PERU Y AV.UNIVERSITARIA)",
    "district": "SAN MARTIN DE PORRES",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20538379302",
    "name": "ACEROS CHILCA S.A.C.",
    "address": "AV. PLACIDO JIMENEZ NRO. 1051 COO. LAS PIRAMIDES",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20606873311",
    "name": "METALURGICA IBEROAMERICANA GQ S.A.C",
    "address": "AV. PROLONGACION CENTENARIO 2230 EX FUNDO LA TABOADA",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20414063994",
    "name": "FAMITEC S.A.C.",
    "address": "AV. REPUBLICA ARGENTINA NRO. 3157",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20100712599",
    "name": "EPLI S.A.C.",
    "address": "AV. REPUBLICA DE ARGENTINA NRO. 1775 Z.I. ZONA INDUSTRIAL (1773-1775)",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20601245508",
    "name": "H & R PROYECTOS E INGENIERIA S.R.L.",
    "address": "AV. REPUBLICA DEL PERU ZN H MZA. 12 LOTE. 4 URB. SEMIRURAL PACHACUTEC",
    "district": "CERRO COLORADO",
    "province": "AREQUIPA",
    "department": "AREQUIPA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20607248169",
    "name": "ACEROS FAEM & INGENIEROS S.A.C.",
    "address": "AV. RIVA AGUERO NRO. 065",
    "district": "EL AGUSTINO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20601570972",
    "name": "ENGINEERING AND PROJECTS CONSULTORIA SUMINISTROS FABRICACION Y MONTAJE S.A.C.",
    "address": "AV. SALAVERRY NRO. G71 (ALTURA CLINICA PULSO)",
    "district": "PARIÑAS",
    "province": "TALARA",
    "department": "PIURA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20522630854",
    "name": "METALSTEEL S.A.C.",
    "address": "AV. SAMUEL ALCAZAR NRO. 100 DPTO. 805 CND. C.R.CONDOMINIO RIMAC ALCAZAR (EDIFICIO 21)",
    "district": "RIMAC",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20106540684",
    "name": "MERCURIO INDUSTRIA Y COMERCIO SAC",
    "address": "AV. SAN MARTIN NRO. 501 URB. CANTO GRANDE",
    "district": "SAN JUAN DE LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20100257964",
    "name": "CARBONWATT S.A.C.",
    "address": "AV. SAN PEDRO NRO. S/N URB. SAN VICENTE (EX PARCELA B-65 SUB LOTE B)",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20502253302",
    "name": "STAFF REPRESENTACIONES S.A.",
    "address": "Av. Santa Cecilia No340 Urb.Insdustrial La Aurora",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20563751046",
    "name": "U-PERU LIVING CONDITIONS S.A.C.",
    "address": "AV. SANTA MARIA NRO. 110 URB. CHACARILLA SANTA CRUZ EL ALAMO",
    "district": "MIRAFLORES",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20611444941",
    "name": "CONSORCIO UPLC-ECJ-AQP",
    "address": "AV. SANTA MARIA NRO. 110 URB. CHACARILLA SANTA CRUZ EL ALAMO (EDIFICIO CMS GRAU)",
    "district": "MIRAFLORES",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20402885549",
    "name": "EMPRESA SIDERURGICA DEL PERU S.A.A.",
    "address": "AV. SANTIAG ANTUNEZ DE MAYOLO NRO. S/N Z.I. ZONA INDUSTRIAL",
    "district": "CHIMBOTE",
    "province": "SANTA",
    "department": "ANCASH",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20538728757",
    "name": "FUNDICION CHILCA S.A.",
    "address": "AV. SANTO DOMINGO DE LOS OLLE NRO. S/N (STO DOMINGO DE LOS OLLEROS PAN.SUR KM 69)",
    "district": "CHILCA",
    "province": "CAÑETE",
    "department": "LIMA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20101636411",
    "name": "RADIADORES FORTALEZA S.A.",
    "address": "AV. SEPARADORA INDUSTRIAL NRO. 1555 URB. INDUSTRIAL SAN FRANCISCO",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20603655461",
    "name": "REPRESENTACIONES Y DISTRIBUCIONES PUNTO AZUL E.I.R.L.",
    "address": "AV. SUCRE MZA. J LOTE 8 HUANCARO",
    "district": "SANTIAGO",
    "province": "CUSCO",
    "department": "CUSCO",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C20602151931",
    "name": "PROYECTOS PERU N & L S.A.C.",
    "address": "AV. TACNA MZA. C8 LOTE. 01 (ESQUINA AV. TACNA Y AV. AYACUCHO)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20124280657",
    "name": "TECNICA INGENIEROS S.R.L",
    "address": "AV. TINGO MARIA NRO. 625 (PUENTE TINGO MARIA - FRENTE A SEDAPAL)",
    "district": "BREÑA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20607474703",
    "name": "MULTISERVICIOS E IMPORTACIONES ELECTROFERRETERA EMPRESA INDIVIDUAL DE RESPONSABILIDAD LIMITADA",
    "address": "AV. TRAPICHE NRO. 74 URB. TUNGASUCA (METROPOLITANO A74-6 2)",
    "district": "CARABAYLLO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20601630711",
    "name": "GROUP MAVED S.A.C.",
    "address": "AV. TUPAC AMARU NRO. 4638 ASC. QUIÑONEZ",
    "district": "INDEPENDENCIA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C20100037689",
    "name": "HOLCIM PERÚ AGREGADOS S.A.",
    "address": "AV. UNIVERSITARIA NORTE NRO. 5140 URB. LOTIZACION INDUSTRIAL INFANTAS, TERCERA ETAPA",
    "district": "LOS OLIVOS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20155945860",
    "name": "PONTIFICIA UNIVERSIDAD CATOLICA DEL PERU",
    "address": "AV. UNIVERSITARIA NRO. 1801 URB. PANDO",
    "district": "SAN MIGUEL",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20260191765",
    "name": "FMREM S.R.L.",
    "address": "AV. UNO MZA. A LOTE. 5 URB. AEROINDUSTRIAL GAMBETTA (ALTURA CDRA 48 DE AV.NESTOR GAMBETTA)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20131609371",
    "name": "FACTORIA INDUSTRIAL S.A.C.",
    "address": "AV. VIA DE EVITAMIENTO SUR 1260",
    "district": "CAJAMARCA",
    "province": "CAJAMARCA",
    "department": "CAJAMARCA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20100176450",
    "name": "REPSOL YPF COMERCIAL DEL",
    "address": "AV. VICTOR A. BELAUNDE 147 301 C.C.CAMIN",
    "district": "",
    "province": "",
    "department": "",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20546301312",
    "name": "SICIM S.P.A. SUCURSAL DEL PERU",
    "address": "AV. VICTOR ANDRES BELAUNDE NRO. 214 INT. 301 (FRENTE AL CENTRO EMPRESARIAL CAMINO REAL)",
    "district": "SAN ISIDRO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20507462911",
    "name": "FACTORIA VIGO S.A.C.",
    "address": "AV. VICTOR REYNEL NRO. 300 URB. SAN FERNANDO (ENTRE AV UNIVERSITARIA Y DUEÑAS)",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20610081127",
    "name": "FERRETERIA INDUSTRIAL NYM S.A.C.",
    "address": "AV. VITAMIENTO MZA. A LOTE. 6 (ASOCIACION PARQUE AUTOMOTRIZ AMAVE)",
    "district": "CERRO COLORADO",
    "province": "AREQUIPA",
    "department": "AREQUIPA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20603023928",
    "name": "INTEGRACION & FLUIDOS S.A.C. - IFLU S.A.C.",
    "address": "AV.LAS TORRES 680 HUACHIPA",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20524263751",
    "name": "BRADKEN PERU S.A.C.",
    "address": "Avenida Maquinarias 2645",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20607198510",
    "name": "MARB SOLUTION SERVICIOS GENERALES S.A.C.",
    "address": "BL. K NRO. 29 URB. RAMÓN CASTILLA (PASANDO LA COMISARÍA RAMÓN CASTILLA)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20606444894",
    "name": "CONSORCIO MANTENIMIENTO DE GASODUCTOS DEL PERÚ - MGP",
    "address": "C.P. Kiteni Otr. Acopio S/N",
    "district": "ECHARATE",
    "province": "LA CONVENCION",
    "department": "CUSCO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20565975812",
    "name": "STEEL FORM S.A.C.",
    "address": "CA. CARLOS EIZAGUIRRE SEC. 5 LTE. 2 EX FUNDO OQUENDO (NESTOR GAMBETA KM 8.5)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20100356270",
    "name": "CUMBRA INGENIERIA S.A.",
    "address": "CAJAMARCA",
    "district": "CAJAMARCA",
    "province": "CAJAMARCA",
    "department": "CAJAMARCA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20379120181",
    "name": "TROY TRADING INTERNATIONAL S.A.",
    "address": "CAL JUAN MILLER NRO. 145 URB INDUSTRIAL",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20507453687",
    "name": "AGROEMPAQUES S.A.",
    "address": "CAL. CAPPA 268 URB. PARQ.DE LA IND.Y COM",
    "district": "BELLAVISTA",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20543725821",
    "name": "DISTRIBUIDORA CUMMINS PERU S.A.C",
    "address": "CAL. DEAN VALDIVIA NRO. 148 (OFICINA 130",
    "district": "SAN ISIDRO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20100247497",
    "name": "MODEPSA S.A.C.",
    "address": "CAL. DELTA NRO. 185 URB. PQUE INTERN.IND",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20501701956",
    "name": "METAX INDUSTRIA Y COMERCIO S.A.C.",
    "address": "CAL. LOS TULIPANES S/N - URB. HUERTOS DE SANTA GENOVEVA",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20503801575",
    "name": "RECTIFICACIONES Y FABRICACIONES MECANICAS BUDGE SOCIEDAD ANONIMA CERRADA - R.BUDGE S.A.C.",
    "address": "CAL. SIGMA 131 PARQUE DE LA INDUSTRIA",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20606854821",
    "name": "SMART METAL S.A.C.",
    "address": "CAL.01 MZA. G1 LOTE. 11 APV. LOS CLAVELES",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20278966004",
    "name": "PESQUERA CENTINELA SOCIEDAD ANONIMA CERRADA",
    "address": "CAL.03 NRO. 264 (SECC. GRAN TRAPECIO)",
    "district": "CHIMBOTE",
    "province": "SANTA",
    "department": "ANCASH",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20100063761",
    "name": "FUNDICION CENTRAL SA",
    "address": "CAL.1 MZA. C LOTE. 10 URB. SANTA RAQUEL II ETAPA (ESPALDA DEL COLEGIO PARTICULAR LA MERCED) LIMA",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20565430824",
    "name": "V Y P MINING S.A.C.",
    "address": "CAL.1 MZA. N LOTE. 3 ASC. CAMPO SOL CARAPONGO",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20511199086",
    "name": "JSC EQUIPOS MINEROS S.A.",
    "address": "CAL.14 MZA. J LOTE. 01 APV. COMPR. DE TERR. DE CAMPOY (COSTADO DE ESCUELA INCIAL PADRE CARLOS)",
    "district": "SAN JUAN DE LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20127171212",
    "name": "SUMINISTROS FERMAR S.A.C.",
    "address": "CAL.2 MZA. N LOTE. 3-4 COO. LAS VERTIENTES (CRUCE AV EL SOL CON PANAMERIC SUR KM 19)",
    "district": "VILLA EL SALVADOR",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20100653487",
    "name": "FUNDICION FERROSA SOCIEDAD ANONIMA CERRADA",
    "address": "CAL.2MZA. B LOTE. 5 URB. HUERTO SANTA LUCIA (ALT. CDRA 19 N. AYLLON)",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20508969512",
    "name": "TAMA INGENIEROS SAC",
    "address": "CAL.3 MZA. B LOTE. 1 URB. BARBADILLO (PERPENDICULAR A AV. MARCOS PUENTE LLANOS)",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20100245362",
    "name": "FABRICACION DE REPUESTOS S A",
    "address": "CAL.3MZA. B LOTE. 4 URB. IND.GRIMANESA (ALT.CDR.15 ELMER FAUCETT)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20101322824",
    "name": "SERVICIOS MINEROS S A",
    "address": "CAL.4 MZA. C LOTE. 6 LA GRIMANEZA (ALT.GRIFO REPSOL-2 CDRAS.ANTES D AEROPUE)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20122545637",
    "name": "CONSTRUCCIONES METALICAS Y MONTAJE ABG S.R.L.",
    "address": "CAL.4MZA. D LOTE. 1 URB. GRIMANESA",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20518472535",
    "name": "FAMOSE S.A.C.",
    "address": "CAL.9 MZA. Q LOTE. 8 URB. SANTA RAQUELITA (ESPALDA DEL COLEGIO LA MERCED)",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20602257135",
    "name": "INCAD SERVICE E.I.R.L.",
    "address": "CAL.ADOLFO VIERA NRO. 1099 INT. 601 URB. SAN JUAN ZN. C",
    "district": "SAN JUAN DE MIRAFLORES",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20549537040",
    "name": "AXIS INGENIERIA Y PROYECTOS S.A.C.",
    "address": "CAL.ALFEREZ F. RICARDO HERRERA NRO. 1078 URB. LIMA INDUSTRIAL",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20547318847",
    "name": "SOLTEK INDUSTRIA Y COMERCIO S.A.C.",
    "address": "CAL.AUSTRIA NRO. 1243 URB. CHACRA RIOS NORTE",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20600630033",
    "name": "ALBER PROYECTOS EN GENERAL S.A.C.",
    "address": "CAL.BRUSELAS MZA. B17 LOTE. 16 ASC. TRABAJ.CIA.PERUANA DE VAPORES-CPV (COSTADO UNIV. VILLAREAL)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20512017526",
    "name": "FIEMSA SAC",
    "address": "CAL.CALLE 3 MZA. A LOTE. 6B ASC. BARBADILLO (ALTURA DE LA DINOES)",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20100346631",
    "name": "TOYO SERVICE S.A.",
    "address": "CAL.CARLOS GONZALES NRO. 232 URB. MARANGA 7MA ET. (ALT. CUADRA 26 AV. LA MARINA) LIMA",
    "district": "SAN MIGUEL",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20613734482",
    "name": "FERRMUT S.A.C.",
    "address": "CAL.CRUZ DEL SUR NRO. 318 COO. SOL DE VITARTE SC. G",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20516927306",
    "name": "FABRICACIONES INDUSTRIALES GQ E.I.R.L.",
    "address": "CAL.D MZA. I LOTE. 6-A URB. NIEVERIA PRIMERA ETAPA (3ERA ENTRADA - AV CAJAMARQUILLA)",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20606704004",
    "name": "AGROEXPORTADORA ANDINA DEL PERU S.A.C.",
    "address": "CAL.DE LA ROSA NRO. 362 URB. ANDRES RAZURI (PARALELA A LA AV. VALLEJO)",
    "district": "TRUJILLO",
    "province": "TRUJILLO",
    "department": "LA LIBERTAD",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20600137230",
    "name": "METALMECANICA IWE S.A.C.",
    "address": "CAL.EDWIN WHITE NRO. 140 URB. INDUSTRIAL LA CHALACA",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20101387101",
    "name": "CIME INGENIEROS S R L",
    "address": "CAL.GAMMA NRO. 180 URB. PQUE INT.IND. Y COM.CAL.GAMMA NRO. 180 URB. PQUE INT.IND. Y COM.",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20135222438",
    "name": "SERVICIOS TAKEUCHI HNOS S.A.C.",
    "address": "CAL.GUILLERMO RONALD NRO. 420 Z.I. IND LA CHALACA",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20606044403",
    "name": "DREMINP S.A.C.",
    "address": "CAL.HUARAZ MZA. 2T LOTE. 13 P.J. DULANTO",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20550661595",
    "name": "INSPECDAC S.A.C.",
    "address": "CAL.JOSE SANTOS CHOCANO NRO. 167 URB. SAN JOAQUIN (ALT. PTA. 8 UNMSM)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20615477932",
    "name": "GRUPO RACSO INGENIERIA & CONFIABILIDAD S.A.C.",
    "address": "CAL.LAS CIRGUELAS NRO. SN SEC. LA COLINA",
    "district": "JAEN",
    "province": "JAEN",
    "department": "CAJAMARCA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20384121838",
    "name": "PROVEJEC S.A.C.",
    "address": "CAL.LAS MIMOSAS MZA. G1 LOTE. 34 URB. EL CLUB LA CAPITANA II ET (SANTA MARIA DE HUACHIPA)",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20611144602",
    "name": "DISTRIBUCIONES Y SERVICIOS P & S E.I.R.L.",
    "address": "CAL.LIMA NRO. 737 URB. CERCADO (FRENTE AL MERCADO LA UNION)",
    "district": "NASCA",
    "province": "NAZCA",
    "department": "ICA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20606870451",
    "name": "INDUSTRIAS METALICAS MALUQUISH SOCIEDAD ANONIMA CERRADA",
    "address": "CAL.LOS BRILLANTES MZA. B LOTE. 30-C URB. LA CAPITANA DE HUACHIPA CHOSICA LIMA",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20600553268",
    "name": "OPTIMUS EQUIPMENT S.A.C.",
    "address": "CAL.LOS BRILLANTES MZA. B LOTE. 30F URB. LA CAPITANA HUACHIPA",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20550875048",
    "name": "TECNICAS INDUSTRIALES DE MECANIZADO SOCIEDAD ANONIMA CERRADA - TECIMEC S.A.C.",
    "address": "CAL.LOS DURAZNOS NRO. 620 URB. CANTO GRANDE LIMA",
    "district": "SAN JUAN DE LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20218845615",
    "name": "ENERGOTEC SAC",
    "address": "CAL.LOS PLASTICOS NRO. 204 URB. VULCANO",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20525132278",
    "name": "VERKEN S.A.C",
    "address": "CAL.LOS PLASTICOS NRO. 255 URB. VULCANO",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20100036101",
    "name": "VOESTALPINE HIGH PERFORMANCE METALS DEL PERU SOCIEDAD ANONIMA",
    "address": "CAL.LUIS CASTRO RONCEROS NRO. 777 INT. 3",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20100307902",
    "name": "RESEMIN S.A.",
    "address": "CAL.LUIS GALVANI NRO. 356 URB. LOT.INDUSTRIAL SANTA ROSA",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20613825569",
    "name": "SERVICIOS INDUSTRIALES DE LA AMAZONIA ANFRA S.R.L.",
    "address": "CAL.MADRID MZA. G LOTE. 9 LORETO",
    "district": "SAN JUAN BAUTISTA",
    "province": "MAYNAS",
    "department": "LORETO",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20101394574",
    "name": "SERV Y REP DE MOTORES DIESEL CALLAO SRL",
    "address": "CAL.MANUEL ARISPE NRO. 323 Z.I. LA CHALACA (A UNA CUADRA DEL OVALO CENTENARIO)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20602963587",
    "name": "2RM S.A.C.",
    "address": "CAL.MANUEL CAL.MANUEL A. ODRIA NRO. 268 URB. 27 DE ABRIL",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20614770903",
    "name": "TIMACO S.A.C.",
    "address": "CAL.MARIANO MELGAR MZA. C1 LOTE. 29 A.H. SAN CAMILO",
    "district": "VILLA MARIA DEL TRIUNFO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20455996393",
    "name": "SIOM PERU S.A.C.",
    "address": "CAL.MARISCAL LA MAR NRO. 219 (X)",
    "district": "SAN LUIS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20543244300",
    "name": "COSCO SHIPPING PORTS CHANCAY PERU S.A.",
    "address": "CAL.MARITIMO NRO. 102",
    "district": "",
    "province": "HUARAL",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20135303195",
    "name": "HELICES CABALLERO S.A.C.",
    "address": "CAL.MIGUEL CAPURRO NRO. 124",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20602176992",
    "name": "FERRETERIA INDUSTRIAL & SERVICIOS ESPECIALIZADOS EMPRESA INDIVIDUAL DE RESPONSABILIDAD LIMITADA",
    "address": "CAL.NICOLAS CAMACHO NRO. 141 URB. LAS BRISAS (2DO PISO)",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C20100014808",
    "name": "FUNDICION VENTANILLA S A",
    "address": "CAL.NUEVE NRO. 222 URB. IND. OQUENDO (ALT. CDRA 70 AV NESTOR GAMBETTA)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20603984138",
    "name": "AJUSTE INDUSTRIAL S.A.C.",
    "address": "CAL.OMICRON NRO. 340 INT. 348 (348 PARQUE INTERN.DE LA IND Y COMERCIO)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20100406129",
    "name": "INDUSTRIAS MENDOZA SRL",
    "address": "CAL.OMICRON NRO. 340 URB. PARQUE INTER DE IND Y COM (348 PARQUE. INTERN.DE IND Y COMERCIO)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20605942122",
    "name": "METALMECANICA GENERAL S.A.C.",
    "address": "CAL.OMICRON NRO. 460",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20523202678",
    "name": "CLAVE 7 SISTEMAS S.A.C.",
    "address": "CAL.PARCELA UNO DEL EX FUNDO CARAPONGO MZA. M LOTE. 4-A (AV TULIPANES)",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20517520072",
    "name": "LAMPERT WELDING S.A.C.",
    "address": "CAL.PRIMERA NRO. 181 (ALT CDRA 4 DE LA AV.ARGENTINA)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20100249511",
    "name": "FUNDICIONES ESPECIALES S.",
    "address": "CAL.PUNTA PARINAS  172",
    "district": "PARIÑAS",
    "province": "TALARA",
    "department": "PIURA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20612404411",
    "name": "SERVICIOS & MANTENIMIENTO EN PROCESOS INDUSTRIALES S.A.C.",
    "address": "CAL.ROSA SILVESTRE NRO. 12 APV. VILLA SANTA ANITA",
    "district": "SANTA ANITA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20101300341",
    "name": "ALIANZA METALURGICA S.A.",
    "address": "CAL.SAN ENRIQUE NRO. 911 URB. AZCARRUNZ",
    "district": "SAN JUAN DE LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20545781485",
    "name": "GRUPO BAX S.A.C.",
    "address": "CAL.SAN FRANCISCO NRO. 451 URB. PISCO CERCADO",
    "district": "PISCO",
    "province": "PISCO",
    "department": "ICA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20520931121",
    "name": "STEEL JRV S.A.C.",
    "address": "CAL.SANTA ANA LOTE. 95 FND. PARCELA (COSTADO DEL COLEGIO NOGUCHI)",
    "district": "COMAS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20101587968",
    "name": "MANTENIMIENTO-SERVICIOS SAC-INGENIEROS",
    "address": "CAL.SANTA FRANCISCA ROMANA 921 URB.PANDO",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20511678723",
    "name": "RADIADORES ARNAO INDUSTRIAL S.A.C",
    "address": "CAL.SANTA LUCIA NRO. 129 URB. INDUSTRIAL LA AURORA",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20392839560",
    "name": "STEEL SUPPLY PARTES Y SERVICIOS S.A.C.",
    "address": "CAL.SANTA MERCEDES MZA. S-1 LOTE. 17A URB. VILLA MARINA (ALT CURVA DE CHORRILLOS)",
    "district": "CHORRILLOS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20100276322",
    "name": "EMPRESA METAL MECANICA S.A EMEMSA",
    "address": "CAL.SECCIÓN 08 NRO. S/N. URB. LAS PRADERAS DE LURIN (ALT. KM. 40 PANAMERICA SUR - PTE. ARICA)",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20524895391",
    "name": "SOCIEDAD MINERA DE RESPONSABILIDAD LIMITADA CAMILA 2008",
    "address": "CAL.TARATA MEZZANINE NRO. 160 (CRUCE DE CAL.TARATA Y AV. JOSE LARCO)",
    "district": "MIRAFLORES",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20523779193",
    "name": "SERGEMI CONTRATISTAS S.A.C.",
    "address": "CAL.VALLADOLID NRO. 225 URB. MAYORAZGO",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20504638422",
    "name": "TERMODINAMICA S.A.",
    "address": "CAL.VICTOR REYNEL NRO. 1045 URB. INDUSTRIAL CONDE",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20601961009",
    "name": "APTIM PERU S.A.C.",
    "address": "CALLE 2 MZA. A1 LT 2  URB. LAS VERTIENTES DE LURIN",
    "district": "VILLA EL SALVADOR",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20207522032",
    "name": "INVERSIONES OCHOA HNOS S.A.C.",
    "address": "Calle 6 mz H lt. 03 area industrial  III PACHACUTEC",
    "district": "VENTANILLA",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20207844072",
    "name": "MARINE CONSULTANTS S.A.C.",
    "address": "Calle German Schreiber Gulsmanco, 282",
    "district": "SAN ISIDRO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20100457629",
    "name": "ISCO TRANSPORTE SOCIEDAD ANONIMA CERRADA",
    "address": "calle los alisos seccion 1b-parcela 3 mz a lote 10-ex fundo oquendo.",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20100108292",
    "name": "SOBREANDES S.A.C.",
    "address": "CALLE LOS LAURELES S/N LOTE 22A2 INTERIOR BCI",
    "district": "SAN ISIDRO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20522116115",
    "name": "MULTISERVICIOS BALDARRAGO S.A.C.",
    "address": "CALLE LOS ROBLES MZ I LOTE 111A, URB LA CAPITANA LURIGANCHO HUACHIOA",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20506912921",
    "name": "HYDROMAQ S.A.C.",
    "address": "CALLE OMICRON 487- CALLAO",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20221259581",
    "name": "TECNOMIN DATA S.A.C.",
    "address": "calle omicron 625 ( entre universitaria y colonial )  a espaldas de metro",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20501463087",
    "name": "TALLERES LAMPERT S.A.C.",
    "address": "CALLE PRIMERA N° 181 URB. CHACARITAS - CALLAO, REF. ALT. CDRA 4 AV. ARGENTINA",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20101206247",
    "name": "TRANSFORMACIONES METAL MECANICAS S A",
    "address": "Calle Refinería, cuadra 4, MZ. M1 LOTE 3, Parque Industrial de Ancón,",
    "district": "ANCON",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20508009977",
    "name": "OPERACIONES SEPROCAL S.A.C.",
    "address": "CALLE SAN LUIS MZ C LOTE 2 URB SANTA MARTHA",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20507024051",
    "name": "EMPRESA DE GENERACION HUALLAGA SOCIEDAD ANONIMA",
    "address": "CAM.CENTRAL HIDRO. CHAGLLA NRO. S/N C.C. DE PILLAO (ALT.DE SUB ESTAC. DE LA CASA DE MAQUINA)",
    "district": "SAN PABLO DE PILLAO",
    "province": "HUANUCO",
    "department": "HUANUCO",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20163898200",
    "name": "EMPRESA AGROINDUSTRIAL POMALCA S.A.A.",
    "address": "CAR. CHICLAYO A CHONGOYAP NRO. KM07",
    "district": "CHICLAYO",
    "province": "CHICLAYO",
    "department": "LAMBAYEQUE",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20508596732",
    "name": "RMB SATECI SAC",
    "address": "Car. Panamericana Sur Km. 19.5 Fnd. Zona 1 Fundo Villa (por el",
    "district": "VILLA EL SALVADOR",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20550144001",
    "name": "TAMOIN PERU S.A.C.",
    "address": "CAR. PARACAS PLANTA DE FRACCIONAMIENTO KM. 14.5",
    "district": "PISCO",
    "province": "PISCO",
    "department": "ICA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20259829594",
    "name": "REFINERIA LA PAMPILLA S.A",
    "address": "CAR. VENTANILLA  KM.25",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20329921531",
    "name": "MASTER DRILLING PERU S.A.",
    "address": "CAR.ANTIGUA PANAMERICANA SUR KM 17 MZA. B LOTE. 13-A URB. LA CONCORDIA (SUB LOTE 13-A Y 13-B)",
    "district": "VILLA EL SALVADOR",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20417926632",
    "name": "MOTORES DIESEL ANDINOS S.A.- MODASA",
    "address": "CAR.ANTIGUA PANAMERICANA SUR NRO. - KM. 38.2LOTE. 3 FND. LAS SALINAS",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20489174023",
    "name": "CEMENTOS SELVA S.A.",
    "address": "CAR.FERNANDO BELAUNDE TERRY KM. 468",
    "district": "ELIAS SOPLIN VARGAS",
    "province": "RIOJA",
    "department": "SAN MARTIN",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20493508645",
    "name": "HONDA SELVA DEL PERU S.A.",
    "address": "CAR.IQUITOS NAUTA KM. 5.5 CARRETERA IQUITOS NAUTA (JUNTO AL GRIFO QUISTOCOCHA)",
    "district": "SAN JUAN BAUTISTA",
    "province": "MAYNAS",
    "department": "LORETO",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20397680038",
    "name": "GREEN PERU S.A",
    "address": "CAR.PANAMERICANA NORTE KM. 542 SECTOR CHAVIMOCHIC (CARRETERA PANAMERICANA NORTE KM 542.8)",
    "district": "SALAVERRY",
    "province": "TRUJILLO",
    "department": "LA LIBERTAD",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20132108294",
    "name": "FABRICACIONES METALICAS CARRANZA S.A.C.",
    "address": "CAR.PANAMERICANA NORTE KM. 561 Z.I. PQUE.INDUSTRIAL SUR (JUNTO ALPUENTE MOCHE)",
    "district": "MOCHE",
    "province": "TRUJILLO",
    "department": "LA LIBERTAD",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20387418882",
    "name": "E Y C METALIKAS SOCIEDAD ANONIMA CERRADA",
    "address": "CAR.PANAMERICANA SUR KM 46 MZA. . LOTE. 78 GRU. X, LOTIZACIÓN SAN BARTOLO (PARCELA LADO ESTE LT.78,8",
    "district": "PUNTA NEGRA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20370146994",
    "name": "CORPORACION ACEROS AREQUIPA S.A.",
    "address": "CAR.PANAMERICANA SUR NRO. 241 PANAMERICANA SUR",
    "district": "PISCO",
    "province": "PISCO",
    "department": "ICA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20545781728",
    "name": "BAX S.A.C.",
    "address": "CAR.PANAMERICANA SUR NRO. 241 PANAMERICANA SUR",
    "district": "PARACAS",
    "province": "PISCO",
    "department": "ICA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20337682066",
    "name": "INDUSTRIAS DEL ZINC SA",
    "address": "CARLOS EIZAGUIRRE SEC 5 LTE. 2-EX FUNDO OQUENDO(GAMBETA KM 8.5)-CALLAO",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20101400990",
    "name": "MANUFACTURAS INDUSTRIALES MENDOZA S.A.",
    "address": "CARLOS EYZAGUIRRE SECCION 5 LT 02  EX. FUNDO OQUENDO",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C10444623646",
    "name": "ENEQUE MENDOZA ERICK JHONATHAN",
    "address": "Carretera Panamericana Sur Km 21.5, Lote 3-a, Urb. San Marino, Villa El Salvador",
    "district": "VILLA EL SALVADOR",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20609474271",
    "name": "ELECTROMECANICA SOLUTIONS CRP S.A.C.",
    "address": "CHICLAYO",
    "district": "CHICLAYO",
    "province": "CHICLAYO",
    "department": "LAMBAYEQUE",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20613107259",
    "name": "INDUSTRIA MECANICA PERUANOS S.A.C.",
    "address": "CHILCA",
    "district": "CHILCA",
    "province": "CAÑETE",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20262478964",
    "name": "METSO PERU S.A.",
    "address": "Complejo Megacentro Industriales del Sur - Cruce Maria Tesoro",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C10740705313",
    "name": "CARRERA ESCAJADILLO OSCAR JESUS",
    "address": "CRUCE PISCO",
    "district": "PISCO",
    "province": "PISCO",
    "department": "ICA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20534984856",
    "name": "SERVICIOS INTEGRALES PARAKAS S.A.C.",
    "address": "CRUCE PISCO",
    "district": "PISCO",
    "province": "PISCO",
    "department": "ICA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20613589288",
    "name": "KAMEC S.A.C.",
    "address": "CRUCE PISCO",
    "district": "PISCO",
    "province": "PISCO",
    "department": "ICA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20601517796",
    "name": "EMERSON HT COMPANY E.I.R.L.",
    "address": "Humano Nuevo Lurin Km 40 II Etapa Mz 16 Lt 21",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20602030891",
    "name": "SUMGEN INDUSTRIAL E.I.R.L.",
    "address": "JR. 28 DE JULIO MZA. 10 LOTE. 13 A.H. NUEVO LURIN (SUBLOTE SECCION 3 PDERO EXPLOSIVOS KM 40)",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20613304712",
    "name": "METAL Y PRODUCTOS INDUSTRIALES E.I.R.L.",
    "address": "JR. 28 DE JULIO MZA. 10 LOTE. 13 A.H. NUEVO LURIN (SUBLOTE SECCION 3 PDERO EXPLOSIVOS KM 40)",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20610999043",
    "name": "TESTING ENGINEERING AND QUALITY ASUREMENT E.I.R.L.",
    "address": "Jr. Antonio Ketín Vidal Mz M1 lote 16, Urb. Honor y Lealtad",
    "district": "SANTIAGO DE SURCO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20606257091",
    "name": "METAL WELD SERVICES EIRL",
    "address": "JR. ANTONIO PORTUGAL NRO. 1016 URB. UNIVERSAL ET. TRES (MUNICIPALIDAD DE SANTA ANITA)",
    "district": "SANTA ANITA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20610506284",
    "name": "REMAN CENTER PERU S.A.C.",
    "address": "JR. CAJAMARCA NRO. 3920",
    "district": "SAN MARTIN DE PORRES",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20100080932",
    "name": "YOHERSA YOSHIMOTO HERMANOS S.A.C.",
    "address": "JR. CAJAMARQUILLA NRO. 1351 URB. ZARATE (ALTURA DE CDRA.13 DE LA AV.,GRAN CHIMU)",
    "district": "SAN JUAN DE LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20100172039",
    "name": "EMER S.A.C",
    "address": "JR. CAJAMARQUILLA NRO. 1372 URB. ZARATE",
    "district": "SAN JUAN DE LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20610769552",
    "name": "REMOLQUES CPR S.A.",
    "address": "JR. CAPITAN ELIAS AGUIRRE NRO. 214 URB. BELLAVISTA",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C10179357807",
    "name": "LOPEZ AVALOS, EFRAIN CIRILO",
    "address": "JR. CASMA NRO. 551 P.J. MIRAMAR ALTO - TERMINAL OLAYA",
    "district": "CHIMBOTE",
    "province": "SANTA",
    "department": "ANCASH",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C20537235439",
    "name": "ARMETAL INGENIEROS SAC",
    "address": "JR. COMANDANTE ESPINAR NRO. 484",
    "district": "BELLAVISTA",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20601450969",
    "name": "MULTISERVICIOS INDUSTRIALES OS10 E.I.R.L.",
    "address": "JR. DOMINGO PONTE 1084 MAGDALENA DEL MAR",
    "district": "MAGDALENA DEL MAR",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20610833722",
    "name": "PROYECTOS PRODUCTOS SOLUCIONES SAC",
    "address": "Jr. El Chaco 1540 - San Martin de Porres - Altura de Cdra . 15 Av. Perú",
    "district": "SAN MARTIN DE PORRES",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20560082259",
    "name": "INGENIERIA CRL S.A.C.",
    "address": "JR. ESTETE NRO. 454 PUEBLO HUAMACHUCO",
    "district": "HUAMACHUCO",
    "province": "SANCHEZ CARRION",
    "department": "LA LIBERTAD",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20601149631",
    "name": "FRESOMAC S.A.C.",
    "address": "JR. JOSE DE LA MAR MZA. H LOTE. 3-3A SEC. RUSTICO SAN EUGENIO",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20602579175",
    "name": "JOAEXA GROUP E.I.R.L.",
    "address": "JR. LAMPA NRO. 1115 DPTO. 303 CERCADO DE LIMA",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C20446323572",
    "name": "FABRIC.Y REPAR.MULT.E INDUSTRIALES S.A.C",
    "address": "JR. LAS FABRICAS NRO. 163 URB. INDUSTRIAL SAN REMO (PARALELA A AV.MAQUINARIAS)",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20510171455",
    "name": "J.H. MOLD EIRL",
    "address": "JR. LAS SALVIAS MZA. H1 LOTE. 10 URB. SAN HILARION (ALT. PARAD. 11 DE LAS FLORES-DERECHA)",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C10418484352",
    "name": "VELASQUEZ CHAVARRI, EDGAR FERNANDO",
    "address": "Jr. Los Pensamientos 158 G-1-A Urb el Jardín",
    "district": "CAJAMARCA",
    "province": "CAJAMARCA",
    "department": "CAJAMARCA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20100426235",
    "name": "FUNDICION Y MAESTRANZA IND SRL",
    "address": "JR. LUIS CARRANZA NRO. 2250",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20544798830",
    "name": "CB METAL S.A.",
    "address": "JR. MANUEL ANGOSTO NRO. 980 URB. INDUSTRIAL CONDE (ALTURA CDA 24 AV. ARGENTINA)",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20100400511",
    "name": "AIRTEC S.A.",
    "address": "JR. MANUEL ARISPE NRO. 311 URB. LA CHALACA (A UNA CDRA. DE OVALO CENTENARIO)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20505188412",
    "name": "ENERWELD S.A.C.",
    "address": "JR. MANUEL TELLERIA VICUÑA NRO. 1115",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C20600961919",
    "name": "SOLDADURA Y DESGASTE E.I.R.L.",
    "address": "JR. MIGUEL SURICHAC NRO. 1989 INT. 1PIS",
    "district": "LOS OLIVOS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20123344279",
    "name": "BRIDAG E.I.R.LTDA.",
    "address": "JR. MONTEAGUDO NRO. 143 INT. A (ALT PALACIO DE JUSTICIA DEL CALLAO)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20432348114",
    "name": "FERROCARRIL CENTRAL ANDINO S.A.",
    "address": "JR. SANCHO DE RIVERO NRO. 1026 OTROS (PLAZUELA MONSERRATE)",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20610783407",
    "name": "QUALITY TECH ANP E.I.R.L.",
    "address": "JR. SANTA CARMELA NRO. 278 URB. PALAO ET. DOS (278-A)",
    "district": "SAN MARTIN DE PORRES",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20513192224",
    "name": "B Y V IESEMIN S.A.C.",
    "address": "JR. SATURNO NRO. 102 URB. SOL DE ORO",
    "district": "LOS OLIVOS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20543011976",
    "name": "TREN URBANO DE LIMA S.A.",
    "address": "Jr. Solidaridad Cdra. 8 S/N - Parque Industrial Villa El Salvador.",
    "district": "VILLA EL SALVADOR",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20100712327",
    "name": "MS TALLER MECANICA FINA S A",
    "address": "JR. TARAPOTO NRO. 1175",
    "district": "BREÑA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20607756946",
    "name": "ARANDA WELDING S.A.C.",
    "address": "JR. TAYACAJA NRO. 699 CERCADO DE LIMA",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C20522262103",
    "name": "M Y F INDUSTRIA MANUFACTURAS Y FABRICACION PARA LA INDUSTRIA S.A.C.",
    "address": "JR. UNION MZA. 76 LOTE. 06 (ALT. KM.15 AV.NESTOR GAMBETTA)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20474948006",
    "name": "MAESTRANZA DIESEL S.A.C",
    "address": "JR. VICTOR A.BELAUNDE 901,",
    "district": "CARMEN DE LA LEGUA REYNOSO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20551133436",
    "name": "MINING AND METALLURGICAL SERVICES EO S.A.C",
    "address": "KM. 36 MZA. J LOTE. 6-D AS.PEQ.PEC.LAS MAGNOLIAS (ASOC. PEQUEÑOS AGRICULTORES Y PECUARIOS)",
    "district": "PUENTE PIEDRA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20605432183",
    "name": "PRODIMIN S.A.C.",
    "address": "LA ENCALADA NRO. 1388 INT. 903 URB. LIMA POLO HUNT",
    "district": "SANTIAGO DE SURCO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20611308958",
    "name": "ACECOB S.A.C.",
    "address": "LAS ORQUÍDEAS DE OQUENDO 1RA ETAPA MZ. A LOTE 14",
    "district": "",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20332839200",
    "name": "FGA INGENIEROS SA",
    "address": "LOTE. 60 URB. CAJAMARQUILLA (PARCELA 60, CHOSICA)",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20424964990",
    "name": "CARTONES VILLA MARINA S.A.",
    "address": "LOTE. B FND. NIEVERIA (FRENTE A LA FABRICA FAME)",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20471744493",
    "name": "CALIZA CEMENTO INCA S.A.",
    "address": "LOTE. SL2C CAJAMARQUILLA",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20451586913",
    "name": "INKA TUBOS S.A.",
    "address": "LOTE. SL-A Z.I. TERRENO DE CULTIVO SECTOR PAMPA DE CAJAMARQUILLA (ALTURA PARADERO VISOS)",
    "district": "SAN JUAN DE LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20611047721",
    "name": "CONSORCIO CEMPROTEC S.A.C. - DOMINIONPERU SOLUCIONES Y SERVICIOS S.A.C.",
    "address": "MOLLENDO",
    "district": "MOLLENDO",
    "province": "ISLAY",
    "department": "AREQUIPA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20608919326",
    "name": "IPLA CONSULTORES GENERALES S.A.C.",
    "address": "Mz 58 de la Zona F de la parcelación rústica del Fundo Chacra Cerro",
    "district": "COMAS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20514038199",
    "name": "REMOLQUES TRAMONTANA S.A.",
    "address": "Mz A13 Lote 4. INDUSTRIAL DE HUACHIPA ESTE",
    "district": "SAN JUAN DE LURIGANCHO",
    "province": "",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C10212516207",
    "name": "SOVERO SEDANO ELENA ZORAIDA",
    "address": "Mz B Lt 17 Urb Los Dominicos 1ra Etapa",
    "district": "SAN MARTIN DE PORRES",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20454422504",
    "name": "OBIETTIVO LAVORO LOS ANDES SOCIEDAD ANONIMA CERRADA",
    "address": "MZ. A LT. 13 URB. LA CAPITANA BAJA AUTOPISTA RAMIRO PRIALE",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C10257814713",
    "name": "LLOCLLA FLORES RICHARD VICENTE",
    "address": "Mza 2F lote 17 Urb José Olaya",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20603440154",
    "name": "PROYECTOS Y REPARACIONES NAVALES JL S.A.C.",
    "address": "MZA. 10A LOTE. 9 P.J. 3 DE OCTUBRE (COSTADO GRANJA LINDA DE PPAO)",
    "district": "NUEVO CHIMBOTE",
    "province": "SANTA",
    "department": "ANCASH",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20607931519",
    "name": "EMP. EXSOL E.I.R.L.",
    "address": "MZA. 15 LOTE. 04 A.H. ALTO TRUJILLO BA. 3B (AV. 50 Y COLEGIO MARQUEZ DE TORRE TAGLE)",
    "district": "EL PORVENIR",
    "province": "TRUJILLO",
    "department": "LA LIBERTAD",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20612622923",
    "name": "JM GROUP SOLUTIONS S.A.C.",
    "address": "MZA. 15 LOTE. 13 A.H. 2DA ZONA BAYOVAR S.J.L (AL FRENTE DE LA COMISARIA BAYOVAR)",
    "district": "SAN JUAN DE LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20613389602",
    "name": "MAQUINARIAS Y SERVICIOS PRODUCTIVOS INDUSTRIALES S.A.C.",
    "address": "MZA. 30 LOTE. B OTR. PARCELA C",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20418664542",
    "name": "CEMPROTEC S.A.C.",
    "address": "MZA. A LOTE. 13 GRU. ASOC.AGROP.SUMAC PACHA (AUTOPISTA LIMA-PUCUSANA ALT.KM.37.2)",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20608783238",
    "name": "JF FABMETAL E.I.R.L.",
    "address": "MZA. A LOTE. 3 ASC. VIRGEN DE CHAUTE",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20608522264",
    "name": "R & E SOLUCIONES INDUSTRIALES S.A.C.",
    "address": "MZA. A11 LOTE. 41 OTR. ASOC.RES.LAS VEGAS LIMA",
    "district": "SANTA ANITA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20608845829",
    "name": "JACECORP S.A.C.",
    "address": "MZA. A7 LOTE. 18 URB. SANTA PAULA",
    "district": "PUENTE PIEDRA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20100247225",
    "name": "CONSTRUCCIONES A MAGGIOLO S A",
    "address": "MZA. AQ PARCELA RUSTICA (PARCELA RUSTICA 1 B)",
    "district": "VENTANILLA",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20492884686",
    "name": "SOUTH AMERICAN INSPECTION SERVICES PERU SAC",
    "address": "MZA. B LOTE. 04 URB. SUDAMERICA (INGRESO FRENTE COLEGIO VILLAREAL)",
    "district": "PARIÑAS",
    "province": "TALARA",
    "department": "PIURA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20289083775",
    "name": "BENITES MALPICA INGENIEROS SOCIEDAD ANONIMA CERRADA",
    "address": "MZA. B LOTE. 10 ASOCIACION SOLEDAD",
    "district": "PUENTE PIEDRA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20600121503",
    "name": "KAMPFER S.A.C.",
    "address": "MZA. B LOTE. 24 URB. CAMPIÑA DORADA",
    "district": "AREQUIPA",
    "province": "AREQUIPA",
    "department": "AREQUIPA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20613292048",
    "name": "KASE SERVICIOS E.I.R.L.",
    "address": "MZA. B LOTE. 4A URB. VILLA PALMERAS",
    "district": "CHORRILLOS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C20538154564",
    "name": "COMPAÑIA INDUSTRIAL DE CARROCERIAS S.A.C",
    "address": "MZA. B LOTE. 8-A A.V. SUMAQPACHA",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20532384088",
    "name": "HP & K INVERSIONES S.R.L.",
    "address": "MZA. C LOTE. 17 Z.I. PARQUE INDUSTRIAL RIO SECO",
    "district": "CERRO COLORADO",
    "province": "AREQUIPA",
    "department": "AREQUIPA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20516752581",
    "name": "M & R INDUSTRIAL SAC",
    "address": "MZA. D LOTE. 6 URB. PRO 1ERA ETAPA",
    "district": "",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20556578746",
    "name": "ZINSAC DEL PERU S.A.C.",
    "address": "MZA. D2 LOTE. 10 ASC. LOS JARDINES DE CHILLON",
    "district": "PUENTE PIEDRA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20563172879",
    "name": "CARROCERIAS YAURI E.I.R.L.",
    "address": "Mza. D2 Lote. 10 Asc. los Jardines de Chillon",
    "district": "PUENTE PIEDRA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20602712533",
    "name": "WELDCOR S.A.C.",
    "address": "MZA. E2 LOTE. 15 A.H. BOCANEGRA (CDRA. 44 PROLONG. AV. PERU)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C20602783490",
    "name": "PARTS & SERVICE GLOBAL MINING SOCIEDAD ANONIMA CERRADA - P & S GLOBAL MINING S.A.C.",
    "address": "MZA. F LOTE. 2 APV. TALLER HEROES DE LA BREÑA",
    "district": "CERRO COLORADO",
    "province": "AREQUIPA",
    "department": "",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20481650870",
    "name": "INGEMIN SERVICE S.A.C.",
    "address": "MZA. F1 LOTE. 6 C.P. ZAPALLAL (FRENTE GRIFO VIPUSA,EL PENDULO CAMPESTRE)",
    "district": "PUENTE PIEDRA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20557944053",
    "name": "CERTIFICATION MAINTENANCE & CONSTRUCTION JM S.A.C.- CM & C JM S.A.C",
    "address": "MZA. G LOTE. 6 APV. LOS PINOS DE SANTA ROSA",
    "district": "SAN MARTIN DE PORRES",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20565348907",
    "name": "MAKER COMPANY S.A.",
    "address": "MZA. H LOTE. 17 URB. LAS ORQUIDEAS II (A",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20354243777",
    "name": "FACTORIA BRUCE S.A.",
    "address": "MZA. H3 LOTE. 01 URB. PARQUE INDUSTRIAL (FRENTE A METALBUS, A ESPALDAS DE TRUTEX)",
    "district": "LA ESPERANZA",
    "province": "TRUJILLO",
    "department": "LA LIBERTAD",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20610179739",
    "name": "EYP SERVICIOS GENERALES E.I.R.L.",
    "address": "MZA. I LOTE. 42 RES. LAS TERRAZAS",
    "district": "PACOCHA",
    "province": "ILO",
    "department": "MOQUEGUA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20600448367",
    "name": "COMEDSA INGENIERIA Y CONSTRUCCION S.A.C.",
    "address": "MZA. I LOTE. 6 ASC. PEQ. AVIC. ZAPALLAL (GRANJA HEIDI)",
    "district": "PUENTE PIEDRA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20545361192",
    "name": "RC INGENIEROS E.I.R.L",
    "address": "MZA. J-2 LOTE. 28 URB. LOS PORTALES AEROPUERTO (ALT CDRA. 54 FAUCETT)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20556163376",
    "name": "GEEMCO PERU S.A.C.",
    "address": "MZA. K LOTE. 63 URB. LAS PRADERAS DE LURIN (MACROPOLIS)",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20100163471",
    "name": "JJC CONTRATISTAS GENERALES S.A.",
    "address": "MZA. K-1 LOTE. 1 COO. LAS VERTIENTES (ZONA AGRICOLA)",
    "district": "VILLA EL SALVADOR",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20605261621",
    "name": "SULLA COMPANY S.AC.",
    "address": "MZA. M' LOTE. 2 ASC. CIUDAD DE DIOS",
    "district": "YURA",
    "province": "AREQUIPA",
    "department": "AREQUIPA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20605044728",
    "name": "MINING PARTS SUPPLIES E.I.R.L.",
    "address": "MZA. O LOTE. 14 OTR. MIGUEL GRAU",
    "district": "CHACLACAYO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20505335148",
    "name": "WIESSE INDUSTRIAS Y COMERCIO S.A.C.",
    "address": "MZA. X LOTE. 13 ANX. 22 JICAMARCA (PORTON 2CDRA ARRIBA ASOC. POB EL CERCADO)",
    "district": "SAN ANTONIO",
    "province": "HUAROCHIRI",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20601326818",
    "name": "SERVINTEGRAL C & D E.I.R.L.",
    "address": "MZA. Z' LOTE. 12 A.H. LAS PALMERAS I ETAPA (FRENTE AL HOSPITAL DE SALUD MENTAL)",
    "district": "LA ESPERANZA",
    "province": "TRUJILLO",
    "department": "LA LIBERTAD",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20101462910",
    "name": "INDUSTRIA DE FORTIFICACION MINERA S.A.C. - FORMIN",
    "address": "Nestor Gambeta N 4723 Callao Callao",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20367336081",
    "name": "AGRICOLA COPACABANA DE CHINCHA S.A.",
    "address": "NRO. S/N FND. SAN AURELIO NORTE (A 2 KM DEL PUENTE CHAMORRO)",
    "district": "EL CARMEN",
    "province": "CHINCHA",
    "department": "ICA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20612792012",
    "name": "MANUFACTURA Y MANTENIMIENTO S.A.C.",
    "address": "OTR.PARCELA 10366 NRO. 0 OTR. EX FUNDO SANTA ROSA",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20603276567",
    "name": "RAPTOR MINING PERU S.A.C.",
    "address": "OTR.ZONA III MZA. A LOTE. 14 Z.I. PERUARBO",
    "district": "CERRO COLORADO",
    "province": "AREQUIPA",
    "department": "AREQUIPA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20604552240",
    "name": "WELDTECH INDUSTRIES STORE E.I.R.L.",
    "address": "OVL.ZAPALLAL KM. 34 MZA. F LOTE. 2 COO. VICTOR ANDRES BELAUNDE",
    "district": "PUENTE PIEDRA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C20608587021",
    "name": "PRAHERSA SERVICIOS GENERALES SOCIEDAD ANONIMA CERRADA",
    "address": "PACHACAMAC MZA. G LOTE. 07",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20603234813",
    "name": "COMPAÑIA MECANICA Y CONMINUCIÓN S.A.C",
    "address": "PANAMERICANA SUR KM 67, SUB LOTE \"D\" PAMPAS Y HOYADAS DE CALANGUILLO",
    "district": "CHILCA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20109925757",
    "name": "HAUG SA",
    "address": "PARCELA 10368 CALL.GRANDE NRO. S/N",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20108488060",
    "name": "MASPROD S.A.C.",
    "address": "PARCELA C30-B PROYECTO LAS SALINAS  (ALT.  KM. 40)",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20288939498",
    "name": "INDUSTRIAS TRAECOMPS E.I.R.L",
    "address": "PARQUE INDUSTRIAL NRO. D2 INT. 14 PARCELA II (CALLE 15 MEDIA CUADRA AV. EL SOL.)",
    "district": "VILLA EL SALVADOR",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C20600373863",
    "name": "SOLETANCHE BACHY PERÚ SOCIEDAD ANÓNIMA CERRADA - SOLETANCHE BACHY PERÚ S.A.C.",
    "address": "PARQUE INDUSTRIAL SECTOR 62  LOTE C13, KM 62 DE LA PANAMERICANA SUR",
    "district": "CHILCA",
    "province": "CAÑETE",
    "department": "LIMA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20562975374",
    "name": "CONSORCIO GEOHIDRAULICA S.A.C.",
    "address": "PASAJE  STA ROSA 249. URB. INDUSTRIAL",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20553407657",
    "name": "ILUMINACION Y DISEÑO ELECTRONICO INDUSTRIAL PERU S.A.C.",
    "address": "Pasaje leo  s/n , urbanización Santa Elvira",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C10450646267",
    "name": "HUAMAN MONTOYA, MILEYDE NORIZ",
    "address": "Perene - Chanchamayo",
    "district": "PERENE",
    "province": "CHANCHAMAYO",
    "department": "JUNIN",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20601372976",
    "name": "HIMATEC PERU S.A.C.",
    "address": "PJ. 02 MZA. A1 LOTE. 06 A.H. SANTA ROSA DEL NARANJAL LIMA",
    "district": "LOS OLIVOS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20553147990",
    "name": "DISTRIBUIDORA FERRETERA TRIPLE A E.I.R.L.",
    "address": "PJ. CRNL. MIGUEL ZAMORA NRO. 127 (PLAZA 2 DE MAYO)",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Percy Azurin"
  },
  {
    "code": "C20390583835",
    "name": "DIMATIC S.A.C",
    "address": "PJ. EL SOL NRO. 220",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20605592351",
    "name": "MARINE INDUSTRIAL CORPORATION S.A.C. - MARINCORP",
    "address": "PJ. EMISOR NORTE NRO. 152 PROV. CONST. DEL CALLAO - PROV. CONST. DEL CALLAO – CALLAO",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20610342206",
    "name": "JALCIC MULTISERVICIOS EMPRESA INDIVIDUAL DE RESPONSABILIDAD LIMITADA",
    "address": "PJ. IVAN NRO. 118 A.H. JOSE CARLOS MARIATEGUI",
    "district": "IQUITOS",
    "province": "MAYNAS",
    "department": "LORETO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20515712586",
    "name": "FREMEP S.A.C",
    "address": "PJ. LOS JAZMINESMZA. O2 LOTE. 23 A.H. JOSE BOTTERIN",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20612908240",
    "name": "ESPECIALISTAS EN METAL MECANICA MONTALVAN S.A.C.",
    "address": "PJ. LOS OLIVOS MZA. C LOTE. 4 MZA. A LOTE. 4 A.H. VICENTELO BAJO",
    "district": "EL AGUSTINO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20553829560",
    "name": "ASEGURAMIENTO MANUFACTURA & SOLUCIONES EN CONSULTORIA S.A.C.",
    "address": "PJ. MADRE DE DIOS MZA. K LOTE. 16 URB. SAN JUAN DE MACIAS",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20135468941",
    "name": "CIA PERUANA DE REMOLQUES S.A.",
    "address": "PJ. OCEANICA NRO. 164 Z.I. EX FUNDO MARQUEZ",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20508294302",
    "name": "SEFAME SAC",
    "address": "PJ. SAN FRANCISCO NRO. 218 FND. VÁSQUEZ",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20606456892",
    "name": "SEVEN’S INGENIEROS S.A.C.",
    "address": "PJ. YUNGAY NRO. 151 P.J. SANTA ROSA",
    "district": "CHICLAYO",
    "province": "CHICLAYO",
    "department": "LAMBAYEQUE",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20257926371",
    "name": "INDUSTRY & LOGISTICS MANAGEMENT SOCIEDAD ANONIMA",
    "address": "Predio Almonte U.C N°11258 Del distrito de Lurín, Referencia: Centro Industrial – Macropolis II",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20613435213",
    "name": "SERVIMEC R & S S.A.C.",
    "address": "PRO.BOLIVIA NRO. 600 A.V. BOLIVIA LIMA",
    "district": "LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20603598432",
    "name": "VM RENT CONSTRUCTION S.A.C.-VM RENT S.A.C.",
    "address": "PRO.LOS JASMINEZ MZA. A LOTE. 5 APV. JASMINEZ",
    "district": "PUENTE PIEDRA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20614420856",
    "name": "IP LOGICRAFT S.A.C.",
    "address": "PRO.MIGUEL GRAU MZA. C LOTE. 3 OTR. SANTA CLARA",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C10719064481",
    "name": "VILLALOBOS LUJAN, RUDY .",
    "address": "PSJ. LOS RUISEÑORES ASOCIACION LAS ALONDRAS MZA, A LT. O6",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20416027758",
    "name": "MEGA ESTRUCTURAS S.A",
    "address": "QUEBRADA DE HUAYCOLORO MZ B3 LOTE 1,2,3,4,5,6",
    "district": "SAN ANTONIO",
    "province": "HUAROCHIRI",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20498100245",
    "name": "METCOM M & S SOCIEDAD ANONIMA CERRADA - MM & S S.A.C.",
    "address": "RAMÓN CASTILLA (EX FUNDO LAS SALINAS) MZ K SUB-LTE 2-A  ALTURA KM 39 DE LA ANTIGUA PANAMERICANA",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20432347142",
    "name": "FERROVIAS CENTRAL ANDINA S.A.",
    "address": "Sancho de Rivera Bravo de Laguna 1026",
    "district": "LIMA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C10457152847",
    "name": "COSME HUAMAN DAVID ANGEL",
    "address": "SANTA CLARA",
    "district": "ATE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20453830323",
    "name": "DEYFOR EIRL",
    "address": "SEC. SAN MARTIN DE PORRAS AV. EVITAMIENTO 1260",
    "district": "CAJAMARCA",
    "province": "CAJAMARCA",
    "department": "CAJAMARCA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20611415967",
    "name": "WELDING TECH INGESOLF E.I.R.L.",
    "address": "SECTOR BAJADA CHICA NRO. S/N FND. EL TRIGAL (ZONA QUEBRADA PARCA)",
    "district": "CHILCA",
    "province": "CAÑETE",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20475428634",
    "name": "ESTANTERIAS METALICAS J.R.M. S.A.C",
    "address": "SECTOR BAJADA CHICA NRO. S/N FND. EL TRIGAL (ZONA QUEBRADA PARCA)",
    "district": "CHILCA",
    "province": "CAÑETE",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20455825742",
    "name": "LIVIGUI PERU S.A.C",
    "address": "SECTOR PECUARIO - ZONA II MZA. M LOTE. 03 ASC. SEMI RURAL DE PRODUCTOS PECUARIOS UMAPALCA",
    "district": "SABANDIA",
    "province": "AREQUIPA",
    "department": "AREQUIPA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20611452811",
    "name": "METALURGIA 369 E.I.R.L.",
    "address": "STA. TERESA 633",
    "district": "PUENTE PIEDRA",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20504898173",
    "name": "SERVICIOS PETROLEROS Y CONSTRUCCIONES SEPCON S.A.C.",
    "address": "SUB-PARCELAS 20E Y 20H URB. SANTA GENOVEVA",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20100082391",
    "name": "COSAPI S A",
    "address": "UCHUMAYO UCHUMAYO AREQUIPA",
    "district": "UCHUMAYO",
    "province": "AREQUIPA",
    "department": "AREQUIPA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20610105620",
    "name": "STRACON PERÚ S.A.",
    "address": "UNIDAD CATASTRAL 10962 LOTE B",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Daniel Mesones"
  },
  {
    "code": "C20418650916",
    "name": "TUMI CONTRATISTAS MINEROS S.A.C",
    "address": "UNIDAD INMOBILIARIA N 1 CON FRENTE AV. PAUL POBLET NRO. S/N EX FUNDO SANTA ROSA",
    "district": "LURIN",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20467463684",
    "name": "HLC INGENIERIA Y CONSTRUCCION SOCIEDAD ANONIMA CERRADA - HLC S.A.C.",
    "address": "UNIDAD MINA RAURA",
    "district": "SAN MIGUEL DE CAURI",
    "province": "LAURICOCHA",
    "department": "HUANUCO",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20100248621",
    "name": "RECOLSA S A",
    "address": "Urb. San Felipe Av Pumacahua Lt 14, Cerro Colorado Arequipa",
    "district": "CERRO COLORADO",
    "province": "AREQUIPA",
    "department": "AREQUIPA",
    "salesperson": "V-Jhonatan Taype"
  },
  {
    "code": "C20610605193",
    "name": "CARROCERIAS PERUANAS CARPER S.A.C.",
    "address": "Via de Evitamiento Km 3",
    "district": "CERRO COLORADO",
    "province": "AREQUIPA",
    "department": "AREQUIPA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20601248531",
    "name": "TORRETEL PERU S.A.C.",
    "address": "ZAFIRO 4029",
    "district": "LOS OLIVOS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Jaime Leon"
  },
  {
    "code": "C20495635822",
    "name": "AUTONORT CAJAMARCA S.A.C.",
    "address": "AV. HOYOS RUBIO NRO. 1272 CAMPO REAL (CARRETERA AL AEROPUERTO)",
    "district": "CAJAMARCA",
    "province": "CAJAMARCA",
    "department": "CAJAMARCA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C20563346028",
    "name": "DLE S.A.C.",
    "address": "AV. NARANJAL MZA. D LOTE. 2 URB. EL MIRADOR DE CHUQUITANTA",
    "district": "SAN MARTIN DE PORRES",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V - Jofer Lopez"
  },
  {
    "code": "C10456021935",
    "name": "ROMAN CRUZ MARLENI",
    "address": "JIRON SOLIMANA 315",
    "district": "SANTIAGO DE SURCO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20516021617",
    "name": "CONSORCIO NAVAL E INDUSTRIAL S.A.C.",
    "address": "AV. MRCAL.OSCAR R. BENAVIDES NRO. 4525 URB. LA COLONIAL (3ER.PISO OFICINA 12, EDIFICIO SAN PEDRO)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20546161120",
    "name": "AMERICA INNOVA S.A.C",
    "address": "CAL.EDWIN WHITE NRO. 127 URB. INDUSTRIAL LA CHALACA (CERCA A LA LINEA DEL TREN)",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20600178335",
    "name": "JE INTEGRADORES ELECTRICOS E.I.R.L.",
    "address": "CAL.11 MZA. 187 LOTE. 21 A.H. SAN MARTIN DE PORRES (PISO 1)",
    "district": "LOS OLIVOS",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20601897823",
    "name": "CITEC SERVICES PERU S.A.C.",
    "address": "CAL.SANTA FE NRO. 151 URB. COLMENARES (PRIMERA PLANTA)",
    "district": "PUEBLO LIBRE",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20602549551",
    "name": "GRUPO IMPORTADOR KOL E.I.R.L.",
    "address": "MZA. Y LOTE. 6 A.H. LUIS F.DE LAS CASAS (ALT.PARROQUIA SAN LUIS GONZAGA)",
    "district": "VENTANILLA",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20605074635",
    "name": "SERVICIOS GENERALES OLIVOS CUETO E.I.R.L. - SERGEOC E.I.R.L.",
    "address": "PJ. LOS JAZMINES MZA. O-2 LOTE. 23 PROV. CONST. DEL CALLAO",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20606400706",
    "name": "COMERCIALIZADORA Y SERVICIOS C & M S.A.C.",
    "address": "AV. FERNANDO WIESE NRO. 3742 URB. LOS PINOS ET. UNO",
    "district": "SAN JUAN DE LURIGANCHO",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20610389555",
    "name": "FAKMA PERU E.I.R.L.",
    "address": "MZA. N LOTE. 6 SEC. 2 GRUPO 26",
    "district": "VILLA EL SALVADOR",
    "province": "LIMA",
    "department": "LIMA",
    "salesperson": "V- Cristhian Jacinto"
  },
  {
    "code": "C20135323897",
    "name": "TRANSFORMACIONES INDUSTRIALES S.R.L.",
    "address": "MZA. A LOTE. 31 URB. INDUSTRIAL LA CHALACA",
    "district": "CALLAO",
    "province": "PROV. CONST. DEL CALLAO",
    "department": "CALLAO",
    "salesperson": "V-Jhonatan Taype"
  }
];
