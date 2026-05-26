import * as vscode from 'vscode';
import { McpConfiguration, McpServerConfig } from '../types';

export class ConfigWebviewPanel {
    public static currentPanel: ConfigWebviewPanel | undefined;
    private readonly _panel: vscode.WebviewPanel;
    private _disposables: vscode.Disposable[] = [];

    public static createOrShow(extensionUri: vscode.Uri) {
        const column = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;

        // If we already have a panel, show it.
        if (ConfigWebviewPanel.currentPanel) {
            ConfigWebviewPanel.currentPanel._panel.reveal(column);
            return;
        }

        // Otherwise, create a new panel.
        const panel = vscode.window.createWebviewPanel(
            'addMcpServer',
            'Add MCP Server',
            column || vscode.ViewColumn.One,
            {
                enableScripts: true,
                localResourceRoots: [vscode.Uri.joinPath(extensionUri, 'media'), vscode.Uri.joinPath(extensionUri, 'out')]
            }
        );

        ConfigWebviewPanel.currentPanel = new ConfigWebviewPanel(panel);
    }

    private constructor(panel: vscode.WebviewPanel) {
        this._panel = panel;
        this._update();
        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

        // Listen for messages from the webview
        this._panel.webview.onDidReceiveMessage(
            async (message) => {
                switch (message.command) {
                    case 'saveServer':
                        await this.handleSaveServer(message.data);
                        return;
                }
            },
            null,
            this._disposables
        );
    }

    private async handleSaveServer(data: any) {
        try {
            const serverName = data.serverName;
            if (!serverName) {
                vscode.window.showErrorMessage('Server name is required.');
                return;
            }

            const config = vscode.workspace.getConfiguration('mcprunner');
            const servers = config.get<McpConfiguration>('servers') || {};

            if (servers[serverName]) {
                const overwrite = await vscode.window.showWarningMessage(
                    `Server "${serverName}" already exists. Overwrite?`,
                    'Yes', 'No'
                );
                if (overwrite !== 'Yes') {
                    return;
                }
            }

            let newConfig: McpServerConfig;

            if (data.type === 'stdio') {
                newConfig = {
                    type: 'stdio',
                    command: data.command,
                    args: data.args ? data.args.split('\n').map((a: string) => a.trim()).filter((a: string) => a.length > 0) : []
                };
            } else if (data.type === 'http') {
                let parsedUrl = data.url.trim();

                // Auto-formatting for localhost or raw URLs missing protocol
                if (!parsedUrl.startsWith('http://') && !parsedUrl.startsWith('https://')) {
                    parsedUrl = "http://" + parsedUrl;
                }

                // Auto-append /mcp if missing
                if (!parsedUrl.endsWith('/mcp')) {
                    parsedUrl = parsedUrl.endsWith('/') ? parsedUrl + "mcp" : parsedUrl + "/mcp";
                }

                newConfig = {
                    type: 'http',
                    url: parsedUrl
                };
            } else {
                let parsedUrl = data.url.trim();

                // Auto-formatting for localhost or raw URLs missing protocol
                if (!parsedUrl.startsWith('http://') && !parsedUrl.startsWith('https://')) {
                    parsedUrl = "http://" + parsedUrl;
                }

                // Auto-append /sse if missing (very common for fastmcp)
                if (!parsedUrl.endsWith('/sse')) {
                    parsedUrl = parsedUrl.endsWith('/') ? parsedUrl + "sse" : parsedUrl + "/sse";
                }

                newConfig = {
                    type: 'sse',
                    url: parsedUrl
                };
            }

            // Save back into settings json
            const updatedServers = { ...servers, [serverName]: newConfig };
            await config.update('servers', updatedServers, vscode.ConfigurationTarget.Global);

            vscode.window.showInformationMessage(`Successfully saved ${serverName} server configuration!`);
            vscode.commands.executeCommand('mcprunner.refreshServers');

            // Close webview on success
            this.dispose();

        } catch (error: any) {
            vscode.window.showErrorMessage(`Failed to save server config: ${error.message}`);
        }
    }

    public dispose() {
        ConfigWebviewPanel.currentPanel = undefined;
        this._panel.dispose();
        while (this._disposables.length) {
            const x = this._disposables.pop();
            if (x) {
                x.dispose();
            }
        }
    }

    private _update() {
        const webview = this._panel.webview;
        this._panel.title = 'Add MCP Server';
        this._panel.webview.html = this._getHtmlForWebview(webview);
    }

    private _getHtmlForWebview(webview: vscode.Webview) {
        return `<!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Add MCP Server</title>
            <script type="module" src="https://unpkg.com/@vscode/webview-ui-toolkit@latest/dist/toolkit.min.js"></script>
            <style>
                body {
                    padding: 20px;
                    display: flex;
                    flex-direction: column;
                    gap: 15px;
                    max-width: 600px;
                    margin: 0 auto;
                }
                .form-group {
                    display: flex;
                    flex-direction: column;
                    gap: 5px;
                }
                vscode-text-area {
                    min-height: 100px;
                }
                #stdio-section, #sse-section {
                    display: none;
                    flex-direction: column;
                    gap: 15px;
                    padding: 15px;
                    background: var(--vscode-editor-inactiveSelectionBackground);
                    border-radius: 4px;
                }
            </style>
        </head>
        <body>
            <h2>Add New MCP Connection</h2>
            
            <div class="form-group">
                <label for="serverName">Display Name</label>
                <vscode-text-field id="serverName" placeholder="e.g. My FastMCP Local Server"></vscode-text-field>
            </div>

            <div class="form-group">
                <label for="serverType">Connection Type</label>
                <vscode-dropdown id="serverType">
                    <vscode-option value="stdio">Standard I/O (stdio - local script)</vscode-option>
                    <vscode-option value="sse">Server-Sent Events (sse - remote url)</vscode-option>
                    <vscode-option value="http">Streamable HTTP (http - remote url)</vscode-option>
                </vscode-dropdown>
            </div>

            <div id="stdio-section">
                <div class="form-group">
                    <label for="commandInput">Executable Command</label>
                    <vscode-text-field id="commandInput" placeholder="e.g. node, python, cursor-mcp, npx"></vscode-text-field>
                </div>
                <div class="form-group">
                    <label for="argsInput">Arguments (one per line)</label>
                    <vscode-text-area id="argsInput" placeholder="e.g.\\n-m\\nfastmcp\\nrun\\n/path/to/server.py"></vscode-text-area>
                    <small style="color: var(--vscode-descriptionForeground)">Each argument will be parsed individually</small>
                </div>
            </div>

            <div id="sse-section">
                <div class="form-group">
                    <label for="urlInput">SSE Endpoint URL</label>
                    <vscode-text-field id="urlInput" placeholder="e.g. http://localhost:8000/sse"></vscode-text-field>
                </div>
            </div>

            <br/>
            <vscode-button id="saveBtn" appearance="primary">Save Configuration</vscode-button>

            <script>
                const vscode = acquireVsCodeApi();
                
                const typeDropdown = document.getElementById('serverType');
                const stdioSection = document.getElementById('stdio-section');
                const sseSection = document.getElementById('sse-section');
                const saveBtn = document.getElementById('saveBtn');

                // Initial render
                stdioSection.style.display = 'flex';

                typeDropdown.addEventListener('change', (e) => {
                    const label = document.querySelector('label[for="urlInput"]');
                    if (e.target.value === 'stdio') {
                        stdioSection.style.display = 'flex';
                        sseSection.style.display = 'none';
                    } else if (e.target.value === 'http') {
                        stdioSection.style.display = 'none';
                        sseSection.style.display = 'flex';
                        if (label) label.textContent = 'Streamable HTTP Endpoint URL';
                        const urlInput = document.getElementById('urlInput');
                        if (urlInput) urlInput.placeholder = 'e.g. http://localhost:8000/mcp';
                    } else {
                        stdioSection.style.display = 'none';
                        sseSection.style.display = 'flex';
                        if (label) label.textContent = 'SSE Endpoint URL';
                        const urlInput = document.getElementById('urlInput');
                        if (urlInput) urlInput.placeholder = 'e.g. http://localhost:8000/sse';
                    }
                });

                saveBtn.addEventListener('click', () => {
                    const serverName = document.getElementById('serverName').value;
                    const type = typeDropdown.value;
                    const command = document.getElementById('commandInput').value;
                    const args = document.getElementById('argsInput').value;
                    const url = document.getElementById('urlInput').value;

                    vscode.postMessage({
                        command: 'saveServer',
                        data: {
                            serverName,
                            type,
                            command,
                            args,
                            url
                        }
                    });
                });

                // Add enter key support
                document.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' && e.target.tagName.toLowerCase() !== 'vscode-text-area') {
                        saveBtn.click();
                    }
                });
            </script>
        </body>
        </html>`;
    }
}
