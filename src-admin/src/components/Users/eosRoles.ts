/** EOS role cards are read models. Their members may come from several real ioBroker groups. */
type UserId = ioBroker.ObjectIDs.User;
type GroupId = ioBroker.ObjectIDs.Group;

const roles = [
    { key: 'admin', title: 'Admin', policyKey: 'adminGroups', canonical: 'system.group.nexowatt-service' },
    { key: 'installer', title: 'Installateur', policyKey: 'installerGroups', canonical: 'system.group.installateur' },
    { key: 'enduser', title: 'User', policyKey: 'endUserGroups', canonical: 'system.group.endkunde' },
] as const;

export interface EosRoleView {
    key: (typeof roles)[number]['key'];
    title: string;
    target: GroupId | null;
    members: Map<UserId, GroupId[]>;
}

declare global {
    interface Window {
        NEXOWATT_EOS_BOOTSTRAP_POLICY?: unknown;
    }
}

function record(input: unknown): input is Record<string, unknown> {
    return input !== null && typeof input === 'object' && !Array.isArray(input);
}

export function mayManageUsers(policy: unknown): boolean {
    return (
        record(policy) &&
        policy.authenticated === true &&
        policy.role === 'admin' &&
        policy.mustChangePassword === false &&
        record(policy.capabilities) &&
        policy.capabilities.userManagement === true
    );
}

function isGroupId(id: unknown): id is GroupId {
    return typeof id === 'string' && /^system\.group\.[a-z0-9_.-]{1,128}$/i.test(id);
}

export function roleViews(groups: readonly ioBroker.GroupObject[], policy: unknown): EosRoleView[] {
    const assigned = new Set<GroupId>();
    return roles.map(({ key, title, policyKey, canonical }) => {
        const configured = record(policy) ? policy[policyKey] : null;
        const ids = new Set<GroupId>(Array.isArray(configured) ? configured.filter(isGroupId) : []);
        ids.add(canonical);
        if (key === 'admin') {
            ids.add('system.group.administrator');
        }
        const members = new Map<UserId, GroupId[]>();
        let target: GroupId | null = null;
        for (const group of groups) {
            if (group.type !== 'group' || !ids.has(group._id) || assigned.has(group._id)) {
                continue;
            }
            // Same precedence as the server when a configured alias overlaps multiple roles.
            assigned.add(group._id);
            if (!Array.isArray(group.common?.members)) {
                continue;
            }
            for (const member of new Set(group.common.members)) {
                const sources = members.get(member) || [];
                sources.push(group._id);
                members.set(member, sources);
            }
            const acl = group.common.acl;
            if (
                key !== 'admin' &&
                group._id === canonical &&
                group.native?.nexowattManagedRole === true &&
                group.native.nexowattEosRole === key &&
                acl?.users?.write === false &&
                acl.users.create === false &&
                acl.users.delete === false &&
                acl.other?.execute === false
            ) {
                target = group._id;
            }
        }
        return { key, title, target, members };
    });
}

/** Never write a combined view, another group's membership list or a cached ACL. */
export function membershipPatch(
    group: ioBroker.GroupObject,
    user: UserId,
    action: 'add' | 'remove',
    policy: unknown,
): { common: { members: UserId[] } } | null {
    if (!mayManageUsers(policy) || user === 'system.user.admin' || !Array.isArray(group.common?.members)) {
        return null;
    }
    const view = roleViews([group], policy).find(row =>
        action === 'add' ? row.target === group._id : row.members.get(user)?.includes(group._id),
    );
    if (!view || view.key === 'admin' || (action === 'add' && view.members.has(user))) {
        return null;
    }
    const source = group.common.members;
    return { common: { members: action === 'add' ? [...source, user] : source.filter(id => id !== user) } };
}

export function newEosAccount(input: ioBroker.UserObject): ioBroker.UserObject {
    if (!/^system\.user\.[a-z0-9_@-]{1,128}$/.test(input._id) || input._id === 'system.user.admin') {
        throw new Error('invalidAccountId');
    }
    const { name, desc, icon, color } = input.common;
    return {
        _id: input._id,
        type: 'user',
        common: { name, desc, icon, color, enabled: false, password: '' },
        native: {
            nexowattPasswordChangeRequired: true,
            nexowattEosAccount: {
                provisionedBy: 'NexoWatt EOS',
                disabledForCredentialMigration: true,
                forcePasswordChange: true,
                passwordInitialized: false,
            },
        },
    };
}

export function needsStartPassword(user: ioBroker.UserObject): boolean {
    return user.common.enabled === false && user.native?.nexowattEosAccount?.disabledForCredentialMigration === true;
}
