import { VersionInfo, IMPOSSIBLE } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '13.3.0:1',
  releaseNotes: {
    en_US: 'Maintenance update. No configuration changes are needed.',
    es_ES:
      'Actualización de mantenimiento. No es necesario cambiar la configuración.',
    de_DE:
      'Wartungsupdate. Es sind keine Konfigurationsänderungen erforderlich.',
    pl_PL: 'Aktualizacja serwisowa. Nie trzeba zmieniać konfiguracji.',
    fr_FR:
      'Mise à jour de maintenance. Aucun changement de configuration n’est nécessaire.',
  },
  migrations: {
    up: async () => {},
    down: IMPOSSIBLE,
  },
})
