import { LoaderCircle } from 'lucide-react';

interface Props {
    /** Announced to screen readers. Leave out inside a control that already has a name. */
    label?: string;
    className?: string;
}

export default function Spinner({ label, className = 'size-4' }: Props) {
    return (
        <>
            <LoaderCircle aria-hidden="true" className={`${className} animate-spin text-current`} strokeWidth={2.25} />
            {label && <span className="sr-only">{label}</span>}
        </>
    );
}
