# MCPManager VS Code Extension - Initial Plan

## 1. Visão Geral (Overview)
A extensão **MCPManager** tem como objetivo ser um ambiente completo dentro do VS Code para gerenciar, testar e interagir com servidores MCP (Model Context Protocol). A extensão deverá suportar MCPs executados localmente via `stdio` (ex: Python, Node, **FastMCP**) e conexões remotas via Server-Sent Events (`sse`). Será hospedada no Marketplace do VS Code e deve interagir muito bem com outros clientes e ferramentas do ecossistema.

## 2. Features da Primeira Versão (v0.1.0 - MVP)
- **Descoberta e Listagem de MCPs:** 
  - Interface na Sidebar (Tree View) listando cada MCP configurado.
  - Possibilidade de adicionar novos perfis de MCPs (inserindo caminho do script/ambiente virtual, comando FastMCP, ou URL SSE).
  - (Opcional) Auto-discovery lendo arquivos de configuração existentes no sistema.
- **Conexão e Extração de Metadados:**
  - Suporte ao transporte `stdio` (execução local).
  - **Compatibilidade Híbrida:** Suporte total tanto para o **SDK Padrão do MCP** (oficial `@modelcontextprotocol/sdk` em TS/Python) quanto para o **FastMCP** (garantindo parsing correto de chamadas assíncronas, context handlers e injeção de dependências).
  - Suporte ao transporte `sse` (local ou remoto).
  - Ao conectar no MCP, obter e listar automaticamente todas as **Tools** (ferramentas) disponibilizadas pelo servidor.
- **Simulador de Chamadas (Call Simulator):**
  - Permitir selecionar uma ferramenta da lista (na interface) e abrir um Webview Panel focado.
  - No Webview, o usuário poderá preencher um formulário ou inserir os JSON Params diretamente.
  - **Medição de Tempo (Response Time):** Cálculo e exibição da duração exata (latência) de cada chamada para os MCPs.
  - Exibição do payload de resposta detalhada, com output original bem formatado, status e os erros quando ocorrerem.

## 3. Experiência de Usuário e UI (VS Code)
1. **Activity Bar Icon:** Um ícone nativo (ex: conector/plug) exclusivo para a extensão na barra lateral do VS Code.
2. **Sidebar (Tree View):**
   - Lista dividida entre "Servers Conectados" e "Servers Configurados (offline)".
   - Ferramentas listadas debaixo de cada servidor ativo. Botões inline de `Play/Execute` ao lado das `tools`.
3. **Editor / Webview (The Simulator):**
   - Renderização limpa da resposta num container JSON.
   - Histórico simples de execuções para debugar as saídas de múltiplas chamadas consecutivas.
4. **Output Channel:** Um canal do VS Code (`Output > MCPManager Protocol Logs`) que trará o log puro da comunicação JSON-RPC enviada/recebida por baixo dos panos (bom para debugging de falhas SSE/protocolo).

## 4. Arquitetura Técnica Base
- **Dependência Principal:** `@modelcontextprotocol/sdk` (Cliente oficial TypeScript que facilita todo o gerenciamento `stdio` e `sse`).
- **Webviews UI:** Recomenda-se utilizar as bibliotecas oficias `@vscode/webview-ui-toolkit` que entregam botões e paineis seguindo os temas exatos do usuário do VS Code.
- **Gerenciamento de Instâncias:** Um service central no extension backend (`McpConnectionManager`) que mantém as chamadas ativas ou as instâncias de Processos filhos (stdio) rodando.

## 5. Passos para Implementação (Desenvolvimento)

### Fase 1: Setup Inicial e Integração do SDK
- [ ] Instalar a biblioteca `@modelcontextprotocol/sdk` via `npm`.
- [ ] Criar as pastas base do projeto (backend da extensão separado da lógica de webview).
- [ ] Configurar tipos básicos e modelos para salvar a configuração dos MCPs no `vscode.workspace.getConfiguration`.

### Fase 2: Sidebar (Tree View) e UI de Lista
- [ ] Criar os arquivos do `McpsTreeDataProvider`.
- [ ] Criar itens iniciais "mock" para visualização, garantindo que botões (Adicionar, Deletar Servidor) e ícones apareçam corretamente.
- [ ] Conectar os comandos (commands do VS Code) criados na TreeView e no `package.json`.

### Fase 3: Transporte e Core do MCP
- [ ] Criar a implementação de Conexão: Classe/Serviço encarregado de ler o `package.json` ou as entradas do usuário e montar o fluxo `stdio` ou conectar no Endpoint `sse` (incluindo parâmetros customizáveis para comandos `fastmcp run`).
- [ ] Processar o `.registerTools()` recebendo as especificações do servidor após inicialização e populando a árvore no painel com estes nós filhos.

### Fase 4: Webview de Simulação e Requisição
- [ ] Construir o painel de Webview (HTML/JS com WebView API).
- [ ] Comunicação de mão dupla `VS Code Extension <--> Webview` (enviar os parâmetros da UI para a extensão fazer a chamada HTTP/Stdio).
- [ ] Implementar a marcação de tempo (Timer nativo / performance.now) englobando o `mcpClient.callTool()`.
- [ ] Retornar o tempo + os dados ou o erro JSON para o Webview exibir com Syntax Highlighting.

### Fase 5: Testes Finais e Documentação
- [ ] Testar cenários específicos pedidos:
  - Validar e checar falhas ao conectar SSE (Token issues, Timeout).
  - Levantar e rodar com um MCP local Python via SDK Padrão (`python -m meu_mcp_test`) e via FastMCP (`fastmcp run server.py`).
- [ ] Colocar imagens de preview e GIFs no `README.md`.
- [ ] Compilar pacote final e testar VSIX (`npm run package`).
