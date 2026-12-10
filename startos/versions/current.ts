import { VersionInfo, IMPOSSIBLE, FileHelper, z } from '@start9labs/start-sdk'
import { storeJson } from '../fileModels/store.json'
import { sdk } from '../sdk'
import { legacyExecution } from '../../runtime'

const legacyStore = FileHelper.json(
  { base: sdk.volumes.main, subpath: './store.json' },
  z.looseObject({
    virtualization: z.boolean().optional(),
    execution: z.string().optional(),
  }),
)

export const current = VersionInfo.of({
  version: '13.3.0:1',
  releaseNotes: {
    en_US: `Updated Forgejo Runner to 13.3.0.

**Features**

- Jobs can now run in disposable VMs on a remote Incus server. Configure replaces the Virtualization switch with an Execution choice: Local VMs, Local containers or Remote Incus. Existing settings keep their mode.

**Security**

- Step script file names no longer include workflow-supplied text.
- Oversized workflow expressions are rejected instead of exhausting resources.
- Updated Go toolchain and dependencies.

**Fixes**

- Secret masking no longer slows down workflows that nest composite actions.
- Job VMs use an updated Debian 13 image. The first job after updating waits while the VM image is prepared again.

[Full release notes](https://code.forgejo.org/forgejo/runner/releases/tag/v13.3.0)`,
    es_ES: `Forgejo Runner actualizado a 13.3.0.

**Funciones**

- Los trabajos ahora pueden ejecutarse en máquinas virtuales desechables en un servidor Incus remoto. Configurar sustituye el interruptor Virtualización por una opción de Ejecución: VM locales, Contenedores locales o Incus remoto. La configuración existente conserva su modo.

**Seguridad**

- Los nombres de archivo de los scripts de los pasos ya no incluyen texto proporcionado por el flujo de trabajo.
- Las expresiones de flujo de trabajo demasiado grandes se rechazan en lugar de agotar los recursos.
- Cadena de herramientas de Go y dependencias actualizadas.

**Correcciones**

- El enmascaramiento de secretos ya no ralentiza los flujos de trabajo que anidan acciones compuestas.
- Las VM de los trabajos usan una imagen de Debian 13 actualizada. El primer trabajo tras la actualización espera mientras se vuelve a preparar la imagen de la VM.

[Notas completas de la versión](https://code.forgejo.org/forgejo/runner/releases/tag/v13.3.0)`,
    de_DE: `Forgejo Runner auf 13.3.0 aktualisiert.

**Funktionen**

- Jobs können jetzt in Einweg-VMs auf einem entfernten Incus-Server laufen. Konfigurieren ersetzt den Schalter Virtualisierung durch eine Auswahl unter Ausführung: Lokale VMs, Lokale Container oder Entferntes Incus. Bestehende Einstellungen behalten ihren Modus.

**Sicherheit**

- Dateinamen von Schrittskripten enthalten keinen vom Workflow gelieferten Text mehr.
- Übergroße Workflow-Ausdrücke werden abgelehnt, statt Ressourcen zu erschöpfen.
- Go-Toolchain und Abhängigkeiten aktualisiert.

**Fehlerbehebungen**

- Das Maskieren von Geheimnissen verlangsamt Workflows mit verschachtelten Composite-Actions nicht mehr.
- Job-VMs verwenden ein aktualisiertes Debian-13-Image. Der erste Job nach dem Update wartet, während das VM-Image neu vorbereitet wird.

[Vollständige Versionshinweise](https://code.forgejo.org/forgejo/runner/releases/tag/v13.3.0)`,
    pl_PL: `Zaktualizowano Forgejo Runner do wersji 13.3.0.

**Funkcje**

- Zadania mogą teraz działać w jednorazowych maszynach wirtualnych na zdalnym serwerze Incus. Konfiguracja zastępuje przełącznik Wirtualizacja wyborem Wykonanie: Lokalne VM, Lokalne kontenery lub Zdalny Incus. Istniejące ustawienia zachowują swój tryb.

**Bezpieczeństwo**

- Nazwy plików skryptów kroków nie zawierają już tekstu dostarczonego przez przepływ pracy.
- Zbyt duże wyrażenia przepływu pracy są odrzucane zamiast wyczerpywać zasoby.
- Zaktualizowano zestaw narzędzi Go i zależności.

**Poprawki**

- Maskowanie sekretów nie spowalnia już przepływów pracy zagnieżdżających akcje złożone.
- Maszyny wirtualne zadań używają zaktualizowanego obrazu Debian 13. Pierwsze zadanie po aktualizacji czeka, aż obraz maszyny wirtualnej zostanie ponownie przygotowany.

[Pełne informacje o wydaniu](https://code.forgejo.org/forgejo/runner/releases/tag/v13.3.0)`,
    fr_FR: `Forgejo Runner mis à jour vers 13.3.0.

**Fonctionnalités**

- Les tâches peuvent désormais s'exécuter dans des VM jetables sur un serveur Incus distant. Configurer remplace l'interrupteur Virtualisation par un choix d'Exécution : VM locales, Conteneurs locaux ou Incus distant. Les réglages existants conservent leur mode.

**Sécurité**

- Les noms de fichiers des scripts d'étape n'incluent plus de texte fourni par le workflow.
- Les expressions de workflow trop volumineuses sont rejetées au lieu d'épuiser les ressources.
- Chaîne d'outils Go et dépendances mises à jour.

**Corrections**

- Le masquage des secrets ne ralentit plus les workflows qui imbriquent des actions composites.
- Les VM des tâches utilisent une image Debian 13 mise à jour. La première tâche après la mise à jour attend que l'image de la VM soit de nouveau préparée.

[Notes de version complètes](https://code.forgejo.org/forgejo/runner/releases/tag/v13.3.0)`,
  },
  migrations: {
    up: async ({ effects }) => {
      const store = await legacyStore.read().once()
      const execution = store && legacyExecution(store)
      if (execution) await storeJson.merge(effects, { execution })
    },
    down: IMPOSSIBLE,
  },
})
