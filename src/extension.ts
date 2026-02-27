import * as vscode from 'vscode';
import { McpServerProvider } from './providers/McpServerProvider';
import { SimulatorWebviewPanel } from './webview/SimulatorWebviewPanel';
import { ConfigWebviewPanel } from './webview/ConfigWebviewPanel';

export function activate(context: vscode.ExtensionContext) {
	console.log('MCPRunner extension is active.');

	const mcpProvider = new McpServerProvider();

	vscode.window.registerTreeDataProvider('mcprunner-servers-view', mcpProvider);

	context.subscriptions.push(
		vscode.commands.registerCommand('mcprunner.refreshServers', () => mcpProvider.refresh()),
		vscode.commands.registerCommand('mcprunner.addServer', () => {
			ConfigWebviewPanel.createOrShow(context.extensionUri);
		}),
		vscode.commands.registerCommand('mcprunner.deleteServer', (node) => {
			if (node && node.serverName) {
				vscode.window.showInformationMessage(`Delete ${node.serverName} manually in settings.`);
				vscode.commands.executeCommand('workbench.action.openSettings', 'mcprunner.servers');
			}
		}),
		vscode.commands.registerCommand('mcprunner.simulateTool', (node) => {
			// Fallback or read from args
			const toolName = node?.label || node?.toolName;
			const serverName = node?.serverName;
			const description = node?.toolDescription || node?.description;
			const inputSchema = node?.inputSchema;
			if (toolName && serverName) {
				SimulatorWebviewPanel.createOrShow(context.extensionUri, serverName, toolName, description, inputSchema);
			}
		})
	);
}

export function deactivate() { }
