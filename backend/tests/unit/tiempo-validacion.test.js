const T = require('../../src/utils/tiempo');
const { validar, normalizar, HttpError } = require('../../src/utils/http');
const { generarEspacios } = require('../../src/services/disponibilidad');

describe('utilidades de tiempo', () => {
  test('convierte entre HH:MM y minutos', () => {
    expect(T.aMin('09:30')).toBe(570);
    expect(T.deMin(570)).toBe('09:30');
  });
  test('valida fechas y horas', () => {
    expect(T.esFecha('2026-12-07')).toBe(true);
    expect(T.esFecha('2026-13-07')).toBe(false);
    expect(T.esFecha('07/12/2026')).toBe(false);
    expect(T.esHora('23:59')).toBe(true);
    expect(T.esHora('24:00')).toBe(false);
  });
  test('calcula la fecha local del consultorio (UTC-6)', () => {
    // 2026-12-08 03:00 UTC = 2026-12-07 21:00 en Tulancingo
    expect(T.local(new Date('2026-12-08T03:00:00Z'))).toEqual({ fecha: '2026-12-07', hora: '21:00' });
  });
  test('día de la semana y suma de días', () => {
    expect(T.diaSemana('2026-12-07')).toBe(1); // lunes
    expect(T.sumarDias('2026-12-31', 1)).toBe('2027-01-01');
  });
  test('horas restantes hasta una cita', () => {
    const now = new Date('2026-12-07T15:00:00Z'); // 09:00 local
    expect(T.horasHasta('2026-12-08', '09:00', now)).toBe(24);
  });
});

describe('generarEspacios (HU-07)', () => {
  test('genera espacios según la duración de la consulta', () => {
    expect(generarEspacios([{ hora_inicio: '09:00', hora_fin: '11:00' }], 30)).toEqual(['09:00', '09:30', '10:00', '10:30']);
  });
  test('no genera un espacio que exceda el fin del rango', () => {
    expect(generarEspacios([{ hora_inicio: '09:00', hora_fin: '10:00' }], 45)).toEqual(['09:00']);
  });
  test('combina varios rangos en orden', () => {
    const r = [{ hora_inicio: '16:00', hora_fin: '17:00' }, { hora_inicio: '09:00', hora_fin: '10:00' }];
    expect(generarEspacios(r, 60)).toEqual(['09:00', '16:00']);
  });
});

describe('validación de datos', () => {
  test('acumula errores por campo', () => {
    try {
      validar({ email: 'malo', telefono: '123', password: 'corta' }, { nombre: { requerido: true }, email: { email: true }, telefono: { telefono: true }, password: { min: 8 } });
      throw new Error('debió fallar');
    } catch (e) {
      expect(e).toBeInstanceOf(HttpError);
      expect(Object.keys(e.extra.errores).sort()).toEqual(['email', 'nombre', 'password', 'telefono']);
    }
  });
  test('normaliza acentos y mayúsculas para la búsqueda (HU-12)', () => {
    expect(normalizar('  Andrés GÓMEZ Ávila ')).toBe('andres gomez avila');
  });
});
