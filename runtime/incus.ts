import { z } from '@start9labs/start-sdk'

export const INCUS_DIR = '/incus'
export const INCUS_SUBPATH = './incus'
export const INCUS_NAME_PATTERN = '[A-Za-z0-9][A-Za-z0-9_.-]*'
const INCUS_CONNECTION = /^[a-f0-9]{64}$/
const STAGED_DIR = '/run/incus-enrollment'
const KVM_UNAVAILABLE =
  'Local VMs are selected, but KVM is unavailable. Restore KVM access, or run Configure to select another execution mode.'
const INVALID_ADDRESS = 'The Incus address must be an https:// address'
const NOT_ENROLLED =
  'Enter a trust token to connect this runner to the Incus server'
const UNREACHABLE = 'Could not connect to the Incus server'

export const EXECUTIONS = ['vm', 'container', 'incus'] as const
export type Execution = (typeof EXECUTIONS)[number]

function incusJobResource(min: number, max: number, fallback: number) {
  return {
    input: { min, max, default: fallback, integer: true },
    schema: z.number().int().min(min).max(max).catch(fallback),
  }
}

/** Inclusive bounds and defaults for both forms and saved job resources. */
export const INCUS_JOB_RESOURCES = {
  cpuCores: incusJobResource(1, 256, 2),
  memoryGiB: incusJobResource(1, 1024, 4),
  diskGiB: incusJobResource(8, 4096, 32),
}

/** Saved Remote Incus settings; `fingerprint` and `connectionId` are empty until enrolled. */
export const incusSettingsShape = z.looseObject({
  url: z.string().catch(''),
  fingerprint: z.string().catch(''),
  connectionId: z.string().catch(''),
  project: z.string().catch('default'),
  profile: z.string().catch('default'),
  storagePool: z.string().catch(''),
  network: z.string().catch(''),
  cpuCores: INCUS_JOB_RESOURCES.cpuCores.schema,
  memoryGiB: INCUS_JOB_RESOURCES.memoryGiB.schema,
  diskGiB: INCUS_JOB_RESOURCES.diskGiB.schema,
})
export type IncusSettings = z.infer<typeof incusSettingsShape>
export const INCUS_DEFAULTS = incusSettingsShape.parse({})

/** The default execution mode when no choice has been saved. */
export function initialRunnerExecution(available: boolean): 'vm' | 'container' {
  return available ? 'vm' : 'container'
}

/** Local VMs without accessible KVM is an error, never container mode. */
export function resolveRunnerExecution(
  execution: Execution,
  available: boolean,
): { backend: Execution } | { error: typeof KVM_UNAVAILABLE } {
  if (execution === 'vm' && !available) {
    return {
      error: KVM_UNAVAILABLE,
    }
  }
  return { backend: execution }
}

/** The execution a pre-Execution settings file chose; null when none needs saving. */
export function legacyExecution(store: {
  virtualization?: unknown
  execution?: unknown
}) {
  return !store.execution && store.virtualization === false
    ? ('container' as const)
    : null
}

/** An https URL without a port means 443; a bare host means the Incus default, 8443. */
export function resolveIncusAddress(
  address: string,
): { address: string } | { error: typeof INVALID_ADDRESS } {
  const trimmed = address.trim().replace(/\/+$/, '')
  if (!trimmed) return { address: '' }
  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
  let url: URL
  try {
    url = new URL(hasScheme ? trimmed : `https://${trimmed}`)
  } catch {
    return { error: INVALID_ADDRESS }
  }
  if (url.protocol !== 'https:' || url.pathname !== '/' || url.search) {
    return { error: INVALID_ADDRESS }
  }
  // URL.port omits explicit 443; bare addresses must retain it.
  const hasExplicitBarePort =
    !hasScheme && /:\d+$/.test(trimmed.split(/[/?#]/, 1)[0])
  const port = url.port || (hasScheme || hasExplicitBarePort ? '443' : '8443')
  return { address: `https://${url.hostname}:${port}` }
}

/** A relative path for a well-formed connection ID; null otherwise. */
export function incusConnectionSubpath(connectionId: string) {
  return INCUS_CONNECTION.test(connectionId)
    ? `${INCUS_SUBPATH}/${connectionId}`
    : null
}

/** Guest backend settings consumed by `runtime/assets/incus.sh`. */
export function incusEnv(settings: IncusSettings, namePrefix: string) {
  return {
    VM_BACKEND: 'incus',
    INCUS_NAME_PREFIX: namePrefix,
    INCUS_CONNECTION_ID: settings.connectionId,
    INCUS_PROJECT: settings.project,
    INCUS_PROFILE: settings.profile,
    INCUS_STORAGE_POOL: settings.storagePool,
    INCUS_NETWORK: settings.network,
    INCUS_CPU_CORES: String(settings.cpuCores),
    INCUS_MEMORY_GIB: String(settings.memoryGiB),
    INCUS_DISK_GIB: String(settings.diskGiB),
  }
}

type ExecResult = { exitCode: number | null; stdout: unknown; stderr: unknown }
type IncusSubcontainer = {
  exec(
    command: string[],
    options: { user: string; timeout: number; env: Record<string, string> },
  ): Promise<ExecResult>
}
type IncusError = {
  error: typeof NOT_ENROLLED | typeof UNREACHABLE
  detail?: string
}

const ENROLL = `set -o pipefail
export INCUS_CONF=${STAGED_DIR}
umask 077
mkdir -p "$INCUS_CONF"
if [ -n "$CURRENT" ]; then cp -a "$CURRENT/." "$INCUS_CONF/"; fi
if [ -n "$TOKEN" ]; then
  if ! DECODED=$(printf '%s' "$TOKEN" | base64 -d 2>/dev/null | jq -ec 'select(.addresses and .fingerprint and .secret)' 2>/dev/null); then
    echo 'The trust token is not a valid Incus trust token' >&2; exit 1
  fi
  if [ -n "$URL" ]; then
    DECODED=$(jq -c --arg address "\${URL#https://}" '.addresses = [$address]' <<< "$DECODED")
  fi
  # The Incus client hides why an address failed, then prompts on stdin for another.
  REACHABLE=()
  while read -r address; do
    if failure=$(curl -sSk --max-time 10 -o /dev/null "https://$address/1.0" 2>&1); then
      REACHABLE+=("$address")
      break
    else
      echo "https://$address: \${failure#curl: }" >&2
    fi
  done < <(jq -r '.addresses[]' <<< "$DECODED")
  if [ "\${#REACHABLE[@]}" -eq 0 ]; then
    if [ -n "$URL" ]; then
      echo 'The Incus server is not reachable from this server at Incus Address.' >&2
    else
      echo 'No address in the trust token is reachable from this server. Enter the address this server should use in Incus Address.' >&2
    fi
    exit 1
  fi
  TOKEN=$(jq -c '.addresses = $ARGS.positional' --args "\${REACHABLE[@]}" <<< "$DECODED" | base64 -w0)
  incus remote remove pending >/dev/null 2>&1 || true
  incus remote add pending "$TOKEN" --project "$PROJECT" </dev/null >&2
  incus remote remove runner >/dev/null 2>&1 || true
  incus remote rename pending runner
elif ! test -s "$INCUS_CONF/servercerts/runner.crt"; then
  echo 'NOT_ENROLLED'; exit 3
elif [ -n "$URL" ]; then
  incus remote set-url runner "$URL"
fi
incus query runner:/1.0 </dev/null | jq -e '.auth == "trusted"' >/dev/null
incus query "runner:/1.0/projects/$PROJECT" </dev/null >/dev/null`

const PUBLISH = `set -o pipefail
cd ${STAGED_DIR}
connection=$(sha256sum config.yml client.crt servercerts/runner.crt | sha256sum | cut -d' ' -f1)
if [ ! -d "${INCUS_DIR}/$connection" ]; then
  cp -a . "${INCUS_DIR}/.$connection-$$"
  mv -T "${INCUS_DIR}/.$connection-$$" "${INCUS_DIR}/$connection"
fi
openssl x509 -in servercerts/runner.crt -noout -fingerprint -sha256 | cut -d= -f2
printf '%s' "$connection"`

/** The server's CPU architecture, in Node's `os.arch()` naming. */
export async function readIncusArchitecture(
  subcontainer: IncusSubcontainer,
  configDir: string,
): Promise<{ architecture: string } | IncusError> {
  const result = await subcontainer.exec(
    [
      'bash',
      '-ec',
      'set -o pipefail; incus query runner:/1.0 </dev/null | jq -er .environment.kernel_architecture',
    ],
    { user: 'root', timeout: 30000, env: { INCUS_CONF: configDir } },
  )
  if (result.exitCode !== 0) {
    return {
      error: UNREACHABLE,
      detail: String(result.stderr).trim(),
    }
  }
  const kernel = String(result.stdout).trim()
  return {
    architecture:
      kernel === 'aarch64' ? 'arm64' : kernel === 'x86_64' ? 'x64' : kernel,
  }
}

/**
 * Trusts this runner's client certificate on the Incus server and publishes an
 * immutable connection directory under the writable `INCUS_DIR` mount.
 * Without a token, keeps the current connection's trust and only repoints its address.
 * Later token addresses cannot delay enrollment after one responds.
 * A failed enrollment leaves every published connection unchanged.
 * Published connections must be retained: workers dispose guests through their originating connection.
 */
export async function enrollIncusConnection(
  subcontainer: IncusSubcontainer,
  settings: {
    url: string
    token: string
    project: string
    connectionId: string
  },
): Promise<
  | { fingerprint: string; connectionId: string; architecture: string }
  | IncusError
> {
  if (settings.connectionId && !incusConnectionSubpath(settings.connectionId)) {
    return {
      error: NOT_ENROLLED,
    }
  }
  const result = await subcontainer.exec(['bash', '-euc', ENROLL], {
    user: 'root',
    timeout: 120000,
    env: {
      TOKEN: settings.token,
      URL: settings.url,
      PROJECT: settings.project,
      CURRENT: settings.connectionId
        ? `${INCUS_DIR}/${settings.connectionId}`
        : '',
    },
  })
  if (result.exitCode === 3) {
    return {
      error: NOT_ENROLLED,
    }
  }
  if (result.exitCode !== 0) {
    return {
      error: UNREACHABLE,
      detail: String(result.stderr).trim(),
    }
  }
  const architecture = await readIncusArchitecture(subcontainer, STAGED_DIR)
  if ('error' in architecture) return architecture
  const published = await subcontainer.exec(['bash', '-euc', PUBLISH], {
    user: 'root',
    timeout: 5000,
    env: {},
  })
  const [fingerprint, connectionId] = String(published.stdout)
    .trim()
    .split('\n')
  if (published.exitCode !== 0 || !incusConnectionSubpath(connectionId ?? '')) {
    return {
      error: UNREACHABLE,
      detail: String(published.stderr).trim(),
    }
  }
  return { fingerprint, connectionId, ...architecture }
}

/**
 * Environment for `incus-cleanup.sh`, which retries deleting Incus instances no live worker owns.
 * Zero active Incus slots also retires the preparation record.
 * Mount scratch `vm-workers` at `/workers`, `vm-preparation/runtime` at `/preparation`, and `INCUS_SUBPATH` read-only at `INCUS_DIR`.
 */
export function incusCleanupEnv(execution: Execution, capacity: number) {
  return { INCUS_ACTIVE_SLOTS: String(execution === 'incus' ? capacity : 0) }
}

export const INCUS_CLEANUP_PROBE =
  'read -r pid state count < /run/incus-cleanup.status; kill -0 "$pid"; grep -qF /usr/local/bin/incus-cleanup.sh /proc/$pid/cmdline; printf "%s %s" "$state" "$count"'

/** Unconfirmed deletions stay a failure until the server confirms them. */
export function incusCleanupState(exitCode: number | null, status: string) {
  const [state] = status.split(' ')
  if (exitCode !== 0) {
    return {
      result: 'failure',
      message: 'Incus VM cleanup is not running',
    } as const
  }
  if (state === 'done') {
    return {
      result: 'success',
      message: 'Leftover Incus VMs are deleted',
    } as const
  }
  if (state === 'pending') {
    return {
      result: 'loading',
      message: 'Deleting Incus VMs left by a previous configuration',
    } as const
  }
  return {
    result: 'failure',
    message:
      'Incus VMs left by a previous configuration could not be deleted yet. Retrying until their Incus server confirms deletion.',
  } as const
}
