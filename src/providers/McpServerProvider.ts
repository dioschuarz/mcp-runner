import * as vscode from 'vscode';
import { McpConfiguration } from '../types';
import { mcpManager } from '../core/McpConnectionManager';

export class McpServerProvider implements vscode.TreeDataProvider<McpTreeItem> {
    private _onDidChangeTreeData: vscode.EventEmitter<McpTreeItem | undefined | null | void> = new vscode.EventEmitter<McpTreeItem | undefined | null | void>();
    readonly onDidChangeTreeData: vscode.Event<McpTreeItem | undefined | null | void> = this._onDidChangeTreeData.event;

    constructor() { }

    refresh(): void {
        mcpManager.disconnectAll().then(() => {
            this._onDidChangeTreeData.fire();
        });
    }

    getTreeItem(element: McpTreeItem): vscode.TreeItem {
        return element;
    }

    async getChildren(element?: McpTreeItem): Promise<McpTreeItem[]> {
        if (!element) {
            // Root level: Servers
            return this.getServerItems();
        } else if (element.contextValue === 'server' || element.contextValue === 'server-offline') {
            // Second level: Tools for a specific server
            return this.getServerTools(element.serverName);
        }
        return [];
    }

    private getServerItems(): McpTreeItem[] {
        const config = vscode.workspace.getConfiguration('mcprunner').get<McpConfiguration>('servers') || {};
        const items: McpTreeItem[] = [];

        for (const [name, serverConfig] of Object.entries(config)) {
            let icon = '$(terminal)';
            if (serverConfig.type === 'sse') {
                icon = '$(globe)';
            } else if (serverConfig.type === 'http') {
                icon = '$(cloud)';
            }

            items.push(new McpTreeItem(
                name,
                name,
                vscode.TreeItemCollapsibleState.Collapsed,
                'server-offline', // default to offline until we actually connect
                icon
            ));
        }

        if (items.length === 0) {
            items.push(new McpTreeItem(
                'No servers configured',
                '',
                vscode.TreeItemCollapsibleState.None,
                'empty',
                '$(info)'
            ));
        }
        return items;
    }

    private async getServerTools(serverName: string): Promise<McpTreeItem[]> {
        try {
            const config = vscode.workspace.getConfiguration('mcprunner').get<McpConfiguration>('servers') || {};
            const serverConfig = config[serverName];
            if (!serverConfig) { throw new Error('Not configured'); }

            await mcpManager.connect(serverName, serverConfig);
            const tools = await mcpManager.getTools(serverName);

            if (tools.length === 0) {
                return [new McpTreeItem('No tools found', serverName, vscode.TreeItemCollapsibleState.None, 'empty')];
            }

            return tools.map(tool => new McpTreeItem(
                tool.name,
                serverName,
                vscode.TreeItemCollapsibleState.None,
                'tool',
                '$(symbol-method)',
                {
                    command: 'mcprunner.simulateTool',
                    title: 'Simulate',
                    arguments: [{ serverName, toolName: tool.name, description: tool.description, inputSchema: tool.inputSchema }]
                },
                tool.description,
                tool.inputSchema
            ));
        } catch (error: any) {
            return [new McpTreeItem(
                `Error: ${error.message}`,
                serverName,
                vscode.TreeItemCollapsibleState.None,
                'error',
                '$(error)'
            )];
        }
    }
}

export class McpTreeItem extends vscode.TreeItem {
    constructor(
        public readonly label: string,
        public readonly serverName: string,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState,
        public readonly contextValue: string,
        public readonly iconPathString?: string,
        public readonly command?: vscode.Command,
        public readonly toolDescription?: string,
        public readonly inputSchema?: any
    ) {
        super(label, collapsibleState);

        if (contextValue === 'tool') {
            const tooltip = new vscode.MarkdownString(`**${label}**\n\n`);
            if (toolDescription) {
                tooltip.appendMarkdown(`${toolDescription}\n\n`);
            }
            if (inputSchema) {
                tooltip.appendMarkdown(`*Click to view schema and simulate*`);
            }
            this.tooltip = tooltip;
        } else {
            this.tooltip = this.label;
        }

        // Support using codicons
        if (iconPathString && iconPathString.startsWith('$(') && iconPathString.endsWith(')')) {
            this.iconPath = new vscode.ThemeIcon(iconPathString.slice(2, -1));
        } else if (iconPathString) {
            this.iconPath = iconPathString;
        }
    }
}
