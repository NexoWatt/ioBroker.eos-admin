import React, { useRef, useEffect } from 'react';
import { useDrag } from 'react-dnd';
import { getEmptyImage } from 'react-dnd-html5-backend';

import { Typography, Card, CardContent, IconButton, Checkbox, Button } from '@mui/material';

import { Person as PersonIcon, Group as GroupIcon, Edit as EditIcon, Delete as DeleteIcon } from '@mui/icons-material';

import { needsStartPassword, type EosRoleView } from './eosRoles';
import { Icon, Utils, type Translate, type ThemeType } from '@iobroker/gui-components';

interface UserBlockProps {
    t: Translate;
    user: ioBroker.UserObject;
    groups: EosRoleView[];
    showUserEditDialog: (user: ioBroker.UserObject, isNew: boolean) => void;
    showUserDeleteDialog: (user: ioBroker.UserObject) => void;
    setEnabled: (user: ioBroker.UserObject, enabled: boolean) => void;
    addUserToGroup?: (userId: ioBroker.ObjectIDs.User, groupId: ioBroker.ObjectIDs.Group) => void;
    getText: (text: ioBroker.StringOrTranslated | undefined) => string;
    themeType: ThemeType;
    styles: Record<string, any>;
    isDragging?: boolean;
}

const UserBlock: React.FC<UserBlockProps> = props => {
    const opacity = props.isDragging ? 0 : 1;
    const assignments = props.groups.filter(group => group.members.has(props.user._id));
    const protectedAccount =
        props.user.common.dontDelete === true ||
        props.user._id === 'system.user.admin' ||
        assignments.some(row => row.key === 'admin');
    const pending = needsStartPassword(props.user);

    const textColor = Utils.getInvertedColor(props.user.common.color, props.themeType, true);

    const style: React.CSSProperties = {
        cursor: 'grab',
        opacity,
        overflow: 'hidden',
        color: textColor,
    };
    if (props.user.common.color) {
        style.backgroundColor = props.user.common.color;
    }

    /* return <>
    { <DragPreviewImage connect={preview}/> } */
    return (
        <Card
            style={style}
            sx={props.styles.userGroupCard2}
        >
            <div style={props.styles.userCardContent}>
                <div style={props.styles.right}>
                    <Checkbox
                        checked={props.user.common.enabled}
                        style={{ color: textColor }}
                        disabled={
                            protectedAccount || pending || (!props.user.common.enabled && !props.user.common.password)
                        }
                        onChange={() => props.setEnabled(props.user, !props.user.common.enabled)}
                    />
                    <IconButton
                        size="small"
                        onClick={() => props.showUserEditDialog(props.user, false)}
                    >
                        <EditIcon style={{ color: textColor }} />
                    </IconButton>
                    <IconButton
                        size="small"
                        onClick={() => props.showUserDeleteDialog(props.user)}
                        disabled={protectedAccount}
                    >
                        <DeleteIcon style={props.user.common.dontDelete ? undefined : { color: textColor }} />
                    </IconButton>
                </div>
                <CardContent>
                    <Typography
                        gutterBottom
                        component="div"
                        style={props.styles.userGroupTitle}
                    >
                        {props.user.common.icon ? (
                            <Icon
                                style={props.styles.icon}
                                src={props.user.common.icon}
                            />
                        ) : (
                            <PersonIcon style={props.styles.icon} />
                        )}
                        <div>
                            <div>
                                <span style={props.styles.userGroupUserName}>
                                    {props.getText(props.user.common.name)}
                                </span>
                                <span style={props.styles.userGroupUserID}>[{props.user._id}]</span>
                            </div>
                            <span>
                                {props.user.common.desc ? (
                                    <div style={props.styles.description}>{props.getText(props.user.common.desc)}</div>
                                ) : null}
                            </span>
                        </div>
                    </Typography>
                    {assignments.length ? <div>{props.t('In groups')}</div> : null}
                    {assignments.map(group => (
                        <Card
                            key={group.key}
                            variant="outlined"
                            sx={props.styles.userGroupMember}
                        >
                            <GroupIcon style={props.styles.icon} />
                            {group.title}
                        </Card>
                    ))}
                    {pending && !assignments.length
                        ? props.groups.map(group => {
                              const target = group.target;
                              return target ? (
                                  <Button
                                      key={group.key}
                                      size="small"
                                      onClick={() => props.addUserToGroup?.(props.user._id, target)}
                                  >
                                      + {group.title}
                                  </Button>
                              ) : null;
                          })
                        : null}
                </CardContent>
            </div>
        </Card>
    );
    // </>
};

const UserBlockDrag: React.FC<UserBlockProps> = props => {
    const widthRef = useRef<HTMLDivElement>(null);
    const [{ isDragging }, dragRef, preview] = useDrag({
        type: 'user',
        item: () => ({
            userId: props.user._id,
            preview: (
                <div style={{ width: widthRef.current?.offsetWidth }}>
                    <UserBlock {...props} />
                </div>
            ),
        }),
        end: (item, monitor) => {
            const dropResult = monitor.getDropResult<{ groupId: ioBroker.ObjectIDs.Group | null }>();
            if (item && dropResult?.groupId) {
                props.addUserToGroup?.(item.userId, dropResult.groupId);
            }
        },
        collect: monitor => ({
            isDragging: monitor.isDragging(),
            handlerId: monitor.getHandlerId(),
        }),
    });

    useEffect(() => {
        preview(getEmptyImage(), { captureDraggingState: true });
    }, [preview]);

    return (
        <div
            ref={node => {
                dragRef(node);
            }}
        >
            <div ref={widthRef}>
                <UserBlock
                    isDragging={isDragging}
                    {...props}
                />
            </div>
        </div>
    );
};

export default UserBlockDrag;
