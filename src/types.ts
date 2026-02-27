export type McpServerTransportType = 'stdio' | 'sse';

export interface McpServerConfig {
    type: McpServerTransportType;
    command?: string; // used for stdio (e.g. `node` or `fastmcp`)
    args?: string[];  // used for stdio (e.g. `['run', 'server.py']`)
    url?: string;     // used for sse
    env?: Record<string, string>;
}

export interface McpConfiguration {
    [serverName: string]: McpServerConfig;
}
