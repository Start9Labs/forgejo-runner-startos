import { VersionInfo, IMPOSSIBLE } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '13.3.0:1',
  releaseNotes: {
    en_US:
      'Fixes a health-check hang that could prevent Forgejo Runner from stopping or restarting. For a local Forgejo instance, URLs the runner passes to workflows, including `GITHUB_SERVER_URL`, now use `startos.internal` instead of the bridge IP.',
    es_ES:
      'Corrige un bloqueo de la comprobación de estado que podía impedir detener o reiniciar Forgejo Runner. Para una instancia local de Forgejo, las URL que el ejecutor pasa a los flujos de trabajo, como `GITHUB_SERVER_URL`, ahora usan `startos.internal` en lugar de la IP del puente de red.',
    de_DE:
      'Behebt eine hängende Statusprüfung, die das Stoppen oder Neustarten von Forgejo Runner verhindern konnte. Bei einer lokalen Forgejo-Instanz enthalten die vom Runner an Workflows übergebenen URLs wie `GITHUB_SERVER_URL` nun `startos.internal` statt der IP-Adresse der Netzwerkbrücke.',
    pl_PL:
      'Naprawiono zawieszanie się kontroli stanu, które mogło uniemożliwić zatrzymanie lub ponowne uruchomienie Forgejo Runnera. W przypadku lokalnej instancji Forgejo adresy URL przekazywane do przepływów pracy, w tym `GITHUB_SERVER_URL`, używają teraz nazwy `startos.internal` zamiast adresu IP mostu sieciowego.',
    fr_FR:
      'Corrige un blocage du contrôle d’état qui pouvait empêcher l’arrêt ou le redémarrage de Forgejo Runner. Pour une instance Forgejo locale, les URL transmises par le runner aux workflows, dont `GITHUB_SERVER_URL`, utilisent désormais `startos.internal` au lieu de l’adresse IP du pont réseau.',
  },
  migrations: {
    up: async () => {},
    down: IMPOSSIBLE,
  },
})
