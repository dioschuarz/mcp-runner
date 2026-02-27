import * as vscode from "vscode";
import { mcpManager } from "../core/McpConnectionManager";

export class SimulatorWebviewPanel {
    public static currentPanel: SimulatorWebviewPanel | undefined;
    private readonly _panel: vscode.WebviewPanel;
    private readonly _extensionUri: vscode.Uri;
    private _disposables: vscode.Disposable[] = [];
    private _currentContext: any = null;

    private constructor(panel: vscode.WebviewPanel, extensionUri: vscode.Uri) {
        this._panel = panel;
        this._extensionUri = extensionUri;

        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

        this._panel.webview.onDidReceiveMessage(
            async (message) => {
                switch (message.command) {
                    case "executeTool":
                        this.handleExecuteTool(message.serverName, message.toolName, message.argsJSON);
                        return;
                }
            },
            null,
            this._disposables
        );
    }

    public static createOrShow(extensionUri: vscode.Uri, serverName: string, toolName: string, description?: string, inputSchema?: any) {
        const column = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;

        if (SimulatorWebviewPanel.currentPanel) {
            SimulatorWebviewPanel.currentPanel._panel.reveal(column);
            SimulatorWebviewPanel.currentPanel.setContext(serverName, toolName, description, inputSchema);
            return;
        }

        const panel = vscode.window.createWebviewPanel(
            "mcpSimulator",
            "MCP Call Simulator",
            column || vscode.ViewColumn.One,
            {
                enableScripts: true,
                localResourceRoots: [extensionUri],
            }
        );

        SimulatorWebviewPanel.currentPanel = new SimulatorWebviewPanel(panel, extensionUri);
        SimulatorWebviewPanel.currentPanel.setContext(serverName, toolName, description, inputSchema);
    }

    public setContext(serverName: string, toolName: string, description?: string, inputSchema?: any) {
        this._currentContext = { serverName, toolName, description, inputSchema };
        this._update();
    }

    private async handleExecuteTool(serverName: string, toolName: string, argsJSON: string) {
        try {
            let args = {};
            if (argsJSON.trim() !== '') {
                try {
                    args = JSON.parse(argsJSON);
                } catch (e) {
                    vscode.window.showErrorMessage("Invalid JSON Arguments");
                    return;
                }
            }

            this._panel.webview.postMessage({ command: "executionStarted" });

            const startTime = performance.now();
            const response = await mcpManager.callTool(serverName, toolName, args);
            const endTime = performance.now();

            const duration = (endTime - startTime).toFixed(2);

            this._panel.webview.postMessage({
                command: "executionFinished",
                duration: duration,
                payload: response
            });
        } catch (error: any) {
            this._panel.webview.postMessage({
                command: "executionError",
                error: error.message || String(error)
            });
        }
    }

    public dispose() {
        SimulatorWebviewPanel.currentPanel = undefined;
        this._panel.dispose();
        while (this._disposables.length) {
            const x = this._disposables.pop();
            if (x) {
                x.dispose();
            }
        }
    }

    private _update() {
        if (!this._currentContext) { return; }
        const webview = this._panel.webview;
        this._panel.title = `Simulator: ${this._currentContext.toolName}`;
        this._panel.webview.html = this._getHtmlForWebview(webview);
    }

    private _getHtmlForWebview(webview: vscode.Webview) {
        const stateStr = JSON.stringify(this._currentContext || {});
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>MCP Simulator</title>
    <style>
        body {
            font-family: var(--vscode-font-family);
            color: var(--vscode-editor-foreground);
            background-color: var(--vscode-editor-background);
            padding: 20px;
            display: flex;
            flex-direction: column;
            gap: 15px;
            height: 100vh;
            box-sizing: border-box;
        }
        h2 { margin: 0; padding-bottom: 10px; border-bottom: 1px solid var(--vscode-panel-border); }
        .row { display: flex; flex-direction: column; gap: 5px; }
        .row label { font-weight: bold; }
        textarea {
            width: 100%;
            height: 120px;
            background: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            font-family: monospace;
            padding: 8px;
            box-sizing: border-box;
            resize: vertical;
        }
        button {
            padding: 8px 16px;
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            cursor: pointer;
            align-self: flex-start;
            font-weight: bold;
        }
        button:hover { background: var(--vscode-button-hoverBackground); }
        .output-container {
            flex: 1;
            display: flex;
            flex-direction: column;
            gap: 5px;
            margin-top: 10px;
        }
        .stats {
            font-size: 0.9em;
            color: var(--vscode-descriptionForeground);
            height: 20px;
        }
        .stats span.success { color: var(--vscode-testing-iconPassed); }
        .stats span.error { color: var(--vscode-testing-iconFailed); }
        pre {
            flex: 1;
            background: var(--vscode-editorWidget-background);
            border: 1px solid var(--vscode-widget-border);
            padding: 10px;
            overflow: auto;
            margin: 0;
            white-space: pre-wrap;
            word-wrap: break-word;
        }
        
        #toolDescriptionDisplay {
            margin-bottom: 10px; 
            color: var(--vscode-descriptionForeground);
            white-space: pre-wrap;
            line-height: 1.4;
        }
    </style>
</head>
<body>
    <h2>Execute Tool: <span id="toolNameDisplay">-</span> on <span id="serverNameDisplay">-</span></h2>
    <div id="toolDescriptionDisplay" style="display: none;"></div>
    <div id="toolSchemaDisplay" style="margin-bottom: 15px; font-size: 0.9em; padding: 10px; background: var(--vscode-textBlockQuote-background); border-left: 3px solid var(--vscode-textBlockQuote-border); display: none;"></div>
    
    <div class="row">
        <label for="argsJSON">Arguments (JSON format)</label>
        <textarea id="argsJSON" placeholder='{"arg1": "value"}'></textarea>
    </div>
    
    <button id="executeBtn">Execute Call</button>
    
    <div class="output-container">
        <label>Response</label>
        <div class="stats" id="statsDisplay">Idle</div>
        <pre id="outputDisplay">Waiting for execution...</pre>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        const initialState = ${stateStr};
        
        let currentServerName = initialState.serverName || '';
        let currentToolName = initialState.toolName || '';

        document.getElementById('serverNameDisplay').textContent = currentServerName;
        document.getElementById('toolNameDisplay').textContent = currentToolName;

        const descEl = document.getElementById('toolDescriptionDisplay');
        if (initialState.description) {
            descEl.textContent = initialState.description;
            descEl.style.display = 'block';
        } else {
            descEl.style.display = 'none';
        }

        const schemaEl = document.getElementById('toolSchemaDisplay');
        if (initialState.inputSchema && initialState.inputSchema.properties) {
            let schemaHtml = '<strong>Input Schema:</strong><ul>';
            let examplePayload = {};
            for (const [key, prop] of Object.entries(initialState.inputSchema.properties)) {
                const isReq = (initialState.inputSchema.required || []).includes(key);
                const reqStr = isReq ? ' <span style="color:var(--vscode-errorForeground)">*</span>' : '';
                const descStr = prop.description ? \` - \${prop.description}\` : '';
                const typeStr = prop.type || 'any';
                schemaHtml += \`<li><code>\${key}</code>\${reqStr} (\${typeStr})\${descStr}</li>\`;
                
                // Build example payload
                if (typeStr === 'string') examplePayload[key] = "";
                else if (typeStr === 'number' || typeStr === 'integer') examplePayload[key] = 0;
                else if (typeStr === 'boolean') examplePayload[key] = false;
                else if (typeStr === 'array') examplePayload[key] = [];
                else if (typeStr === 'object') examplePayload[key] = {};
                else examplePayload[key] = null;
            }
            schemaHtml += '</ul>';
            schemaEl.innerHTML = schemaHtml;
            schemaEl.style.display = 'block';
            
            document.getElementById('argsJSON').value = JSON.stringify(examplePayload, null, 2);
        } else {
            schemaEl.style.display = 'none';
            document.getElementById('argsJSON').value = '{}';
        }

        window.addEventListener('message', event => {
            const message = event.data;
            switch (message.command) {
                case 'executionStarted':
                    document.getElementById('executeBtn').disabled = true;
                    document.getElementById('executeBtn').textContent = 'Executing...';
                    document.getElementById('statsDisplay').textContent = 'Running callTool...';
                    document.getElementById('outputDisplay').textContent = '';
                    break;
                case 'executionFinished':
                    document.getElementById('executeBtn').disabled = false;
                    document.getElementById('executeBtn').textContent = 'Execute Call';
                    
                    const payloadString = JSON.stringify(message.payload, null, 2);
                    const bytes = new Blob([payloadString]).size;
                    const kb = (bytes / 1024).toFixed(2);
                    const estTokens = Math.ceil(payloadString.length / 4);

                    document.getElementById('statsDisplay').innerHTML = \`
                        <span class="success">Success</span> | 
                        Latency: \${message.duration}ms | 
                        Size: \${kb} KB | 
                        Est. Tokens: ~\${estTokens}
                    \`;
                    document.getElementById('outputDisplay').textContent = payloadString;
                    break;
                case 'executionError':
                    document.getElementById('executeBtn').disabled = false;
                    document.getElementById('executeBtn').textContent = 'Execute Call';
                    document.getElementById('statsDisplay').innerHTML = \`<span class="error">Failed</span>\`;
                    document.getElementById('outputDisplay').textContent = message.error;
                    break;
            }
        });

        document.getElementById('executeBtn').addEventListener('click', () => {
            const argsJSON = document.getElementById('argsJSON').value;
            vscode.postMessage({
                command: 'executeTool',
                serverName: currentServerName,
                toolName: currentToolName,
                argsJSON: argsJSON
            });
        });
    </script>
</body>
</html>`;
    }
}
