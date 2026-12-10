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
    en_US: `Jobs can now run in disposable VMs on a remote Incus server. Configure replaces the Virtualization switch with an Execution choice: Local VMs, Local containers or Remote Incus. Existing settings keep their mode.

On the first start after updating, Local VMs must prepare their guest image again before jobs can run.`,
    es_ES: `Los trabajos ahora pueden ejecutarse en máquinas virtuales desechables en un servidor Incus remoto. Configurar sustituye el interruptor Virtualización por una opción de Ejecución: VM locales, Contenedores locales o Incus remoto. La configuración existente conserva su modo.

En el primer inicio tras la actualización, se vuelve a preparar la imagen de las VM locales antes de ejecutar trabajos.`,
    de_DE: `Jobs können jetzt in Einweg-VMs auf einem entfernten Incus-Server laufen. Konfigurieren ersetzt den Schalter Virtualisierung durch eine Auswahl unter Ausführung: Lokale VMs, Lokale Container oder Entferntes Incus. Bestehende Einstellungen behalten ihren Modus.

Beim ersten Start nach dem Update wird das Abbild für lokale VMs erneut vorbereitet, bevor Jobs ausgeführt werden können.`,
    pl_PL: `Zadania mogą teraz działać w jednorazowych maszynach wirtualnych na zdalnym serwerze Incus. Konfiguracja zastępuje przełącznik Wirtualizacja wyborem Wykonanie: Lokalne VM, Lokalne kontenery lub Zdalny Incus. Istniejące ustawienia zachowują swój tryb.

Przy pierwszym uruchomieniu po aktualizacji obraz lokalnych maszyn wirtualnych jest przygotowywany ponownie, zanim zaczną się zadania.`,
    fr_FR: `Les tâches peuvent désormais s'exécuter dans des VM jetables sur un serveur Incus distant. Configurer remplace l'interrupteur Virtualisation par un choix d'Exécution : VM locales, Conteneurs locaux ou Incus distant. Les réglages existants conservent leur mode.

Au premier démarrage après la mise à jour, l'image des VM locales est préparée de nouveau avant l'exécution des tâches.`,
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
