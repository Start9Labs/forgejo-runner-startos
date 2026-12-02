import { VersionInfo, IMPOSSIBLE, FileHelper, z } from '@start9labs/start-sdk'
import { storeJson } from '../fileModels/store.json'
import { sdk } from '../sdk'

const legacyStore = FileHelper.json(
  { base: sdk.volumes.main, subpath: './store.json' },
  z.looseObject({
    virtualization: z.boolean().optional(),
    execution: z.string().optional(),
  }),
)

export const current = VersionInfo.of({
  version: '13.3.0:0',
  releaseNotes: {
    en_US: `Updated Forgejo Runner to 13.3.0.

- Security: step script file names no longer include workflow-supplied text
- Security: oversized workflow expressions are rejected instead of exhausting resources
- Security: updated Go toolchain and dependencies
- Fix: secret masking no longer slows down workflows that nest composite actions
- Job VMs use an updated Debian 13 image. The first job after updating waits while the VM image is prepared again.

[Full release notes](https://code.forgejo.org/forgejo/runner/releases/tag/v13.3.0)`,
    es_ES: `Forgejo Runner actualizado a 13.3.0.

- Seguridad: los nombres de archivo de los scripts de los pasos ya no incluyen texto proporcionado por el flujo de trabajo
- Seguridad: las expresiones de flujo de trabajo demasiado grandes se rechazan en lugar de agotar los recursos
- Seguridad: cadena de herramientas de Go y dependencias actualizadas
- Corrección: el enmascaramiento de secretos ya no ralentiza los flujos de trabajo que anidan acciones compuestas
- Las VM de los trabajos usan una imagen de Debian 13 actualizada. El primer trabajo tras la actualización espera mientras se vuelve a preparar la imagen de la VM.

[Notas completas de la versión](https://code.forgejo.org/forgejo/runner/releases/tag/v13.3.0)`,
    de_DE: `Forgejo Runner auf 13.3.0 aktualisiert.

- Sicherheit: Dateinamen von Schrittskripten enthalten keinen vom Workflow gelieferten Text mehr
- Sicherheit: Übergroße Workflow-Ausdrücke werden abgelehnt, statt Ressourcen zu erschöpfen
- Sicherheit: Go-Toolchain und Abhängigkeiten aktualisiert
- Behoben: Das Maskieren von Geheimnissen verlangsamt Workflows mit verschachtelten Composite-Actions nicht mehr
- Job-VMs verwenden ein aktualisiertes Debian-13-Image. Der erste Job nach dem Update wartet, während das VM-Image neu vorbereitet wird.

[Vollständige Versionshinweise](https://code.forgejo.org/forgejo/runner/releases/tag/v13.3.0)`,
    pl_PL: `Zaktualizowano Forgejo Runner do wersji 13.3.0.

- Bezpieczeństwo: nazwy plików skryptów kroków nie zawierają już tekstu dostarczonego przez przepływ pracy
- Bezpieczeństwo: zbyt duże wyrażenia przepływu pracy są odrzucane zamiast wyczerpywać zasoby
- Bezpieczeństwo: zaktualizowano zestaw narzędzi Go i zależności
- Poprawka: maskowanie sekretów nie spowalnia już przepływów pracy zagnieżdżających akcje złożone
- Maszyny wirtualne zadań używają zaktualizowanego obrazu Debian 13. Pierwsze zadanie po aktualizacji czeka, aż obraz maszyny wirtualnej zostanie ponownie przygotowany.

[Pełne informacje o wydaniu](https://code.forgejo.org/forgejo/runner/releases/tag/v13.3.0)`,
    fr_FR: `Forgejo Runner mis à jour vers 13.3.0.

- Sécurité : les noms de fichiers des scripts d'étape n'incluent plus de texte fourni par le workflow
- Sécurité : les expressions de workflow trop volumineuses sont rejetées au lieu d'épuiser les ressources
- Sécurité : chaîne d'outils Go et dépendances mises à jour
- Correction : le masquage des secrets ne ralentit plus les workflows qui imbriquent des actions composites
- Les VM des tâches utilisent une image Debian 13 mise à jour. La première tâche après la mise à jour attend que l'image de la VM soit de nouveau préparée.

[Notes de version complètes](https://code.forgejo.org/forgejo/runner/releases/tag/v13.3.0)`,
  },
  migrations: {
    up: async ({ effects }) => {
      const store = await legacyStore.read().once()
      if (store && !store.execution && store.virtualization === false) {
        await storeJson.merge(effects, { execution: 'container' })
      }
    },
    down: IMPOSSIBLE,
  },
})
