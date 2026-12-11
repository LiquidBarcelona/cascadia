/** Three columns of a board, the shortest to the tallest. */
export default function Logo({ className = 'size-4' }: { className?: string }) {
    return (
        <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
            <rect x="1.5" y="6" width="3.5" height="8" rx="1.25" fill="currentColor" opacity="0.45" />
            <rect x="6.25" y="2" width="3.5" height="12" rx="1.25" fill="currentColor" />
            <rect x="11" y="8" width="3.5" height="6" rx="1.25" fill="currentColor" opacity="0.7" />
        </svg>
    );
}
