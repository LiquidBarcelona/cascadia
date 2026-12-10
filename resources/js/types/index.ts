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
    [key: string]: unknown;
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

export interface Board {
    id: number;
    workspace_id: number;
    name: string;
    visibility: BoardVisibility;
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
    created_at: string;
    updated_at: string;
    column?: Column;
    labels?: Label[];
    assignees?: User[];
    checklist_items?: ChecklistItem[];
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

export type DueFilter = 'overdue' | 'week' | 'none';

export interface CardFilters {
    q: string;
    assignee: string | null;
    label: number | null;
    due: DueFilter | null;
}
