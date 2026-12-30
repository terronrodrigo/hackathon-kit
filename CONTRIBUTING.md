# Contributing to Hackathon Kit

## English

Hackathon Kit uses [AGPL-3.0-only](LICENSE). Submit only work you are authorized to contribute under those terms. Identify third-party components and retain their notices. Do not import code or data from a customer project without a documented rights review. Use [GitHub issues](https://github.com/terronrodrigo/hackathon-kit/issues) for reproducible bugs and improvements, never for sensitive reports.

### Local setup and checks

Use Node.js 24.x (24.13.0 or newer). The app uses React and Vite, with a TypeScript server running in one Node.js process backed by SQLite. Run the CI commands from the project root:

```sh
npm ci --ignore-scripts
npm run typecheck
npm test
npm run build
npm run check
```

After the build, run `npm run demo` and open <http://localhost:3000>. Use synthetic data.

### Requesting review

- Keep each change focused. Describe the problem, expected behavior and steps to verify it.
- Add a regression test for fixes. For permissions, test both allowed and denied actions. Report which checks ran and any gaps.
- Review additions to `scripts/source-files.json` by hand. Only approved paths enter the downloadable archive. Rebuild and inspect `/source.zip`. Never add runtime data.
- Update both languages together. Keep credentials, invitation links and real event data out of examples and screenshots.
- Report suspected vulnerabilities privately. Follow [SECURITY.md](SECURITY.md).

## Português (PT-BR)

O Hackathon Kit adota a [AGPL-3.0-only](LICENSE). Envie apenas trabalhos que você tenha autorização para oferecer nesses termos. Identifique componentes de terceiros e preserve seus avisos. Não importe código nem dados de projetos de clientes sem revisão documentada de direitos. Use as [issues do GitHub](https://github.com/terronrodrigo/hackathon-kit/issues) para propor melhorias e relatar erros reproduzíveis, nunca para relatos sensíveis.

### Ambiente local e verificações

Use o Node.js 24.x (a partir da versão 24.13.0). A aplicação usa React e Vite. O servidor em TypeScript roda em um único processo Node.js com SQLite. Na raiz do projeto, execute os comandos da integração contínua (CI):

```sh
npm ci --ignore-scripts
npm run typecheck
npm test
npm run build
npm run check
```

Após o build, execute `npm run demo` e abra <http://localhost:3000>. Use dados fictícios.

### Como pedir revisão

- Limite cada alteração a um objetivo. Descreva o problema, o comportamento esperado e os passos para verificá-lo.
- Inclua um teste de regressão para cada correção. Para permissões, teste ações permitidas e negadas. Informe o que verificou e o que ficou pendente.
- Revise manualmente as adições a `scripts/source-files.json`. Só os caminhos aprovados entram no pacote. Refaça o build e confira `/source.zip`. Nunca inclua dados de uso.
- Atualize os dois idiomas juntos. Não inclua credenciais, links de convite ou dados reais de eventos em exemplos ou capturas de tela.
- Relate suspeitas de vulnerabilidade em particular. Siga as orientações de [SECURITY.md](SECURITY.md).
