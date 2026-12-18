import { zaehleFaelle } from './case.service';
import { BemCase, BemStatus } from '../models/case.model';

const fall = (id: number, s: BemStatus): BemCase => ({
  id, v: 'V', n: 'N' + id, s, d: '', la: '', ab: '', firma: '', sektor: '', email: '', interessenvertretung: [],
});

describe('zaehleFaelle (#24)', () => {
  it('ohne Fälle ist alles 0', () => {
    expect(zaehleFaelle([])).toEqual({ gesamt: 0, aktiv: 0, offen: 0, ausstehend: 0, abgeschlossen: 0 });
  });

  it('zählt gesamt und je Status, auch Status ohne Fälle', () => {
    const faelle = [fall(1, 'aktiv'), fall(2, 'aktiv'), fall(3, 'offen'), fall(4, 'abgeschlossen')];
    expect(zaehleFaelle(faelle)).toEqual({ gesamt: 4, aktiv: 2, offen: 1, ausstehend: 0, abgeschlossen: 1 });
  });
});
