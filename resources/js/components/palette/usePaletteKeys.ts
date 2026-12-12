import { useEffect, useState } from 'react';

/** The keys that open the palette. The server render has no platform, so it says Ctrl until mounted. */
export function usePaletteKeys(): string[] {
    const [mac, setMac] = useState(false);
    useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform)), []);

    return mac ? ['⌘', 'K'] : ['Ctrl', 'K'];
}
