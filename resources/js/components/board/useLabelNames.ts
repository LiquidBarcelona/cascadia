import useStoredFlag from '../useStoredFlag';

/**
 * Whether card tiles spell out their label names or show bare colour bars. It
 * is one density switch for every card on every board, per user.
 */
export default function useLabelNames() {
    const { on, toggle } = useStoredFlag('label-names');

    return { shown: on, toggle };
}
