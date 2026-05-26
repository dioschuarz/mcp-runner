import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { McpServerConfig } from "../types";

export class McpConnectionManager {
    private clients: Map<string, Client> = new Map();

    async connect(name: string, config: McpServerConfig): Promise<Client> {
        if (this.clients.has(name)) {
            return this.clients.get(name)!;
        }

        const client = new Client(
            { name: "vscode-mcprunner", version: "0.1.0" },
            { capabilities: {} }
        );

        if (config.type === 'stdio') {
            const command = config.command || "node";
            const args = config.args || [];
            const envParams = { ...process.env, ...config.env } as Record<string, string>;
            const transport = new StdioClientTransport({
                command,
                args,
                env: envParams
            });
            await client.connect(transport);
        } else if (config.type === 'sse') {
            const url = new URL(config.url || "http://localhost:8000/sse");
            const transport = new SSEClientTransport(url);
            await client.connect(transport);
        } else if (config.type === 'http') {
            const url = new URL(config.url || "http://localhost:8000/mcp");
            const transport = new StreamableHTTPClientTransport(url);
            await client.connect(transport);
        } else {
            throw new Error(`Unsupported transport type: ${config.type}`);
        }

        this.clients.set(name, client);
        return client;
    }

    async getTools(name: string) {
        const client = this.clients.get(name);
        if (!client) {
            throw new Error(`Server ${name} is not connected.`);
        }
        const tools = await client.listTools();
        return tools.tools;
    }

    async callTool(serverName: string, toolName: string, args: any) {
        const client = this.clients.get(serverName);
        if (!client) {
            throw new Error(`Server ${serverName} is not connected.`);
        }
        return await client.callTool({ name: toolName, arguments: args });
    }

    async disconnect(name: string) {
        const client = this.clients.get(name);
        if (client) {
            try { await client.close(); } catch (e) { console.error('Error closing client', e); }
            this.clients.delete(name);
        }
    }

    async disconnectAll() {
        for (const [name, client] of this.clients.entries()) {
            try { await client.close(); } catch (e) { console.error('Error closing client', e); }
        }
        this.clients.clear();
    }
}

export const mcpManager = new McpConnectionManager();
