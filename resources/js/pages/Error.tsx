interface Props {
    error: {
        status: number;
        message: string;
    };
}

export default function Error({ error }: Props) {
    return (
        <div className="flex min-h-screen items-center justify-center bg-surface px-6 text-text">
            <main className="flex items-center gap-4">
                <span className="border-r border-border pr-4 text-lg font-medium">{error.status}</span>
                <p className="text-sm text-text-muted">{error.message}</p>
            </main>
        </div>
    );
}
