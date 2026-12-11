import type { InputHTMLAttributes } from 'react';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'className' | 'title'> {
    name: string;
    value: string;
    title: string;
    description: string;
}

/** A radio button drawn as a bordered choice, with its own explanation under the title. */
export default function RadioCard({ title, description, ...input }: Props) {
    return (
        <label
            className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border bg-surface-raised p-2.5
                transition-colors hover:border-border-strong has-checked:border-accent has-checked:bg-accent-soft"
        >
            <input type="radio" {...input} className="mt-0.5 size-3.5 accent-accent" />
            <span>
                <span className="block text-sm font-medium">{title}</span>
                <span className="block text-xs text-text-muted">{description}</span>
            </span>
        </label>
    );
}
