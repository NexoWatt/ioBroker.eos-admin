/** Validate the instance returned by the socket even when its generic adapter-ID overload wins. */
export function adminInstanceHost(value: unknown): string {
    if (
        typeof value !== 'object' ||
        value === null ||
        !('type' in value) ||
        value.type !== 'instance' ||
        !('common' in value) ||
        typeof value.common !== 'object' ||
        value.common === null
    ) {
        return '';
    }
    return 'host' in value.common && typeof value.common.host === 'string' ? value.common.host : '';
}

/** Identify the version requested by the running Admin command on the connected instance's host. */
export function runningEosAdminUpdate(
    cmd: string | null,
    running: boolean,
    commandHost: string | null,
    instanceHost: string,
): string | undefined {
    if (!running || !instanceHost || commandHost?.replace(/^system\.host\./, '') !== instanceHost) {
        return undefined;
    }
    return /^upgrade eos-admin@(\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.+-]{1,96})?)(?: --debug)?$/.exec(cmd || '')?.[1];
}
