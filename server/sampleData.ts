export interface SampleClientSeed {
  code: string;
  name: string;
  address: string;
  district: string;
  zone: string;
  phone: string;
  contact_name: string;
  opening_hours: string;
  service_minutes: number;
}

export const SAMPLE_LIMA_CLIENTS: SampleClientSeed[] = [
  { code: 'CLI-0001', name: 'Distribuidora ABC', address: 'Av. Los Próceres 450', district: 'Santiago de Surco', zone: 'Sur', phone: '981204111', contact_name: 'Rosa Medina', opening_hours: '08:00-18:00', service_minutes: 15 },
  { code: 'CLI-0002', name: 'Minimarket El Sol Surco', address: 'Av. Caminos del Inca 1420', district: 'Santiago de Surco', zone: 'Sur', phone: '982331044', contact_name: 'Pedro Salinas', opening_hours: '08:00-20:00', service_minutes: 10 },
  { code: 'CLI-0003', name: 'Bodega Santa Rosa', address: 'Jr. Batalla de Ayacucho 318', district: 'Santiago de Surco', zone: 'Sur', phone: '993412889', contact_name: 'María Vega', opening_hours: '07:30-19:00', service_minutes: 10 },
  { code: 'CLI-0004', name: 'Comercial Benavides SAC', address: 'Av. Alfredo Benavides 3890', district: 'Santiago de Surco', zone: 'Sur', phone: '987119402', contact_name: 'Luis Cáceres', opening_hours: '08:30-17:30', service_minutes: 15 },
  { code: 'CLI-0005', name: 'Market Larco Miraflores', address: 'Av. José Larco 745', district: 'Miraflores', zone: 'Centro-Sur', phone: '988412005', contact_name: 'Andrea Chávez', opening_hours: '08:00-19:00', service_minutes: 12 },
  { code: 'CLI-0006', name: 'Ferretería Pardo', address: 'Av. José Pardo 610', district: 'Miraflores', zone: 'Centro-Sur', phone: '975309112', contact_name: 'Héctor León', opening_hours: '08:00-18:00', service_minutes: 14 },
  { code: 'CLI-0007', name: 'Inversiones Angamos EIRL', address: 'Av. Angamos Este 1250', district: 'Surquillo', zone: 'Centro-Sur', phone: '991234567', contact_name: 'Carmen Rojas', opening_hours: '08:00-17:00', service_minutes: 12 },
  { code: 'CLI-0008', name: 'Súper Tienda San Borja', address: 'Av. Aviación 2740', district: 'San Borja', zone: 'Centro-Este', phone: '984512390', contact_name: 'Raúl Díaz', opening_hours: '08:30-19:30', service_minutes: 15 },
  { code: 'CLI-0009', name: 'Botica Salud San Luis', address: 'Av. San Luis 1980', district: 'San Borja', zone: 'Centro-Este', phone: '986723104', contact_name: 'Patricia Mora', opening_hours: '08:00-21:00', service_minutes: 10 },
  { code: 'CLI-0010', name: 'Corporación Javier Prado', address: 'Av. Javier Prado Este 4200', district: 'Santiago de Surco', zone: 'Este', phone: '994012388', contact_name: 'Daniel Castro', opening_hours: '09:00-18:00', service_minutes: 18 },
  { code: 'CLI-0011', name: 'Abastos La Molina', address: 'Av. La Molina 1120', district: 'La Molina', zone: 'Este', phone: '987654123', contact_name: 'Sofía Vargas', opening_hours: '08:00-18:00', service_minutes: 15 },
  { code: 'CLI-0012', name: 'Market Raúl Ferrero', address: 'Av. Raúl Ferrero 1345', district: 'La Molina', zone: 'Este', phone: '992817263', contact_name: 'Óscar Huamán', opening_hours: '08:00-19:00', service_minutes: 12 },
  { code: 'CLI-0013', name: 'Comercial Nicolás Ayllón', address: 'Av. Nicolás Ayllón 3410', district: 'Ate', zone: 'Este', phone: '983746512', contact_name: 'Víctor Quispe', opening_hours: '07:30-17:30', service_minutes: 15 },
  { code: 'CLI-0014', name: 'Depósito Ceres Ate', address: 'Av. Prolongación Javier Prado 8500', district: 'Ate', zone: 'Este', phone: '991827364', contact_name: 'Elena Flores', opening_hours: '08:00-18:00', service_minutes: 16 },
  { code: 'CLI-0015', name: 'Tienda Arequipa Lince', address: 'Av. Arequipa 2150', district: 'Lince', zone: 'Centro', phone: '985412990', contact_name: 'Marco Polo', opening_hours: '08:30-19:00', service_minutes: 12 },
  { code: 'CLI-0016', name: 'Bodega Arenales', address: 'Av. Arenales 1680', district: 'Lince', zone: 'Centro', phone: '981928374', contact_name: 'Lucía Ramírez', opening_hours: '08:00-20:00', service_minutes: 10 },
  { code: 'CLI-0017', name: 'Corporación Begonias', address: 'Calle Las Begonias 475', district: 'San Isidro', zone: 'Centro-Sur', phone: '998712345', contact_name: 'Alberto Núñez', opening_hours: '09:00-18:00', service_minutes: 15 },
  { code: 'CLI-0018', name: 'Market Rivera Navarrete', address: 'Av. Rivera Navarrete 620', district: 'San Isidro', zone: 'Centro-Sur', phone: '982019283', contact_name: 'Claudia Ortiz', opening_hours: '08:30-18:30', service_minutes: 12 },
  { code: 'CLI-0019', name: 'Comercial Brasil Magdalena', address: 'Av. Brasil 3240', district: 'Magdalena del Mar', zone: 'Oeste', phone: '984736251', contact_name: 'Fernando Silva', opening_hours: '08:00-18:00', service_minutes: 12 },
  { code: 'CLI-0020', name: 'Minimarket Sucre', address: 'Av. Antonio José de Sucre 780', district: 'Pueblo Libre', zone: 'Oeste', phone: '993847561', contact_name: 'Gabriela Paz', opening_hours: '08:00-19:00', service_minutes: 10 },
  { code: 'CLI-0021', name: 'Distribuidora La Marina', address: 'Av. La Marina 2350', district: 'San Miguel', zone: 'Oeste', phone: '987123987', contact_name: 'Hugo Mendoza', opening_hours: '08:00-18:00', service_minutes: 15 },
  { code: 'CLI-0022', name: 'Bazar Faucett', address: 'Av. Elmer Faucett 1890', district: 'Callao', zone: 'Oeste', phone: '981239845', contact_name: 'Sandra Cruz', opening_hours: '08:00-17:30', service_minutes: 15 },
  { code: 'CLI-0023', name: 'Comercial Huaylas Chorrillos', address: 'Av. Defensores del Morro 540', district: 'Chorrillos', zone: 'Sur', phone: '994837261', contact_name: 'Julio Paredes', opening_hours: '07:30-18:00', service_minutes: 14 },
  { code: 'CLI-0024', name: 'Market Barranco Grau', address: 'Av. Almirante Miguel Grau 310', district: 'Barranco', zone: 'Sur', phone: '986123490', contact_name: 'Valeria Luna', opening_hours: '08:30-19:30', service_minutes: 12 },
  { code: 'CLI-0025', name: 'Distribuidora ABC', address: 'Av. Los Próceres 450', district: 'Santiago de Surco', zone: 'Sur', phone: '981204111', contact_name: 'Rosa Medina', opening_hours: '08:00-18:00', service_minutes: 15 },
];
