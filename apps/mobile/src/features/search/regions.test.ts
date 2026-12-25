import type { Preferences } from './preferences';
import {
  toggleMunicipality,
  toggleProvince,
  toggleRegion,
  zoneCoverage,
  zoneRefs,
} from './regions';

const NONE: Preferences = { municipalities: [], filters: {} };
const VALENCIANA = ['03', '12', '46'];

describe('comunidad entera', () => {
  it('Scenario: Comunidad entera - añade todas sus provincias y quita sus municipios, no los de otras', () => {
    const start = { ...NONE, municipalities: ['Torrent', 'Getafe'], provinces: ['46'] };

    const next = toggleRegion(start, '10');

    expect(next.provinces).toEqual(VALENCIANA);
    expect(next.municipalities).toEqual(['Getafe']);
  });

  it('volver a pulsarla la quita entera, sin dejar una lista vacía en el documento', () => {
    expect(toggleRegion({ ...NONE, provinces: VALENCIANA }, '10')).toEqual(NONE);
  });
});

describe('una provincia', () => {
  it('Scenario: Una provincia - la añade y quita sus municipios', () => {
    const next = toggleProvince({ ...NONE, municipalities: ['Marbella', 'Getafe'] }, '29');

    expect(next).toMatchObject({ provinces: ['29'], municipalities: ['Getafe'] });
  });

  it('con la comunidad entera elegida, acota a esa provincia', () => {
    expect(toggleProvince({ ...NONE, provinces: ['28', ...VALENCIANA] }, '46').provinces).toEqual([
      '28',
      '46',
    ]);
  });

  it('volver a pulsarla la quita', () => {
    expect(toggleProvince({ ...NONE, provinces: ['28', '46'] }, '46').provinces).toEqual(['28']);
  });

  it('en una comunidad de una sola provincia, pulsarla otra vez también la quita', () => {
    expect(toggleProvince({ ...NONE, provinces: ['28'] }, '28')).toEqual(NONE);
  });
});

describe('un municipio', () => {
  it.each([[['46']], [VALENCIANA]])(
    'Scenario: Un municipio - con las provincias %j, la zona pasa a ser solo Torrent',
    (provinces) => {
      expect(toggleMunicipality({ ...NONE, provinces }, 'Torrent')).toEqual({
        ...NONE,
        municipalities: ['Torrent'],
      });
    },
  );

  it('no toca las provincias de otra comunidad y otro municipio se suma', () => {
    const one = toggleMunicipality({ ...NONE, provinces: ['28'] }, 'Torrent');

    expect(toggleMunicipality(one, 'Gandia')).toMatchObject({
      provinces: ['28'],
      municipalities: ['Torrent', 'Gandia'],
    });
  });

  it('volver a pulsarlo lo quita', () => {
    expect(
      toggleMunicipality({ ...NONE, municipalities: ['Torrent', 'Gandia'] }, 'Torrent')
        .municipalities,
    ).toEqual(['Gandia']);
  });

  it('uno que no está en el catálogo se añade sin más', () => {
    expect(toggleMunicipality({ ...NONE, provinces: ['28'] }, 'Chinchón')).toMatchObject({
      provinces: ['28'],
      municipalities: ['Chinchón'],
    });
  });
});

describe('lo elegido', () => {
  it('agrupa las provincias en su comunidad cuando están todas', () => {
    expect(zoneRefs({ ...NONE, provinces: ['46', '29', '12', '03', '28'] })).toEqual([
      { kind: 'province', code: '29' },
      { kind: 'region', code: '10' },
      { kind: 'region', code: '13' },
    ]);
  });

  it('dice si una comunidad, una provincia o un municipio está elegido', () => {
    const covers = zoneCoverage({ ...NONE, provinces: ['29'], municipalities: ['Torrent'] });

    expect([covers.region('01'), covers.province('29'), covers.province('46')]).toEqual([
      false,
      true,
      false,
    ]);
    expect([covers.municipality('Torrent'), covers.municipality('Gandia')]).toEqual([true, false]);
  });
});
