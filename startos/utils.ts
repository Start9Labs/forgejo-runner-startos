import {
  mainHostId as forgejoHostId,
  uiPort,
} from 'forgejo-startos/startos/utils'
import { sdk } from './sdk'
import { i18n } from './i18n'
import {
  DEFAULT_RUNNER_LABELS,
  KVM_PROBE,
  guestDiskGiB,
  guestResources,
  resolveRunnerLabels,
  resolveRunnerExecution,
  resolveIncusAddress,
  incusConnectionSubpath,
  enrollIncusConnection,
  readIncusArchitecture,
  INCUS_DIR,
  INCUS_SUBPATH,
  incusCleanupEnv,
  type Execution,
} from '../runtime'

export {
  DEFAULT_RUNNER_LABELS,
  EMULATION_IMAGE,
  ROOT_CA_PATH,
  installRootCa,
  installLocalHosts,
} from '../runtime'

// Means a 4 GB device: StartOS reserves 1 GiB before reporting service RAM.
export const MIN_MEMORY_BYTES = 1.5 * 1024 ** 3
export const MIN_CPU_CORES = 2
export const DATA_DIR = '/data'
export const SCRATCH_DIR = '/scratch'
export const JOB_SCRATCH_DIR = `${SCRATCH_DIR}/jobs`
export const RUNTIME_DIR = `${SCRATCH_DIR}/run`
export const DOCKER_HOST = `unix://${RUNTIME_DIR}/docker.sock`
export type RunnerSettings = {
  labels: string
  emulation: boolean
}

export const mount = sdk.Mounts.of()
  .mountVolume({
    volume: sdk.volumes.main,
    subpath: null,
    mountpoint: DATA_DIR,
    readonly: false,
  })
  .mountVolume({
    volume: sdk.volumes.scratch,
    subpath: null,
    mountpoint: SCRATCH_DIR,
    readonly: false,
  })

export function remoteForgejoUrl(url: string) {
  return url.trim().replace(/\/+$/, '')
}

// Job containers on remote engines do not inherit the StartOS resolver.
export async function forgejoConnection(
  effects: Parameters<typeof sdk.SubContainer.of>[0],
  remoteUrl: string,
) {
  if (remoteUrl) return { url: remoteUrl, localHosts: [] as string[] }
  const bridge = await sdk.host
    .getBridgeAddress(effects, {
      packageId: 'forgejo',
      hostId: forgejoHostId,
      internalPort: uiPort,
      ssl: false,
    })
    .const()
  if (!bridge)
    throw new Error(
      i18n(
        'Forgejo is not yet reachable on the internal network. The runner will connect once its Forgejo dependency is running.',
      ),
    )
  const url = `http://${bridge}`
  const bridgeHostname = new URL(url).hostname
  const osIp = await sdk.getOsIp(effects)
  const localHosts = await sdk.host
    .get(effects, { packageId: 'forgejo', hostId: forgejoHostId }, (host) =>
      [
        ...new Set([
          bridgeHostname,
          ...Object.values(host?.bindings[uiPort]?.interfaces ?? {})
            .flatMap((iface) =>
              iface.addressInfo
                .filter({ kind: 'mdns' })
                .format('hostname-info'),
            )
            .map(({ hostname }) => hostname),
        ]),
      ]
        .sort()
        .map((hostname) => `${hostname}:${osIp}`),
    )
    .const()
  return { url, localHosts }
}

export function runnerBackend(execution: Execution, available: boolean) {
  const resolved = resolveRunnerExecution(execution, available)
  if ('error' in resolved) throw new Error(i18n(resolved.error))
  return resolved.backend
}

function incusFailure(failure: {
  error: Parameters<typeof i18n>[0]
  detail?: string
}) {
  const message = i18n(failure.error)
  return new Error(failure.detail ? `${message}: ${failure.detail}` : message)
}

export function incusAddress(address: string) {
  const resolved = resolveIncusAddress(address)
  if ('error' in resolved) throw incusFailure(resolved)
  return resolved.address
}

function connectionSubpath(connectionId: string) {
  const subpath = incusConnectionSubpath(connectionId)
  if (!subpath) {
    throw new Error(
      i18n('Enter a trust token to connect this runner to the Incus server'),
    )
  }
  return subpath
}

function incusSubcontainer<T>(
  effects: Parameters<typeof sdk.SubContainer.of>[0],
  readonly: boolean,
  name: string,
  subpath: string,
  fn: (
    subcontainer: Parameters<
      Parameters<typeof sdk.SubContainer.withTemp>[4]
    >[0],
  ) => Promise<T>,
) {
  return sdk.SubContainer.withTemp(
    effects,
    { imageId: 'main' },
    sdk.Mounts.of().mountVolume({
      volume: sdk.volumes.main,
      subpath,
      mountpoint: INCUS_DIR,
      readonly,
    }),
    name,
    fn,
  )
}

export async function enrollIncus(
  effects: Parameters<typeof sdk.SubContainer.of>[0],
  settings: Parameters<typeof enrollIncusConnection>[1],
) {
  const result = await incusSubcontainer(
    effects,
    false,
    'incus-enrollment',
    INCUS_SUBPATH,
    (subcontainer) => enrollIncusConnection(subcontainer, settings),
  )
  if ('error' in result) throw incusFailure(result)
  return result
}

export async function incusArchitecture(
  effects: Parameters<typeof sdk.SubContainer.of>[0],
  connectionId: string,
) {
  const result = await incusSubcontainer(
    effects,
    true,
    'incus-architecture',
    connectionSubpath(connectionId),
    (subcontainer) => readIncusArchitecture(subcontainer, INCUS_DIR),
  )
  if ('error' in result) throw incusFailure(result)
  return result.architecture
}

export async function virtualizationAvailable(
  effects: Parameters<typeof sdk.SubContainer.of>[0],
) {
  const result = await sdk.SubContainer.withTemp(
    effects,
    { imageId: 'main' },
    sdk.Mounts.of(),
    'virtualization-availability',
    (subcontainer) =>
      subcontainer.exec(['sh', '-ec', KVM_PROBE], {
        user: 'root',
        timeout: 5000,
      }),
  )
  return result.exitCode === 0
}

export async function vmDiskSize(
  effects: Parameters<typeof sdk.SubContainer.of>[0],
  capacity: number,
) {
  const result = await sdk.SubContainer.withTemp(
    effects,
    { imageId: 'main' },
    sdk.Mounts.of().mountVolume({
      volume: sdk.volumes.scratch,
      subpath: null,
      mountpoint: '/scratch',
      readonly: false,
    }),
    'vm-disk-budget',
    (subcontainer) =>
      subcontainer.execFail(['df', '-Pm', '/scratch'], {
        user: 'root',
        timeout: 5000,
      }),
  )
  const availableMiB = Number(
    String(result.stdout).trim().split('\n')[1]?.trim().split(/\s+/)[3],
  )
  const diskGiB = guestDiskGiB(availableMiB, capacity)
  if (!diskGiB) {
    throw new Error(
      i18n(
        'Insufficient scratch space: each VM needs at least 8 GiB of disk space within the guest-disk budget.',
      ),
    )
  }
  return diskGiB
}

export function vmResources(capacity: number) {
  const resources = guestResources(capacity)
  if (!resources) {
    throw new Error(
      i18n(
        'Too many concurrent jobs: each VM needs at least 512 MiB of guest RAM.',
      ),
    )
  }
  return resources
}

export function runnerLabels(settings: RunnerSettings, architecture?: string) {
  const resolved = resolveRunnerLabels(settings, architecture)
  if (resolved.error) throw new Error(i18n(resolved.error))
  return resolved.labels
}

export function runnerInput() {
  const { Value, Variants, InputSpec } = sdk
  return {
    forgejo: Value.union({
      name: i18n('Forgejo Instance'),
      description: i18n(
        'The Forgejo this runner takes jobs from: the one installed on this server, or one running elsewhere.',
      ),
      default: 'local',
      variants: Variants.of({
        local: { name: i18n('This server'), spec: InputSpec.of({}) },
        remote: {
          name: i18n('Remote server'),
          spec: InputSpec.of({
            url: Value.text({
              name: i18n('Forgejo URL'),
              description: i18n(
                'The address of the remote Forgejo, as its users open it, for example https://forge.example.com. An HTTPS address needs a publicly trusted certificate, and the address must be reachable from this server and from job containers.',
              ),
              required: true,
              default: null,
              inputmode: 'url',
              patterns: [
                {
                  regex: '^https?://[^\\s"\'\\\\/?#]+(/[^\\s"\'\\\\?#]*)?$',
                  description: i18n(
                    'Must be an http:// or https:// address with no query or fragment',
                  ),
                },
              ],
            }),
          }),
        },
      }),
    }),
    runnerUuid: Value.text({
      name: i18n('Runner UUID'),
      description: i18n(
        'The runner UUID shown by Forgejo when you create a runner, under Site/Org/Repo Settings → Actions → Runners → Create new Runner.',
      ),
      required: true,
      default: null,
    }),
    runnerToken: Value.text({
      name: i18n('Runner Token'),
      description: i18n(
        'The runner token shown alongside the UUID on the same Forgejo "Create new Runner" screen.',
      ),
      required: true,
      default: null,
      masked: true,
    }),
    labels: Value.text({
      name: i18n('Labels'),
      description: i18n(
        'Runner labels must use name:docker://image. Host labels are not allowed.',
      ),
      required: true,
      default: DEFAULT_RUNNER_LABELS,
    }),
    capacity: Value.number({
      name: i18n('Concurrent Jobs'),
      description: i18n(
        'Maximum concurrent assignments. Reusable-workflow jobs run sequentially within each assignment. Local VMs share one guest-memory pool; a job may wait for memory.',
      ),
      required: true,
      default: 1,
      min: 1,
      max: 64,
      integer: true,
    }),
    emulation: Value.toggle({
      name: i18n('Enable Emulation'),
      description: i18n(
        'Also serve jobs for the other CPU architecture, run under emulation (much slower than native). Appends a foreign-architecture label pinned to that platform; prefer a native runner per architecture for regular builds.',
      ),
      default: false,
    }),
  }
}

function incusRecordMounts() {
  return sdk.Mounts.of()
    .mountVolume({
      volume: sdk.volumes.scratch,
      subpath: './vm-workers',
      mountpoint: '/workers',
      readonly: false,
    })
    .mountVolume({
      volume: sdk.volumes.scratch,
      subpath: './vm-preparation/runtime',
      mountpoint: '/preparation',
      readonly: false,
    })
}

/** A cleanup subcontainer and its environment; null when no retired Incus instance is recorded. */
export async function incusCleanup(
  effects: Parameters<typeof sdk.SubContainer.of>[0],
  execution: Execution,
  capacity: number,
) {
  const env = incusCleanupEnv(execution, capacity)
  const listed = await sdk.SubContainer.withTemp(
    effects,
    { imageId: 'main' },
    incusRecordMounts(),
    'incus-cleanup-list',
    (subcontainer) =>
      subcontainer.execFail(['/usr/local/bin/incus-cleanup.sh', 'list'], {
        user: 'root',
        env,
        timeout: 10000,
      }),
  )
  if (!String(listed.stdout).trim()) return null
  const subcontainer = sdk.SubContainer.of(
    effects,
    { imageId: 'main' },
    incusRecordMounts().mountVolume({
      volume: sdk.volumes.main,
      subpath: INCUS_SUBPATH,
      mountpoint: INCUS_DIR,
      readonly: true,
    }),
    'incus-cleanup',
  )
  return { subcontainer, env }
}
