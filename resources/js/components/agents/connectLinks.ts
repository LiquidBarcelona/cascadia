/*
 * The links that open each agent with Cascadia already filled in, in the exact formats
 * the agents document (see docs/spec-mcp.md).
 */

export const SERVER_NAME = 'cascadia';

export function claudeLink(url: string): string {
    const query = new URLSearchParams({
        modal: 'add-custom-connector',
        connectorName: 'Cascadia',
        connectorUrl: url,
    });

    return `https://claude.ai/customize/connectors?${query}`;
}

export function cursorLink(url: string): string {
    const config = btoa(JSON.stringify({ url }));

    return `cursor://anysphere.cursor-deeplink/mcp/install?name=${SERVER_NAME}&config=${encodeURIComponent(config)}`;
}

export function vscodeLink(url: string): string {
    return `vscode:mcp/install?${encodeURIComponent(JSON.stringify({ name: SERVER_NAME, type: 'http', url }))}`;
}

export function claudeCodeCommand(url: string, secret?: string): string {
    const command = `claude mcp add --transport http ${SERVER_NAME} ${url}`;

    return secret ? `${command} --header "Authorization: Bearer ${secret}"` : command;
}
