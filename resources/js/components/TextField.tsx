import type { InputHTMLAttributes } from 'react';

import { errorClasses, inputClasses, labelClasses } from './ui/form';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
    name: string;
    label: string;
    error?: string;
}

export default function TextField({ name, label, error, ...input }: Props) {
    return (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={name} className={labelClasses}>
                {label}
            </label>
            <input id={name} name={name} className={`${inputClasses} w-full`} {...input} />
            {error && <p className={errorClasses}>{error}</p>}
        </div>
    );
}
