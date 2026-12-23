import {
  exportProfile,
  importProfile,
  deriveProfileFileName
} from './profileManager';

it('leaves the language unset for a legacy profile and preserves explicit choices', () => {
  expect(importProfile({ entranceId: 1 }).state.documentLanguage).toBeNull();
  expect(
    importProfile({ entranceId: 1, documentLanguage: 'spa' }).state
      .documentLanguage
  ).toBe('spa');
});

describe('exportProfile', () => {
  it('restores a selected point by id from the saved profile', () => {
    const context = {
      locationMode: 'existingPoint',
      pointId: 9
    };
    const profile = exportProfile({ context });
    expect(profile.pointId).toBe(9);
    expect(importProfile(profile).state.context).toMatchObject(context);
  });

  it('produces expected JSON shape from a complete state', () => {
    const state = {
      encoding: 'UTF-8',
      headerRow: 2,
      skipFirstRows: 3,
      skipLastRows: 1,
      numberLocale: 'en',
      samplingIntervalSeconds: 900,
      confirmedDevice: { id: 'd1', name: 'Logger A' },
      sensorConfigs: [{ id: 'sc1', deviceId: 'd1', quantityKindId: 1 }],
      columnMappings: [
        {
          columnIndex: 0,
          role: 'timestamp',
          timestampType: 'datetime',
          timezone: 'Europe/Paris',
          dateFormat: 'DD/MM/YYYY HH:mm:ss'
        },
        {
          columnIndex: 1,
          role: 'measurement',
          sensorConfigurationId: 'sc1',
          mediumId: 2
        },
        { columnIndex: 2, role: 'excluded' }
      ],
      context: {
        locationMode: 'newPoint',
        newPoint: {
          label: ' Salle du Chaos ',
          association: { type: 'network', id: 42 },
          underground: false,
          latitude: '43,123',
          longitude: '2.987',
          description: ' **Station**\n\nTest  '
        },
        authorIds: [7],
        licenseId: 1,
        documentTitle: 'Temp Jan 2024',
        observationName: 'Campaign Jan 2024',
        dataQuality: 'raw'
      }
    };

    const profile = exportProfile(state);

    expect(profile.encoding).toBe('UTF-8');
    expect(profile.headerRow).toBe(3);
    expect(profile.skipFirstRows).toBe(3);
    expect(profile.skipLastRows).toBe(1);
    expect(profile.numberLocale).toBe('en');
    expect(profile.samplingIntervalSeconds).toBe(900);
    expect(profile.timezone).toBe('Europe/Paris');
    expect(profile.dateFormat).toBe('DD/MM/YYYY HH:mm:ss');
    expect(profile.newPoint).toEqual({
      label: 'Salle du Chaos',
      networkId: 42,
      underground: false,
      latitude: 43.123,
      longitude: 2.987,
      description: '**Station**\n\nTest'
    });
    for (const key of [
      'caveId',
      'pointLabel',
      'pointId',
      'latitude',
      'longitude',
      'locationMode'
    ])
      expect(profile).not.toHaveProperty(key);
    expect(profile.authorIds).toEqual([7]);
    expect(profile.licenseId).toBe(1);
    expect(profile.documentTitle).toBe('Temp Jan 2024');
    expect(profile.observationName).toBe('Campaign Jan 2024');
    expect(profile.dataQuality).toBe('raw');
    expect(profile.deviceId).toBe('d1');
    expect(profile.confirmedDevice).toBeUndefined();
    expect(profile.sensorConfigs).toBeUndefined();
    expect(profile.columnMappings).toEqual([
      {
        columnIndex: 0,
        role: 'timestamp',
        timestampType: 'datetime'
      },
      {
        columnIndex: 1,
        role: 'measurement',
        sensorConfigurationId: 'sc1',
        mediumId: 2
      },
      { columnIndex: 2, role: 'excluded' }
    ]);
  });

  it('omits samplingIntervalSeconds when it is null', () => {
    const state = {
      encoding: 'UTF-8',
      headerRow: 0,
      skipLastRows: 0,
      numberLocale: 'en',
      samplingIntervalSeconds: null,
      columnMappings: [],
      context: {}
    };

    const profile = exportProfile(state);

    expect(profile).not.toHaveProperty('samplingIntervalSeconds');
  });

  it('omits samplingIntervalSeconds when it is undefined', () => {
    const state = {
      encoding: 'UTF-8',
      headerRow: 0,
      skipLastRows: 0,
      numberLocale: 'en',
      columnMappings: [],
      context: {}
    };

    const profile = exportProfile(state);

    expect(profile).not.toHaveProperty('samplingIntervalSeconds');
  });
});

describe('importProfile', () => {
  it('restores all fields from valid JSON', () => {
    const json = {
      encoding: 'windows-1252',
      headerRow: 3,
      skipLastRows: 2,
      numberLocale: 'fr',
      samplingIntervalSeconds: 600,
      columnMappings: [
        { columnIndex: 0, role: 'timestamp', timestampType: 'datetime' }
      ],
      deviceId: 'd1',
      entranceId: 10,
      pointLabel: 'Point A',
      latitude: '45.0',
      longitude: '3.0',
      authorId: 5,
      licenseId: 2,
      documentTitle: 'My Doc',
      observationName: 'Obs 1',
      dataQuality: 'validated'
    };

    const result = importProfile(json);

    expect(result.ok).toBe(true);
    expect(result.state.encoding).toBe('windows-1252');
    expect(result.state.headerRow).toBe(2);
    expect(result.state.skipLastRows).toBe(2);
    expect(result.state.numberLocale).toBe('fr');
    expect(result.state.samplingIntervalSeconds).toBe(600);
    expect(result.state.columnMappings).toEqual([
      { columnIndex: 0, role: 'timestamp', timestampType: 'datetime' }
    ]);
    expect(result.state.deviceId).toBe('d1');
    expect(result.state.context).toMatchObject({
      locationMode: 'existingPoint',
      pointId: null,
      association: { type: 'entrance', id: 10 },
      legacyLabel: 'Point A',
      newPoint: {
        label: 'Point A',
        underground: null,
        latitude: '45.0',
        longitude: '3.0',
        association: { type: 'entrance', id: 10 }
      },
      authorIds: [5],
      licenseId: 2,
      documentTitle: 'My Doc',
      observationName: 'Obs 1',
      dataQuality: 'validated'
    });
  });

  it('rejects invalid point identifiers instead of falling back to manual creation', () => {
    expect(importProfile({ pointId: -1, pointLabel: 'Station' }).ok).toBe(
      false
    );
  });

  it('returns { ok: false } for null input', () => {
    const result = importProfile(null);

    expect(result.ok).toBe(false);
    expect(result.error).toBeDefined();
  });

  it('returns { ok: false } for undefined input', () => {
    const result = importProfile(undefined);

    expect(result.ok).toBe(false);
    expect(result.error).toBeDefined();
  });

  it('returns { ok: false } for an array input', () => {
    const result = importProfile([1, 2, 3]);

    expect(result.ok).toBe(false);
    expect(result.error).toBeDefined();
  });

  it('returns { ok: false } for a non-object input', () => {
    const result = importProfile('not json');

    expect(result.ok).toBe(false);
    expect(result.error).toBeDefined();
  });

  it('ignores unknown keys without throwing', () => {
    const json = {
      encoding: 'UTF-8',
      headerRow: 0,
      skipLastRows: 0,
      numberLocale: 'en',
      columnMappings: [],
      unknownKey1: 'hello',
      anotherUnknownKey: { nested: true },
      futureFeatureFlag: 42
    };

    const result = importProfile(json);

    expect(result.ok).toBe(true);
    expect(result.state).not.toHaveProperty('unknownKey1');
    expect(result.state).not.toHaveProperty('anotherUnknownKey');
    expect(result.state).not.toHaveProperty('futureFeatureFlag');
  });

  it('does not include samplingIntervalSeconds when absent from JSON', () => {
    const json = {
      encoding: 'UTF-8',
      headerRow: 0,
      skipLastRows: 0,
      numberLocale: 'en',
      columnMappings: []
    };

    const result = importProfile(json);

    expect(result.ok).toBe(true);
    expect(result.state).not.toHaveProperty('samplingIntervalSeconds');
  });
});

describe('deriveProfileFileName', () => {
  it('strips spaces and appends _profile.json', () => {
    expect(deriveProfileFileName('Salle du Chaos')).toBe(
      'SalleduChaos_profile.json'
    );
  });

  it('strips special characters', () => {
    expect(deriveProfileFileName('Point #1 (test)')).toBe(
      'Point1test_profile.json'
    );
  });

  it('preserves hyphens and underscores', () => {
    expect(deriveProfileFileName('my-point_label')).toBe(
      'my-point_label_profile.json'
    );
  });

  it('handles an empty string', () => {
    expect(deriveProfileFileName('')).toBe('_profile.json');
  });

  it('handles null/undefined gracefully', () => {
    expect(deriveProfileFileName(null)).toBe('_profile.json');
    expect(deriveProfileFileName(undefined)).toBe('_profile.json');
  });

  it('transliterates accented characters', () => {
    expect(deriveProfileFileName('Grotte été')).toBe('Grotteete_profile.json');
  });

  it('transliterates French accented characters', () => {
    expect(deriveProfileFileName('Salle des Échos')).toBe(
      'SalledesEchos_profile.json'
    );
  });
});
