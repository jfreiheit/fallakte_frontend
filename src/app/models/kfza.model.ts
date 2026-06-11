export interface KfzaQuestion {
  id: string;
  text: string;
}

export interface KfzaSub {
  id: string;
  label: string;
  questions: KfzaQuestion[];
}

export interface KfzaGroup {
  id: string;
  label: string;
  subs: KfzaSub[];
}

export interface KfzaMeasure {
  grunde: string[];
  massnahmen_allg: string[];
  massnahmen: Record<string, string[]>;
}

export const KFZA_GROUPS: KfzaGroup[] = [
  {
    id: 'arbeitsinhalte',
    label: 'Arbeitsinhalte',
    subs: [
      {
        id: 'vielseitigkeit',
        label: 'Vielseitigkeit',
        questions: [
          { id: 'F1', text: 'Ich kann bei meiner Arbeit viele verschiedene Dinge tun.' },
          { id: 'F2', text: 'Meine Arbeit ist abwechslungsreich.' },
          { id: 'F3', text: 'Meine Arbeit erfordert, dass ich immer Neues dazulerne.' },
        ],
      },
      {
        id: 'ganzheitlichkeit',
        label: 'Ganzheitlichkeit',
        questions: [
          { id: 'F4', text: 'Ich kann bei meiner Arbeit eine vollständige Aufgabe von Anfang bis Ende ausführen.' },
          { id: 'F5', text: 'Meine Arbeit hat Bedeutung für andere Menschen.' },
        ],
      },
    ],
  },
  {
    id: 'stressoren',
    label: 'Stressoren',
    subs: [
      {
        id: 'qualitativ',
        label: 'Qualitative Belastung',
        questions: [
          { id: 'F6', text: 'Bei dieser Arbeit gibt es Dinge, die zu kompliziert sind.' },
          { id: 'F7', text: 'Meine Arbeit erfordert sehr schnelles Arbeiten.' },
        ],
      },
      {
        id: 'quantitativ',
        label: 'Quantitative Belastung',
        questions: [
          { id: 'F8', text: 'Ich stehe häufig unter Zeitdruck.' },
          { id: 'F9', text: 'Ich habe zu viel Arbeit.' },
        ],
      },
      {
        id: 'unterbrechungen',
        label: 'Arbeitsunterbrechungen',
        questions: [
          { id: 'F10', text: 'Ich werde bei meiner Arbeit häufig durch andere Personen unterbrochen.' },
          { id: 'F11', text: 'Ich muss meine Arbeit häufig unterbrechen.' },
        ],
      },
      {
        id: 'umgebung',
        label: 'Umgebungsbelastungen',
        questions: [
          { id: 'F12', text: 'Meine Arbeit findet unter ungünstigen körperlichen Bedingungen statt (Lärm, Hitze, Kälte, Schmutz).' },
          { id: 'F13', text: 'Meine Arbeit ist körperlich anstrengend.' },
        ],
      },
    ],
  },
  {
    id: 'ressourcen',
    label: 'Ressourcen',
    subs: [
      {
        id: 'handlungsspielraum',
        label: 'Handlungsspielraum',
        questions: [
          { id: 'F14', text: 'Ich kann meine Arbeit selbst einteilen.' },
          { id: 'F15', text: 'Ich kann bei meiner Arbeit selbst entscheiden, wie ich vorgehe.' },
          { id: 'F16', text: 'Ich habe Einfluss darauf, was ich bei der Arbeit tue.' },
        ],
      },
      {
        id: 'sozial',
        label: 'Soziale Unterstützung',
        questions: [
          { id: 'F17', text: 'Mein/e Vorgesetzte/r unterstützt mich bei meiner Arbeit.' },
          { id: 'F18', text: 'Meine Kolleg:innen unterstützen mich bei meiner Arbeit.' },
          { id: 'F19', text: 'Ich komme mit meinen Kolleg:innen gut aus.' },
        ],
      },
      {
        id: 'zusammenarbeit',
        label: 'Zusammenarbeit',
        questions: [
          { id: 'F20', text: 'Ich arbeite eng mit meinen Kolleg:innen zusammen.' },
          { id: 'F21', text: 'Meine Arbeit erfordert Teamarbeit.' },
          { id: 'F22', text: 'Ich bin auf Informationen von Kolleg:innen angewiesen.' },
        ],
      },
    ],
  },
  {
    id: 'organisationsklima',
    label: 'Organisationsklima',
    subs: [
      {
        id: 'information',
        label: 'Information und Mitsprache',
        questions: [
          { id: 'F23', text: 'Ich werde über wichtige Dinge und Vorgänge in unserem Betrieb informiert.' },
          { id: 'F24', text: 'Ich kann Entscheidungen in meinem Betrieb mitbeeinflussen.' },
        ],
      },
      {
        id: 'leistungen',
        label: 'Betriebliche Leistungen',
        questions: [
          { id: 'F25', text: 'Mein Betrieb bietet mir gute Weiterbildungsmöglichkeiten.' },
          { id: 'F26', text: 'Mein Betrieb sorgt für meine Sicherheit am Arbeitsplatz.' },
        ],
      },
    ],
  },
];

/** Fragen, bei denen ein hoher Wert (>=4) Handlungsbedarf bedeutet (Stressoren) */
const STRESSOR_IDS = ['F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', 'F13'];

/**
 * Liefert true, wenn die Bewertung kritisch (= Handlungsbedarf) ist.
 * Stressoren: Wert >= 4 ist kritisch. Sonst: Wert <= 2 ist kritisch.
 */
export function isCritical(qId: string, score: number): boolean {
  if (STRESSOR_IDS.includes(qId)) return score >= 4;
  return score <= 2;
}

export const KFZA_MEASURES: Record<string, KfzaMeasure> = {
  F1: {
    grunde: ['Die Arbeit wird zur Routine. Beschäftigte arbeiten mechanisch.', 'Die Aufgaben wiederholen sich oft.'],
    massnahmen_allg: ['Abwechslungsreichere Aufgaben ermöglichen.', 'Job-Rotation einführen.'],
    massnahmen: { energie: ['Einsatz in verschiedenen Anlagenteilen prüfen.'], gala: ['Wechsel zwischen Baustellen und Werkstattphasen organisieren.'], verkehr: ['Unterschiedliche Linien oder Fahrzeugtypen einsetzen.'] },
  },
  F2: {
    grunde: ['Eintönige, repetitive Aufgaben.', 'Beschäftigte sind auf einen engen Tätigkeitsbereich beschränkt.'],
    massnahmen_allg: ['Aufgabenbereiche erweitern.', 'Eigeninitiative bei der Arbeit fördern.'],
    massnahmen: { energie: [], gala: ['Projektvielfalt im Jahresverlauf nutzen (Pflanzung, Pflege, Bau).'], verkehr: [] },
  },
  F3: {
    grunde: ['Keine Weiterbildungsangebote.', 'Beschäftigte werden nicht in neue Aufgaben eingeführt.'],
    massnahmen_allg: ['Regelmäßige Schulungen anbieten.', 'Mentoring-Programme einführen.'],
    massnahmen: { energie: ['Technische Weiterbildungen für neue Anlagen und Normen.'], gala: ['Sachkundenachweis Pflanzenschutz als Weiterbildungsmotivation.'], verkehr: ['Fahrerqualifizierungsnachweis (FQN) aktiv unterstützen.'] },
  },
  F6: {
    grunde: ['Aufgaben sind nicht klar beschrieben.', 'Unzureichende Einarbeitung.', 'Fehlende Qualifizierung.'],
    massnahmen_allg: ['Aufgabenbeschreibungen klären.', 'Fehlerkultur stärken.', 'Einarbeitungskonzept entwickeln.'],
    massnahmen: { energie: [], gala: [], verkehr: ['Standardprozesse für Ausnahmesituationen im Fahrbetrieb dokumentieren.'] },
  },
  F7: {
    grunde: ['Unrealistische Zeitvorgaben.', 'Zu wenig Personal.'],
    massnahmen_allg: ['Zeitplanung überprüfen.', 'Aufgaben realistisch einschätzen.', 'Pufferzeiten einplanen.'],
    massnahmen: { energie: [], gala: ['Saisonspitzen früh planen und Kapazitäten rechtzeitig aufstocken.'], verkehr: ['Fahrpläne und Pausenzeiten auf Realisierbarkeit prüfen.'] },
  },
  F8: {
    grunde: ['Zeitplanung stimmt nicht.', 'Fristen oder Termine sind zu eng.', 'Neue Aufgaben ohne Kapazitätsprüfung.'],
    massnahmen_allg: ['Fristen realistisch setzen.', 'Schulungen zur Arbeitsplanung.', 'Regelmäßige Teamgespräche zur Kapazität.'],
    massnahmen: { energie: ['Schichtübergaben strukturieren um Zeitdruck zu Schichtbeginn zu reduzieren.'], gala: [], verkehr: ['Pufferzeiten im Fahrplan berücksichtigen.'] },
  },
  F9: {
    grunde: ['Aufgaben werden nicht gleichmäßig verteilt.', 'Leistungsdruck durch Vorgesetzte.'],
    massnahmen_allg: ['Aufgaben neu verteilen.', 'Schichtplan anpassen.', 'Kapazitäten regelmäßig besprechen.'],
    massnahmen: { energie: ['Bereitschaftsdienste fair verteilen.'], gala: ['Saisonarbeitskräfte frühzeitig einplanen.'], verkehr: ['Einsatzplanung transparent gestalten.'] },
  },
  F10: {
    grunde: ['Vorgesetzte kommunizieren zu wenig.', 'Beschäftigte haben nicht die richtigen Arbeitsmittel.'],
    massnahmen_allg: ['Kommunikationsstrukturen verbessern.', 'Arbeitsmittel bereitstellen.', 'Klare Zuständigkeiten definieren.'],
    massnahmen: { energie: ['Leitstelle-Kommunikation standardisieren.'], gala: [], verkehr: ['Funkkommunikation und Leitstellen-Protokolle prüfen.'] },
  },
  F11: {
    grunde: ['Häufige Störungen durch Kolleg:innen oder Kund:innen.', 'Schlechte Arbeitsorganisation.'],
    massnahmen_allg: ['Ruhige Arbeitszeiten einführen.', 'Störungsquellen reduzieren.', 'Fokuszeiten vereinbaren.'],
    massnahmen: { energie: [], gala: [], verkehr: ['Fahrgastanfragen vs. Fahrsicherheit klar priorisieren.'] },
  },
  F12: {
    grunde: ['Lärm, Hitze, Kälte, Schmutz am Arbeitsplatz.', 'Fehlende Schutzausrüstung.'],
    massnahmen_allg: ['Gefährdungsbeurteilung durchführen.', 'Persönliche Schutzausrüstung bereitstellen.', 'Technische Maßnahmen prüfen.'],
    massnahmen: { energie: ['Lärm- und Hitzeschutz bei Outdoor-Anlagen prüfen.'], gala: ['Witterungsschutzkleidung bereitstellen. Sonnenschutz im Sommer sicherstellen.'], verkehr: ['Fahrzeugklimatisierung und Lärmschutz im Fahrerhaus prüfen.'] },
  },
  F13: {
    grunde: ['Körperlich schwere Tätigkeiten ohne Hilfsmittel.', 'Fehlende ergonomische Ausstattung.'],
    massnahmen_allg: ['Ergonomische Hilfsmittel einsetzen.', 'Hebe- und Tragehilfen bereitstellen.', 'Regelmäßige Pausen einplanen.'],
    massnahmen: { energie: [], gala: ['Hebe- und Tragehilfen für schwere Pflanzgefäße und Materialien.', 'Maschinenunterstützung bei Erdarbeiten prüfen.'], verkehr: ['Ergonomische Fahrersitze und Einstiegshilfen prüfen.'] },
  },
  F14: {
    grunde: ['Starre Arbeitsvorgaben.', 'Fehlender Vertrauensrahmen.'],
    massnahmen_allg: ['Mehr Handlungsspielraum ermöglichen.', 'Vertrauensarbeitszeit einführen.', 'Eigenverantwortung stärken.'],
    massnahmen: { energie: [], gala: [], verkehr: [] },
  },
  F17: {
    grunde: ['Führungsstil wenig unterstützend.', 'Fehlende Rückmeldung.'],
    massnahmen_allg: ['Führungskräfteentwicklung.', 'Regelmäßige Mitarbeitergespräche.', 'Feedback-Kultur etablieren.'],
    massnahmen: { energie: [], gala: [], verkehr: [] },
  },
  F23: {
    grunde: ['Intransparente Kommunikation.', 'Entscheidungen werden nicht erklärt.'],
    massnahmen_allg: ['Regelmäßige Betriebsversammlungen.', 'Transparente Kommunikationswege schaffen.', 'Mitarbeitende bei Entscheidungen einbeziehen.'],
    massnahmen: { energie: [], gala: [], verkehr: [] },
  },
};

export const KFZA_SECTOR_NAMES: Record<string, string> = {
  energie: 'Energie',
  gala: 'Garten- und Landschaftsbau',
  verkehr: 'Verkehr',
  '': 'Allgemein',
};
