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
