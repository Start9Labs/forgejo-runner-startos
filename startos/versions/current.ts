import { VersionInfo, IMPOSSIBLE, FileHelper, z } from '@start9labs/start-sdk'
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
  version: '13.3.0:2',
  releaseNotes: {
    en_US: `Jobs can now run in disposable VMs on a remote Incus server. Configure replaces the Virtualization switch with an Execution choice: Local VMs, Local containers or Remote Incus. Existing settings keep their mode. Job containers now reach a workflow's \`services:\` containers by name, and Docker started inside a job resolves names through this server's DNS.

On the first start after updating, Local VMs must prepare their guest image again before jobs can run.`,
    es_ES: `Los trabajos ahora pueden ejecutarse en máquinas virtuales desechables en un servidor Incus remoto. Configurar sustituye el interruptor Virtualización por una opción de Ejecución: VM locales, Contenedores locales o Incus remoto. La configuración existente conserva su modo. Los contenedores de trabajo ahora acceden por nombre a los contenedores de \`services:\` de un flujo de trabajo, y Docker iniciado dentro de un trabajo resuelve nombres con el DNS de este servidor.

En el primer inicio tras la actualización, se vuelve a preparar la imagen de las VM locales antes de ejecutar trabajos.`,
    de_DE: `Jobs können jetzt in Einweg-VMs auf einem entfernten Incus-Server laufen. Konfigurieren ersetzt den Schalter Virtualisierung durch eine Auswahl unter Ausführung: Lokale VMs, Lokale Container oder Entferntes Incus. Bestehende Einstellungen behalten ihren Modus. Job-Container erreichen die \`services:\`-Container eines Workflows jetzt über ihren Namen, und innerhalb eines Jobs gestartetes Docker löst Namen über das DNS dieses Servers auf.

Beim ersten Start nach dem Update wird das Abbild für lokale VMs erneut vorbereitet, bevor Jobs ausgeführt werden können.`,
    pl_PL: `Zadania mogą teraz działać w jednorazowych maszynach wirtualnych na zdalnym serwerze Incus. Konfiguracja zastępuje przełącznik Wirtualizacja wyborem Wykonanie: Lokalne VM, Lokalne kontenery lub Zdalny Incus. Istniejące ustawienia zachowują swój tryb. Kontenery zadań łączą się teraz z kontenerami \`services:\` przepływu pracy po nazwie, a Docker uruchomiony w zadaniu rozwiązuje nazwy przez DNS tego serwera.

Przy pierwszym uruchomieniu po aktualizacji obraz lokalnych maszyn wirtualnych jest przygotowywany ponownie, zanim zaczną się zadania.`,
    fr_FR: `Les tâches peuvent désormais s'exécuter dans des VM jetables sur un serveur Incus distant. Configurer remplace l'interrupteur Virtualisation par un choix d'Exécution : VM locales, Conteneurs locaux ou Incus distant. Les réglages existants conservent leur mode. Les conteneurs de tâche joignent désormais les conteneurs \`services:\` d'un workflow par leur nom, et Docker lancé dans une tâche résout les noms via le DNS de ce serveur.

Au premier démarrage après la mise à jour, l'image des VM locales est préparée de nouveau avant l'exécution des tâches.`,
  },
  migrations: {
    up: async ({ effects }) => {
      const store = await legacyStore.read().once()
      const execution = store && legacyExecution(store)
      if (execution) await legacyStore.merge(effects, { execution })
    },
    down: IMPOSSIBLE,
  },
})
