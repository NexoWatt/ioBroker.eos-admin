/* Copyright (c) 2026 NexoWatt. Shared EOS account policy. */
import { getEosRoleGroups, resolveEosRole, type EosResolvedRole } from './eosRolePolicy';

function isRecord(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function record(value: unknown): Record<string, unknown> {
    return isRecord(value) ? value : {};
}

function initializedVersion(value: unknown): boolean {
    // Older EOS installations persisted the version as the string "1".
    return value === '1' || (typeof value === 'number' && Number.isSafeInteger(value) && value >= 1);
}

/** Use the same first-login gate in HTTP and the socket permission cache. */
export function eosPasswordSetupRequired(native: unknown, role: EosResolvedRole): boolean {
    const data = record(native);
    const account = record(data.nexowattEosAccount);
    if (
        account.forcePasswordChange === true ||
        account.initialProvisioningPending === true ||
        account.disabledForCredentialMigration === true ||
        data.nexowattPasswordChangeRequired === true ||
        data.eosPasswordChangeRequired === true ||
        data.nexowattFirstLoginPending === true ||
        data.eosFirstLoginRequired === true
    ) {
        return true;
    }
    return (
        role !== 'admin' &&
        account.passwordInitialized !== true &&
        !initializedVersion(account.passwordSetupVersion ?? account.passwordInitializationVersion)
    );
}

export interface AccountTarget {
    role: 'installer' | 'enduser';
    canReset: boolean;
    migrationDisabled: boolean;
}

/** The fallback role is sufficient for dashboard access only, never for delegating a reset. */
export function eosAccountTarget(
    settings: unknown,
    actor: { userId: string; role: EosResolvedRole },
    user: ioBroker.UserObject,
    groups: readonly ioBroker.GroupObject[],
): AccountTarget | null {
    const id = user._id;
    if (
        (actor.role !== 'admin' && actor.role !== 'installer') ||
        user.type !== 'user' ||
        !/^system\.user\.[a-z0-9_@.-]{1,128}$/.test(id) ||
        id === actor.userId ||
        id === 'system.user.admin' ||
        !user.common ||
        user.common.externalAuthentication != null
    ) {
        return null;
    }
    const ids = groups.map(group => group._id);
    const role = resolveEosRole(settings, id, ids);
    if (role === 'admin' || (role === 'installer' && actor.role !== 'admin')) {
        return null;
    }
    const allowed = new Set(getEosRoleGroups(settings, role));
    const canonical = role === 'installer' ? 'system.group.installateur' : 'system.group.endkunde';
    const native = record(user.native);
    const account = record(native.nexowattEosAccount);
    const owned =
        account.provisionedBy === 'NexoWatt EOS' ||
        (native.nexowattManaged === true && native.nexowattRole === (role === 'enduser' ? 'customer' : 'installer'));
    // Never delegate unrelated ioBroker accounts solely because they belong to "users".
    if (!ids.some(group => allowed.has(group)) || (!owned && !ids.includes(canonical))) {
        return null;
    }
    if (
        actor.role === 'installer' &&
        (id === 'system.user.installer' ||
            (native.nexowattRole !== undefined && native.nexowattRole !== 'customer') ||
            groups.some(group => {
                const acl = group.common.acl;
                return (
                    !allowed.has(group._id) ||
                    acl?.users?.write !== false ||
                    acl.users.create !== false ||
                    acl.users.delete !== false ||
                    acl.other?.execute !== false
                );
            }))
    ) {
        return null;
    }
    const migrationDisabled = owned && user.common.enabled === false && account.disabledForCredentialMigration === true;
    // Only a new, disabled, EOS-created customer with a known initial group may be
    // activated by an installer. A missing marker on an older account needs Admin review.
    const newCustomer =
        id === 'system.user.user' &&
        account.provisionedBy === 'NexoWatt EOS' &&
        native.nexowattManaged === true &&
        native.nexowattRole === 'customer' &&
        account.initialProvisioningPending === true &&
        account.initialRoleGroup === canonical &&
        account.forcePasswordChange === true &&
        ids.length === 1 &&
        ids[0] === canonical;
    return {
        role,
        migrationDisabled,
        canReset: user.common.enabled === true || (migrationDisabled && (actor.role === 'admin' || newCustomer)),
    };
}

/** Keep conflicting operations out of the controller without retaining a queue of passwords. */
export class EosCredentialOperations {
    private readonly active = new Set<string>();
    private readonly attempts = new Map<string, { until: number; count: number }>();

    acquire(target: string, actor: string): boolean {
        const now = Date.now();
        for (const [id, window] of this.attempts) {
            if (window.until <= now) {
                this.attempts.delete(id);
            }
        }
        if (
            this.active.has(target) ||
            this.active.size >= 8 ||
            (!this.attempts.has(actor) && this.attempts.size >= 256)
        ) {
            return false;
        }
        const window = this.attempts.get(actor) ?? { until: now + 60_000, count: 0 };
        this.attempts.set(actor, window);
        if (++window.count > 10) {
            return false;
        }
        this.active.add(target);
        return true;
    }

    release(target: string): void {
        this.active.delete(target);
    }
}
