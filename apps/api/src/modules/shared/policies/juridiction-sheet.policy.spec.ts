import { isJuridictionSheetExpected } from './juridiction-sheet.policy';

describe('isJuridictionSheetExpected', () => {
  it('asks for a sheet on the head of the parquet', () => {
    expect(isJuridictionSheetExpected("Procureur Général près la cour d'appel de Douai")).toBe(true);
    expect(isJuridictionSheetExpected('Procureur de la République TJ GRASSE')).toBe(true);
  });

  it('spares their deputies', () => {
    expect(isJuridictionSheetExpected("Procureur Général adjoint près la cour d'appel de Douai")).toBe(false);
    expect(isJuridictionSheetExpected('Procureur de la République adjoint TJ GRASSE')).toBe(false);
  });

  it('reads the position whatever its case and accents', () => {
    expect(isJuridictionSheetExpected("PROCUREUR GENERAL PRES LA COUR D'APPEL DE DOUAI")).toBe(true);
    expect(isJuridictionSheetExpected('procureur de la republique tj grasse')).toBe(true);
  });

  it('leaves the other positions alone', () => {
    expect(isJuridictionSheetExpected('Premier vice-procureur TJ LYON')).toBe(false);
    expect(isJuridictionSheetExpected('Substitut général près la cour de cassation')).toBe(false);
  });

  it('asks for nothing when the position is missing', () => {
    expect(isJuridictionSheetExpected('   ')).toBe(false);
    expect(isJuridictionSheetExpected(null)).toBe(false);
  });
});
