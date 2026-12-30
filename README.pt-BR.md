# Hackathon Kit

**A plataforma de código aberto para organizar hackathons.**

[English](README.md) · [Operação](docs/operations.md) · [Plano de desenvolvimento](ROADMAP.md) · [Segurança](SECURITY.md)

[Conheça a plataforma](https://terronrodrigo.github.io/hackathon-kit/) · [Contribua](CONTRIBUTING.md) · [Verificações](https://github.com/terronrodrigo/hackathon-kit/actions/workflows/verify.yml)

**Beta pública · Use apenas dados fictícios.** O Hackathon Kit adota a [GNU Affero General Public License, somente a versão 3](LICENSE) (`AGPL-3.0-only`). A aplicação não exige conta em serviços externos.

A organização pode conduzir um evento pequeno desde a formação das equipes até a avaliação. A equipe compartilha uma entrega. Cada mentor administra a própria agenda, e os jurados avaliam os projetos enviados. A interface oferece inglês e português do Brasil.

## Testar com Docker

Instale Git, Docker e Compose v2. No terminal, execute:

```sh
git clone https://github.com/terronrodrigo/hackathon-kit.git
cd hackathon-kit
docker compose up --build demo
```

Abra [localhost:3000](http://localhost:3000) nesse endereço exato e selecione **PT-BR**. Use apenas dados fictícios. A demonstração permite escolher qualquer perfil, inclusive administrador. Mantenha o acesso local. O processo guarda tudo na memória e perde as alterações ao reiniciar. Pare a demonstração antes de iniciar o serviço persistente.

1. Entre como **Sky**, da Open Studio. Preencha a descrição e o link HTTPS da solução. O link do repositório é opcional. Em **Mentorias**, reserve o primeiro horário disponível de Taylor.
2. Saia e entre como **Taylor**. Adicione o link da sala. Entre como **Kim** para conferir se a mesma reserva aparece para outro integrante da equipe. Baixe a reserva para o seu calendário. Alterações e cancelamentos não atualizam arquivos já baixados.
3. Entre como **Jordan**. Avalie a Open Studio nos três critérios e envie o voto. O primeiro voto bloqueia a edição do projeto.
4. Entre como **Morgan**. Em **Avaliação e classificação**, confira a quantidade de votos, a nota ponderada e o progresso do jurado. Editar um voto não aumenta a contagem.
5. Em **Equipes**, filtre quem ainda não enviou o checkpoint ou o projeto, ou quem não tem reserva de mentoria. A busca funciona dentro de cada filtro. Uma reserva não comprova presença.

A demonstração começa com três equipes, dois projetos enviados, dois mentores e dois jurados. Os links são ilustrativos. Use Atualizar depois que outra pessoa fizer uma alteração.

## Executar sem Docker

Requer Node.js 24.x a partir de 24.13 e npm:

```sh
npm ci --ignore-scripts
npm run build
npm run demo
```

Para trabalhar com dados persistentes de **teste**, pare a demonstração e execute:

```sh
npm run bootstrap -- "Maratona local" "Educação" "Clima"
npm start
```

Entre com o token de uso único exibido pelo primeiro comando. Não o coloque em URLs, chamados ou registros compartilhados. Crie uma equipe antes de convidar seus participantes. Compartilhe o convite em privado. A aplicação não envia e-mails. Para usar Docker com persistência, recuperar acesso ou configurar a aplicação, consulte o [guia de operação](docs/operations.md).

## Escopo

- A interface em React e Vite e a API em TypeScript usam a mesma origem. Um único processo Node.js mantém eventos separados em SQLite sem conector para bancos de produção.
- O checkpoint é em texto. A entrega aceita links, sem anexos. Os pesos são impacto (40%), execução (35%) e originalidade (25%). Os jurados têm o mesmo peso. A classificação parcial fica restrita à organização.
- Esta extração seletiva não substitui uma instalação existente. Não inclui e-mail, convites de calendário, anexos, certificados, pagamentos nem migração de eventos. Antes de um evento real, consulte as [condições de lançamento](docs/release.md).

## Projeto

[Contribuições](CONTRIBUTING.md) · [Arquitetura e operação](docs/operations.md) · [Limites entre comunidade e oferta comercial](docs/open-core.md)

Execute `npm run check`, `npm run typecheck`, `npm test` e `npm run build` em uma pasta limpa. O fluxo de verificação não tem credenciais de produção nem etapa de publicação.

## Licença e código-fonte

O build gera `/source.zip`, `/LICENSE.txt` e `/NOTICE.txt`. O rodapé oferece os três links antes e depois do login. O ZIP inclui código, instalação e testes, sem os dados da operação. Gere um novo build a cada alteração e verifique se o ZIP corresponde à versão em uso antes de disponibilizar acesso pela rede. Componentes de terceiros mantêm suas próprias licenças. Consulte as [condições de lançamento](docs/release.md).
