import React, { Component, type JSX } from 'react';

import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { TouchBackend } from 'react-dnd-touch-backend';
import { usePreview } from 'react-dnd-preview';

import { LinearProgress, Grid, Typography, Fab, Box } from '@mui/material';

import { PersonAdd as PersonAddIcon } from '@mui/icons-material';

import { Utils, type AdminConnection, type Translate, type IobTheme, type ThemeType } from '@iobroker/gui-components';

import AdminUtils from '@/helpers/AdminUtils';
import UserBlock from './UserBlock';
import GroupBlock from './GroupBlock';
import UserEditDialog from './UserEditDialog';
import { mayManageUsers, membershipPatch, needsStartPassword, newEosAccount, roleViews } from './eosRoles';
import UserDeleteDialog from './UserDeleteDialog';

const PASSWORD_SET = '***********';

const boxShadowHover = '0 1px 1px 0 rgba(0, 0, 0, .4),0 6px 6px 0 rgba(0, 0, 0, .2)';
const styles: Record<string, any> = {
    mainGridCont: {
        height: 'calc(100% - 55px)',
        overflowY: 'auto',
    },
    childGridCont: {
        display: 'flex',
        flexDirection: 'column',
    },
    childGridContWide: {
        height: '100%',
    },
    canDrop: (theme: IobTheme) => ({
        backgroundColor: theme.palette.background.default,
    }),
    headContainer: {
        margin: 10,
    },
    blocksContainer: {
        overflowY: 'auto',
        overflowX: 'hidden',
    },
    userGroupCard2: (theme: IobTheme) => ({
        border: '1px solid #FFF',
        borderColor: theme.palette.divider,
        m: '10px',
        minHeight: 150,
        backgroundColor: theme.palette.background.default,
        color: theme.palette.text.primary,
        transition: 'all 200ms ease-out',
        opacity: 1,
        overflow: 'hidden',
        '&:hover': {
            overflowY: 'auto',
            boxShadow: boxShadowHover,
        },
    }),
    userGroupCardSecondary: (theme: IobTheme) => ({
        color: theme.palette.text.primary,
        backgroundColor: theme.palette.success.light,
    }),
    permHeaders: (theme: IobTheme) => ({
        backgroundColor: theme.palette.mode === 'dark' ? theme.palette.background.default : theme.palette.primary.main,
        p: '4px',
        borderRadius: '2px',
        color: '#EEE',
    }),
    userCardContent: {
        height: '100%',
        opacity: 1,
    },
    userGroupTitle: {
        display: 'inline-flex',
        alignItems: 'center',
    },
    userGroupUserName: {
        fontWeight: 900,
        padding: 5,
    },
    userGroupUserID: {
        opacity: 0.7,
        padding: 5,
    },
    description: {
        fontSize: 10,
        fontStyle: 'italic',
        marginLeft: 5,
        opacity: 0.7,
    },
    userGroupMember: (theme: IobTheme) => ({
        display: 'inline-flex',
        m: '4px',
        p: '4px',
        backgroundColor: '#00000010',
        border: '1px solid #FFF',
        borderColor: theme.palette.text.primary,
        color: theme.palette.text.primary,
        alignItems: 'center',
    }),
    icon: {
        height: 32,
        width: 32,
        marginRight: 5,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
    },
    right: {
        float: 'right',
    },
    left: {
        float: 'left',
        marginRight: 10,
    },
    dialog: {
        // padding: 10,
        // maxWidth: '100vw',
        // maxHeight: '100vh',
        // overflowY: 'hidden',
        // overflowX: 'hidden',
        // padding: 0
    },
    flex: {
        display: 'flex',
    },
    formControl: {
        display: 'flex',
        padding: 24,
        flexGrow: 1000,
    },
    formContainer: {
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
    },
    formIcon: {
        margin: 10,
        opacity: 0.6,
    },
    descriptionPanel: (theme: IobTheme) => ({
        width: '100%',
        backgroundColor: 'transparent',
        mb: '20px',
        mt: '20px',
        ml: '20px',
        opacity: 0.75,
        border: 'none',
        display: 'flex',
        alignItems: 'center',
        '& a': {
            pl: '3px',
            color: theme.palette.mode === 'dark' ? '#EEE' : '#111',
        },
    }),
    dialogTitle: {
        borderBottom: '1px solid #00000020',
        padding: 0,
        width: '100%',
    },
    dialogActions: {
        borderTop: '1px solid #00000020',
        width: '100%',
    },
    dialogPaper: {
        overflowY: 'initial',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        width: 'calc(100% - 100px)',
        height: 'calc(100% - 100px)',
        maxWidth: 800,
        maxHeight: '100%',
    },
    dialogPaperMini: {
        maxHeight: 300,
    },
    colorPicker: {
        // position:'absolute'
    },
    iconPreview: {
        height: 40,
        width: 40,
    },
    mainDescription: {
        fontSize: '200%',
    },
    deleteDialog: {
        padding: 20,
    },
    narrowContent: {
        padding: '8px 8px 8px 8px',
    },
};

const DndPreview = (): JSX.Element | null => {
    const preview = usePreview<{ preview: React.ReactNode }>();
    if (!preview.display) {
        return null;
    }

    return <div style={preview.style}>{preview.item.preview}</div>;
};

declare global {
    interface Navigator {
        msMaxTouchPoints: number;
    }
}

const USER_TEMPLATE: ioBroker.UserObject = {
    _id: 'system.user.',
    type: 'user',
    common: {
        name: '',
        password: '',
        enabled: false,
        color: '',
        desc: '',
    },
    native: {},
    enums: {},
};

interface UsersListProps {
    t: Translate;
    lang: ioBroker.Languages;
    socket: AdminConnection;
    ready: boolean;
    expertMode: boolean;
    themeType: ThemeType;
    theme: IobTheme;
}

interface UsersListState {
    innerWidth: number;
    users: ioBroker.UserObject[] | null;
    groups: ioBroker.GroupObject[] | null;
    userEditDialog: ioBroker.UserObject | false;
    userEditDialogNew: boolean;
    userDeleteDialog: ioBroker.UserObject | false;
}

class UsersList extends Component<UsersListProps, UsersListState> {
    constructor(props: UsersListProps) {
        super(props);

        this.state = {
            users: null,
            groups: null,
            userEditDialog: false,
            userEditDialogNew: false,
            userDeleteDialog: false,
            innerWidth: 0,
        };
    }

    componentDidMount(): void {
        this.setState({ innerWidth: window.innerWidth }, () => this.updateData());
    }

    componentDidUpdate(/* prevProps, prevState, snapshot */): void {
        if (window.innerWidth !== this.state.innerWidth) {
            setTimeout(() => this.setState({ innerWidth: window.innerWidth }), 100);
        }
    }

    getText = (name: ioBroker.StringOrTranslated | undefined): string =>
        (name && (typeof name === 'object' ? name[this.props.lang] || name.en || '' : name || '')) || '';

    showUserEditDialog = (user: ioBroker.UserObject, isNew: boolean): void => {
        user = Utils.clone(user) as ioBroker.UserObject;
        user.common.password = user.common.password ? PASSWORD_SET : '';
        this.setState({ userEditDialog: user, userEditDialogNew: isNew });
    };

    private writing = false;

    updateData = async (): Promise<void> => {
        if (!mayManageUsers(window.NEXOWATT_EOS_BOOTSTRAP_POLICY)) {
            return;
        }
        try {
            const [users, groups] = await Promise.all([
                this.props.socket.getForeignObjects('system.user.*', 'user'),
                this.props.socket.getForeignObjects('system.group.*', 'group'),
            ]);
            this.setState({
                users: Object.values(users).map(user => {
                    const { common } = user;
                    const legacy =
                        'description' in common && typeof common.description === 'string' ? common.description : '';
                    return {
                        ...user,
                        common: {
                            ...common,
                            desc: common.desc || legacy,
                            password: common.password ? PASSWORD_SET : '',
                        },
                    };
                }),
                groups: Object.values(groups),
            });
        } catch {
            window.alert('Benutzer und Gruppen konnten nicht geladen werden. Bitte neu anmelden und den Stand prüfen.');
        }
    };

    private async change(write: () => Promise<void>): Promise<void> {
        if (this.writing || !mayManageUsers(window.NEXOWATT_EOS_BOOTSTRAP_POLICY)) {
            return;
        }
        this.writing = true;
        try {
            await write();
        } catch {
            window.alert(
                'Änderung nicht bestätigt. Bitte Benutzer und Gruppenzuordnung prüfen und die Seite neu laden.',
            );
        } finally {
            this.writing = false;
            await this.updateData();
        }
    }

    changeUserFormData = (user: ioBroker.UserObject): void => this.setState({ userEditDialog: user });

    saveUser = (originalId: string | null, disconnectOidc = false): Promise<void> =>
        this.change(async () => {
            const user = this.state.userEditDialog;
            if (!user) {
                return;
            }
            const { socket } = this.props;
            const existing = await socket.getObject(user._id);
            if (this.state.userEditDialogNew && originalId === null) {
                const groups = await socket.getForeignObjects('system.group.*', 'group');
                if (existing || Object.values(groups).some(group => group.common.members.includes(user._id))) {
                    window.alert(
                        'Diese Benutzer-ID ist bereits vergeben oder einer Gruppe zugeordnet. Bitte eine andere ID wählen.',
                    );
                    return;
                }
                await socket.setObject(user._id, newEosAccount(user));
            } else {
                if (originalId !== user._id || existing?.type !== 'user' || existing._id !== originalId) {
                    throw new Error('accountChanged');
                }
                const { name, desc, icon, color, password } = user.common;
                if (disconnectOidc && existing.common.externalAuthentication?.oidc) {
                    if (Object.keys(existing.common.externalAuthentication).some(key => key !== 'oidc')) {
                        throw new Error('unexpectedAuthenticationProvider');
                    }
                    await socket.extendObject(user._id, { common: { externalAuthentication: null } });
                } else if (user._id === 'system.user.admin' && password && password !== PASSWORD_SET) {
                    await socket.changePassword(user._id, password);
                } else {
                    // A profile edit can never restore an old password hash or overwrite first-login flags.
                    await socket.extendObject(user._id, { common: { name, desc, icon, color } });
                }
            }
            this.setState({ userEditDialog: false });
        });

    setEnabled = (user: ioBroker.UserObject, enabled: boolean): void => {
        void this.change(async () => {
            const fresh = await this.props.socket.getObject(user._id);
            if (
                fresh?.type !== 'user' ||
                fresh._id !== user._id ||
                fresh._id === 'system.user.admin' ||
                fresh.common.dontDelete ||
                needsStartPassword(fresh) ||
                (enabled && !fresh.common.password) ||
                fresh.common.enabled !== user.common.enabled
            ) {
                throw new Error('accountChanged');
            }
            await this.props.socket.extendObject(user._id, { common: { enabled } });
        });
    };

    showUserDeleteDialog = (user: ioBroker.UserObject): void => this.setState({ userDeleteDialog: user });

    deleteUser = (userId: string): void => {
        void this.change(async () => {
            const user = this.state.userDeleteDialog;
            if (!user || user._id !== userId || userId === 'system.user.admin' || user.common.dontDelete) {
                return;
            }
            const groups = await this.props.socket.getForeignObjects('system.group.*', 'group');
            if (Object.values(groups).some(group => group.common.members.includes(user._id))) {
                window.alert('Vor dem Löschen zuerst die bestehenden Gruppenzuordnungen dieses Kontos entfernen.');
            } else {
                await this.props.socket.delObject(userId);
            }
            this.setState({ userDeleteDialog: false });
        });
    };

    private changeMembership(
        userId: ioBroker.ObjectIDs.User,
        groupId: ioBroker.ObjectIDs.Group,
        action: 'add' | 'remove',
    ): void {
        const policy = window.NEXOWATT_EOS_BOOTSTRAP_POLICY;
        const view = roleViews(this.state.groups || [], policy).find(row =>
            action === 'add' ? row.target === groupId : row.members.get(userId)?.includes(groupId),
        );
        if (!view || view.key === 'admin' || (action === 'add' && view.members.has(userId))) {
            return;
        }
        const question = action === 'add' ? `der Rolle ${view.title} zuordnen` : `aus der Gruppe ${groupId} entfernen`;
        if (!window.confirm(`${userId} ${question}?`)) {
            return;
        }
        void this.change(async () => {
            const [group, user] = await Promise.all([
                this.props.socket.getObject(groupId),
                this.props.socket.getObject(userId),
            ]);
            if (group?.type !== 'group' || group._id !== groupId || user?.type !== 'user' || user._id !== userId) {
                throw new Error('membershipChanged');
            }
            const patch = membershipPatch(group, userId, action, policy);
            if (!patch) {
                throw new Error('invalidGroup');
            }
            await this.props.socket.extendObject(groupId, patch);
        });
    }

    addUserToGroup = (userId: ioBroker.ObjectIDs.User, groupId: ioBroker.ObjectIDs.Group): void =>
        this.changeMembership(userId, groupId, 'add');

    removeUserFromGroup = (userId: ioBroker.ObjectIDs.User, groupId: ioBroker.ObjectIDs.Group): void =>
        this.changeMembership(userId, groupId, 'remove');

    static _isUniqueName(list: ioBroker.Object[], word: string, i: number): boolean {
        return !list.find(
            item => item._id === `system.user.${word.toLowerCase()}_${i}` || item.common.name === `${word} ${i}`,
        );
    }

    static findNewUniqueName(list: ioBroker.Object[], word: string): { _id: string; name: string } {
        let i = 1;
        while (!UsersList._isUniqueName(list, word, i)) {
            i++;
        }
        return { _id: `system.user.${word.toLowerCase()}_${i}`, name: `${word} ${i}` };
    }

    render(): JSX.Element {
        if (!mayManageUsers(window.NEXOWATT_EOS_BOOTSTRAP_POLICY)) {
            return <Typography>Die Benutzerverwaltung ist nur für Admins verfügbar.</Typography>;
        }
        if (!this.state.users || !this.state.groups) {
            return <LinearProgress />;
        }

        const views = roleViews(this.state.groups, window.NEXOWATT_EOS_BOOTSTRAP_POLICY);
        return (
            <DndProvider backend={AdminUtils.isTouchDevice() ? TouchBackend : HTML5Backend}>
                <DndPreview />
                <Box
                    component="div"
                    sx={styles.descriptionPanel}
                >
                    Neues Konto anlegen und der Rolle User oder Installateur zuordnen. Danach unter „Zugänge & Rollen“
                    ein Startpasswort erstellen. Bis dahin bleibt das Konto deaktiviert. Bestehende Konten können per
                    Ziehen zugeordnet werden.
                </Box>
                <Grid
                    container
                    spacing={2}
                    style={styles.mainGridCont}
                >
                    <Grid
                        size={{ xs: 12, md: 6 }}
                        style={{
                            ...styles.childGridCont,
                            ...(this.state.innerWidth > 600 ? styles.childGridContWide : undefined),
                        }}
                    >
                        <div style={styles.headContainer}>
                            <Typography
                                gutterBottom
                                variant="h4"
                                component="h4"
                            >
                                {this.props.t('Groups')}
                            </Typography>
                        </div>
                        <div style={styles.blocksContainer}>
                            {views.map(group => (
                                <GroupBlock
                                    group={group}
                                    key={group.key}
                                    users={this.state.users || []}
                                    removeUserFromGroup={this.removeUserFromGroup}
                                    getText={this.getText}
                                    {...this.props}
                                />
                            ))}
                        </div>
                    </Grid>
                    <Grid
                        size={{ xs: 12, md: 6 }}
                        style={{
                            ...styles.childGridCont,
                            ...(this.state.innerWidth > 600 ? styles.childGridContWide : undefined),
                        }}
                    >
                        <div style={styles.headContainer}>
                            <Fab
                                size="small"
                                style={styles.right}
                                onClick={() => {
                                    const { _id, name } = UsersList.findNewUniqueName(this.state.users || [], 'User');
                                    const template: ioBroker.UserObject = Utils.clone(
                                        USER_TEMPLATE,
                                    ) as ioBroker.UserObject;
                                    template._id = _id as ioBroker.ObjectIDs.User;
                                    template.common.name = name;
                                    this.showUserEditDialog(template, true);
                                }}
                            >
                                <PersonAddIcon />
                            </Fab>
                            <Typography
                                gutterBottom
                                variant="h4"
                                component="h4"
                            >
                                {this.props.t('Users')}
                            </Typography>
                        </div>
                        <div style={styles.blocksContainer}>
                            {this.state.users
                                .sort((a, b) => {
                                    const _a = (this.getText(a?.common?.name) || a._id).toLowerCase();
                                    const _b = (this.getText(b?.common?.name) || b._id).toLowerCase();
                                    if (_a > _b) {
                                        return 1;
                                    }
                                    if (_a < _b) {
                                        return -1;
                                    }
                                    return 0;
                                })
                                .map(user => (
                                    <UserBlock
                                        user={user}
                                        key={user._id}
                                        groups={views}
                                        showUserEditDialog={this.showUserEditDialog}
                                        showUserDeleteDialog={this.showUserDeleteDialog}
                                        setEnabled={this.setEnabled}
                                        addUserToGroup={this.addUserToGroup}
                                        getText={this.getText}
                                        styles={styles}
                                        {...this.props}
                                    />
                                ))}
                        </div>
                    </Grid>
                </Grid>
                {this.state.userEditDialog ? (
                    <UserEditDialog
                        onClose={() => this.setState({ userEditDialog: false })}
                        users={this.state.users}
                        user={this.state.userEditDialog}
                        isNew={this.state.userEditDialogNew}
                        t={this.props.t}
                        getText={this.getText}
                        styles={styles}
                        onChange={this.changeUserFormData}
                        saveData={this.saveUser}
                        innerWidth={this.state.innerWidth}
                    />
                ) : null}
                {this.state.userDeleteDialog ? (
                    <UserDeleteDialog
                        getText={this.getText}
                        onClose={() => this.setState({ userDeleteDialog: false })}
                        user={this.state.userDeleteDialog}
                        t={this.props.t}
                        deleteUser={this.deleteUser}
                    />
                ) : null}
            </DndProvider>
        );
    }
}

export default UsersList;
