# Decisão de stack — Sistema de Cadastro de Novos Clientes (MVP)

Decidida pela pessoa em 30/11/2026 (mensagem 37a076b3), na sessão de Construção. Vale para as unidades U1 a U7. NFR Requirements e NFR Design detalham versões, segurança e infraestrutura a partir daqui.

| Parte | Escolha |
|---|---|
| Programa de negócio (Acesso, Clientes, Processos, Historico, Publicacao, Notificacoes) | C# com .NET (ASP.NET Core), API REST/JSON (contrato C1) |
| Programa de interfaces (InterfaceComum, InterfaceCadastro, InterfaceBackoffice) | Aplicação web com React e TypeScript |
| Banco de dados | PostgreSQL |
| Tópico de publicação (contrato C2) | ainda em aberto: depende do tópico das áreas receptoras (dependência D1) |
| E-mail | ainda em aberto: depende do provedor (dependência D2) |

## O que isso destrava e o que fica em aberto

- **Formatador e linter** (`team.md`, Code Style): `dotnet format` e os analisadores do .NET no negócio; ESLint e Prettier nas interfaces, ambos em CI.
- **Testes** (test-after, piso de 80% de linhas): xUnit com cobertura no negócio; Vitest com cobertura nas interfaces.
- **Ferramentas nesta máquina** (verificadas em 30/11/2026): .NET SDK 10.0.300 (preview), Node 24.11.1 e npm 11.6.2 estão instalados. Não há Docker nem cliente PostgreSQL; testes de integração com banco real precisam de um PostgreSQL local ou de contêiner, que ainda não existe aqui.
- **Versão do .NET:** o SDK instalado é uma versão preliminar (preview); decidir em NFR Requirements se o projeto fixa uma versão estável (por exemplo, .NET 8 LTS ou 9) em vez da preliminar.
- **Hospedagem:** a conta AWS não tem serviços de aplicação hoje (C04); fica para Infrastructure Design.
