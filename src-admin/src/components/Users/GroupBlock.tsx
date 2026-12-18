import React, { type JSX } from 'react';
import { useDrop } from 'react-dnd';
import { Typography, Card, CardContent, IconButton, Box } from '@mui/material';
import { Group as GroupIcon, Clear as ClearIcon } from '@mui/icons-material';
import { type IobTheme, type Translate } from '@iobroker/gui-components';
import { type EosRoleView } from './eosRoles';

interface GroupBlockProps {
    t: Translate;
    group: EosRoleView;
    users: ioBroker.UserObject[];
    removeUserFromGroup: (userId: ioBroker.ObjectIDs.User, groupId: ioBroker.ObjectIDs.Group) => void;
    getText: (text: ioBroker.StringOrTranslated | undefined) => string;
    theme: IobTheme;
}

const GroupBlock = ({ group, users, removeUserFromGroup, getText, theme, t }: GroupBlockProps): JSX.Element => {
    const [{ isOver }, drop] = useDrop(
        () => ({
            accept: 'user',
            drop: () => ({ groupId: group.target }),
            canDrop: (item: { userId: ioBroker.ObjectIDs.User }) =>
                !!group.target && item.userId !== 'system.user.admin' && !group.members.has(item.userId),
            collect: monitor => ({ isOver: monitor.isOver() && monitor.canDrop() }),
        }),
        [group],
    );
    return (
        <Card
            variant="outlined"
            ref={(node: HTMLElement | null) => {
                drop(node);
            }}
            sx={{ m: '10px', backgroundColor: isOver ? theme.palette.success.light : theme.palette.background.default }}
        >
            <CardContent>
                <Typography
                    component="h5"
                    variant="h6"
                    sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
                >
                    <GroupIcon /> {group.title}
                </Typography>
                <Typography variant="caption">
                    {t('Group members')} · {group.members.size}
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1 }}>
                    {[...group.members].map(([id, sources]) => {
                        const user = users.find(row => row._id === id);
                        if (!user) {
                            return null;
                        }
                        return (
                            <Box
                                key={id}
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 0.5,
                                    border: 1,
                                    borderColor: 'divider',
                                    borderRadius: 1,
                                    px: 1,
                                    py: 0.5,
                                }}
                            >
                                <span title={id}>{getText(user.common.name) || id.slice('system.user.'.length)}</span>
                                {group.key !== 'admin' && id !== 'system.user.admin'
                                    ? sources.map(groupId => (
                                          <IconButton
                                              key={groupId}
                                              size="small"
                                              aria-label={`${t('Remove')} ${id} · ${groupId}`}
                                              title={`${t('Remove')} · ${groupId}`}
                                              onClick={() => removeUserFromGroup(id, groupId)}
                                          >
                                              <ClearIcon fontSize="small" />
                                          </IconButton>
                                      ))
                                    : null}
                            </Box>
                        );
                    })}
                </Box>
            </CardContent>
        </Card>
    );
};

export default GroupBlock;
