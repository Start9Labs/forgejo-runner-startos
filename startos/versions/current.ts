import { VersionInfo, IMPOSSIBLE } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '13.3.0:1',
  releaseNotes: {
    en_US:
      'Requires StartOS 0.4.3 or later. Internal update to the latest StartOS packaging tools, keeping the runner compatible with the current Forgejo package. No change to how the runner works.',
    es_ES:
      'Requiere StartOS 0.4.3 o posterior. Actualización interna a las últimas herramientas de empaquetado de StartOS, que mantiene el runner compatible con el paquete actual de Forgejo. El funcionamiento del runner no cambia.',
    de_DE:
      'Erfordert StartOS 0.4.3 oder neuer. Interne Aktualisierung auf die neuesten StartOS-Paketierungswerkzeuge, damit der Runner mit dem aktuellen Forgejo-Paket kompatibel bleibt. Die Funktionsweise des Runners ändert sich nicht.',
    pl_PL:
      'Wymaga StartOS 0.4.3 lub nowszego. Wewnętrzna aktualizacja do najnowszych narzędzi pakowania StartOS, dzięki której runner pozostaje zgodny z bieżącym pakietem Forgejo. Sposób działania runnera się nie zmienia.',
    fr_FR:
      "Nécessite StartOS 0.4.3 ou une version ultérieure. Mise à jour interne vers les derniers outils d'empaquetage de StartOS, qui maintient le runner compatible avec le paquet Forgejo actuel. Le fonctionnement du runner ne change pas.",
  },
  migrations: {
    up: async () => {},
    down: IMPOSSIBLE,
  },
})
