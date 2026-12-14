import type { Locale } from '../components/i18n';

export interface User {
    id: number;
    name: string;
    email: string;
}

export interface SharedProps {
    name: string;
    auth: {
        user: User | null;
    };
    status: string | null;
    locale: Locale;
    /** The language the person picked; `null` follows the browser. */
    locale_preference: Locale | null;
    notifications: NotificationSummary | null;
    [key: string]: unknown;
}

export interface AppNotification {
    id: number;
    card_id: number;
    type: 'card_assigned' | 'comment_mention' | 'card_moved' | 'card_commented' | 'card_due_soon';
    data: { actor?: string; card: string; board: string; column?: string; due_on?: string };
    read_at: string | null;
    created_at: string;
}

export interface NotificationSummary {
    unread_count: number;
    recent: AppNotification[];
}

export type WorkspaceRole = 'admin' | 'member';

export interface Workspace {
    id: number;
    name: string;
    description: string | null;
    owner_id: number;
    created_at: string;
    updated_at: string;
}

export interface WorkspaceMembership extends Workspace {
    join: {
        role: WorkspaceRole;
    };
}

export type BoardVisibility = 'private' | 'workspace';

export type BoardBackground =
    | 'neutral'
    | 'blue'
    | 'sky'
    | 'teal'
    | 'green'
    | 'lime'
    | 'yellow'
    | 'orange'
    | 'red'
    | 'pink'
    | 'purple'
    | 'dawn'
    | 'ocean'
    | 'meadow'
    | 'dusk'
    | 'peach'
    | 'lagoon';

export interface Board {
    id: number;
    workspace_id: number;
    name: string;
    visibility: BoardVisibility;
    background: BoardBackground;
    archived_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface Member extends User {
    join: {
        role: WorkspaceRole;
    };
}

export interface Invitation {
    id: number;
    workspace_id: number;
    inviter_id: number;
    email: string;
    role: WorkspaceRole;
    accepted_at: string | null;
    created_at: string;
    updated_at: string;
}

export type BoardRole = 'admin' | 'member' | 'observer';

export interface BoardMember extends User {
    join: {
        role: BoardRole;
    };
}

export interface Column {
    id: number;
    board_id: number;
    name: string;
    position: number;
    archived_at: string | null;
    created_at: string;
    updated_at: string;
    board?: Board;
    /** Active cards, filters aside; only on the board page's active columns. */
    cards_count?: number;
}

export interface Card {
    id: number;
    column_id: number;
    creator_id: number;
    title: string;
    description: string | null;
    position: number;
    due_at: string | null;
    archived_at: string | null;
    /** A colour cover; a card has this or an image cover, never both. */
    cover_colour: LabelColour | null;
    /** The image attachment shown as the cover. */
    cover_attachment_id: number | null;
    created_at: string;
    updated_at: string;
    column?: Column;
    labels?: Label[];
    assignees?: User[];
    /** Only on the open card. */
    followers?: User[];
    checklist_items?: ChecklistItem[];
    attachments?: Attachment[];
    /** Board page tiles only. */
    comments_count?: number;
    attachments_count?: number;
    /** Board page tiles only: whether the current user follows the card. */
    followers_exists?: boolean;
}

export interface Attachment {
    id: number;
    card_id: number;
    user_id: number;
    name: string;
    size: number;
    created_at: string;
    updated_at: string;
}

export interface ChecklistItem {
    id: number;
    card_id: number;
    text: string;
    done: boolean;
    position: number;
    created_at: string;
    updated_at: string;
}

export type LabelColour = 'green' | 'yellow' | 'orange' | 'red' | 'purple' | 'blue' | 'sky' | 'grey';

export interface Label {
    id: number;
    board_id: number;
    name: string;
    colour: LabelColour;
    created_at: string;
    updated_at: string;
}

export type DueFilter = 'overdue' | 'today' | 'week' | 'none';

/** As in the URL: `assignee`, `label` and `due` are comma-separated lists, and a card matches any value of a list. */
export interface CardFilters {
    q: string;
    /** `me` or user ids. */
    assignee: string | null;
    /** Label ids. */
    label: string | null;
    due: string | null;
}

export type ActivityType =
    | 'card_created'
    | 'card_moved'
    | 'assignee_added'
    | 'assignee_removed'
    | 'title_edited'
    | 'description_edited'
    | 'due_date_set'
    | 'due_date_removed'
    | 'label_added'
    | 'label_removed'
    | 'card_archived'
    | 'card_restored'
    | 'comment_added'
    | 'checklist_item_added'
    | 'checklist_item_renamed'
    | 'checklist_item_completed'
    | 'checklist_item_reopened'
    | 'checklist_item_removed'
    | 'attachment_added'
    | 'attachment_removed'
    | 'cover_set'
    | 'cover_removed'
    | 'column_added'
    | 'column_renamed'
    | 'column_archived'
    | 'column_restored';

export interface ActivityData {
    card?: string;
    column?: string;
    from?: string;
    to?: string;
    assignee?: string;
    due_on?: string;
    label?: string;
    colour?: LabelColour;
    attachment?: string;
    item?: string;
}

export interface Activity {
    id: number;
    board_id: number;
    card_id: number | null;
    user_id: number;
    type: ActivityType;
    data: ActivityData;
    created_at: string;
    user: User;
}

export interface Comment {
    id: number;
    card_id: number;
    user_id: number;
    body: string;
    created_at: string;
    updated_at: string;
    user: User;
    mentions: User[];
}

export interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

export interface Paginator<T> {
    data: T[];
    links: PaginationLink[];
    current_page: number;
    last_page: number;
}

export type TokenScope = 'read' | 'write';

export interface PersonalToken {
    id: number;
    name: string;
    scope: TokenScope;
    /** `null` reaches every workspace of the person, including future ones. */
    workspaces: Pick<Workspace, 'id' | 'name'>[] | null;
    created_at: string;
    last_used_at: string | null;
}

/** An agent the person authorized by signing in, with what it reaches. */
export interface AgentConnection {
    id: number;
    name: string;
    logo_uri: string | null;
    scope: TokenScope;
    /** `null` reaches every workspace of the person, including future ones. */
    workspaces: Pick<Workspace, 'id' | 'name'>[] | null;
    created_at: string;
    last_used_at: string | null;
}

/** A token just created: the only time its secret is shown. */
export interface CreatedToken {
    name: string;
    secret: string;
}
