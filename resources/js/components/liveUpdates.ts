import { useEffect } from 'react';

/**
 * Keeps a live reload from landing while the user is in the middle of something.
 *
 * A partial reload replaces the props the page was built from, which resets a
 * controlled field and can take an open panel with it. Anything that holds
 * unsaved text or an open picker pauses the reloads while it is on screen; the
 * board asks again through `whenLiveUpdatesResume` as soon as the last pause
 * ends, so nothing is lost, only delayed.
 */
let pauses = 0;
const waiting = new Set<() => void>();

export function pauseLiveUpdates(): () => void {
    pauses += 1;
    let resumed = false;

    return () => {
        if (resumed) {
            return;
        }
        resumed = true;
        pauses -= 1;
        if (pauses > 0) {
            return;
        }
        // Next tick, never here: a pause is often released while React takes a page apart, and the
        // page that queued the run may not have reached its own cleanup to call `forgetLiveUpdate` yet.
        queueMicrotask(() => {
            if (pauses > 0) {
                return;
            }
            const queued = [...waiting];
            waiting.clear();
            queued.forEach((run) => run());
        });
    };
}

/** Pauses live reloads while this component is on screen, or while `paused` holds. */
export function usePausedLiveUpdates(paused = true) {
    useEffect(() => (paused ? pauseLiveUpdates() : undefined), [paused]);
}

/** Runs `run` right away, or as soon as nothing is pausing live reloads. One entry per function. */
export function whenLiveUpdatesResume(run: () => void) {
    if (pauses === 0) {
        run();

        return;
    }
    waiting.add(run);
}

/** Drops a queued run: the page that asked for it is gone and no longer wants it. */
export function forgetLiveUpdate(run: () => void) {
    waiting.delete(run);
}
