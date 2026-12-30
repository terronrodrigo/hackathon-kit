# Operator guide / Guia de operação

[English](../README.md) · [Português](../README.pt-BR.md)

## Persistent trial / Teste persistente

Stop the demo first. Use only an isolated environment. / Pare a demonstração antes de iniciar. Use apenas um ambiente isolado.

```sh
docker compose stop demo
docker compose up -d --build kit
docker compose exec kit node server/bootstrap.ts "Community Sprint" "Education" "Climate"
```

Open [localhost:3000](http://localhost:3000). The last command creates a new event, never resets one, and prints a private token once. Use **Invite** to grant one role per identity. The organizer can also invite another administrator. The default submission deadline is seven days after setup. A different event name creates another event, not another administrator for the same event.

Abra [localhost:3000](http://localhost:3000). O último comando cria um novo evento sem redefinir um existente e exibe um token privado uma vez. Use **Convidar** para dar uma função por identidade, inclusive de administrador. O prazo inicial de envio é de sete dias após a criação. Outro nome cria outro evento, não um novo administrador para o mesmo evento.

### Returning members / Recuperar acesso

**Participants:** in the persistent app, open **Teams**, select the team, verify the name and short ID, then select the key beside the participant. Confirm **Reissue invitation**. The old session and invitation stop working immediately. Membership, bookings and submissions stay in place. Share the new token privately with the verified recipient. For other roles, use the local operator command below.

**Participantes:** no modo persistente, abra **Equipes**, selecione a equipe, confira o nome e o identificador curto e selecione a chave ao lado do participante. Confirme **Reemitir convite**. A sessão e o convite anteriores perdem a validade na hora. A equipe, as reservas e as entregas continuam iguais. Confirme a identidade da pessoa antes de enviar o novo token em privado. Para os demais perfis, use o comando local abaixo.

First list members privately, then replace MEMBER_ID with the intended member's ID. The second command invalidates that member's prior invitation and session. For native mode, replace `docker compose exec kit node server/reissue.ts` with `npm run reissue --`.

Liste os membros em terminal privado, confira a identidade e troque MEMBER_ID pelo identificador correto. O segundo comando invalida o convite e a sessão anteriores desse membro. Sem Docker, substitua `docker compose exec kit node server/reissue.ts` por `npm run reissue --`.

```sh
docker compose exec kit node server/reissue.ts "Community Sprint"
docker compose exec kit node server/reissue.ts "Community Sprint" MEMBER_ID
```

### Storage / Armazenamento

- Demo: memory only. Persistent: `.data/kit.sqlite` or the named volume `kit_data` at `/app/.data`. Run one server per volume. Never mount a pre-existing database or use network storage. Do not use `down -v` on a volume you need.
- Demonstração: somente memória. Persistente: `.data/kit.sqlite` ou volume `kit_data` em `/app/.data`. Use um servidor por volume. Não monte um banco existente nem armazenamento de rede. Nunca use `down -v` em volumes que deseja preservar.

### Backup and recovery / Backup e restauração

Use a unique file name in a protected directory. The backup includes **all events** on the instance and may contain private material. It is not encrypted. The snapshot tool checks the schema and integrity, excludes invitations and sessions from the copy and refuses to overwrite an existing destination. Only restore your own trusted backups. Use a fresh installation of the same version **before** starting it. Reissue the organizer's access locally after restoring.

Use um nome novo em uma pasta protegida. O backup contém **todos os eventos** da instância e pode conter material privado. Não há criptografia do arquivo. A ferramenta verifica o esquema e a integridade, exclui convites e sessões da cópia e recusa sobrescrever o destino. Restaure apenas backups próprios de origem confiável. Use uma instalação nova da mesma versão **antes** de iniciá-la. Reemita o acesso da organização pelo terminal depois da restauração.

**Native / Sem Docker** (first command in the source installation, second in a fresh copy / primeiro comando na origem, segundo em uma cópia nova):

```sh
npm run backup -- /private/path/trial-01.sqlite
npm run restore -- /private/path/trial-01.sqlite
```

**Docker Compose** (default project, unused local directory, new recovery project / projeto padrão, pasta local inédita, novo projeto de recuperação):

```sh
mkdir -m 700 ../kit-trial-01
docker compose exec -T kit node scripts/snapshot.mjs backup .data/trial-01.sqlite
docker compose cp kit:/app/.data/trial-01.sqlite ../kit-trial-01/trial-01.sqlite
docker compose -p kit-recovery-01 run --rm --build --no-deps -T -v "$PWD/../kit-trial-01/trial-01.sqlite:/snapshot.sqlite:ro" kit node scripts/snapshot.mjs restore /snapshot.sqlite
docker compose -p kit-recovery-01 run --rm --no-deps -T kit node server/reissue.ts "Community Sprint"
```

Stop on any error. The container user must be able to read the snapshot. Use a restricted file permission, never a publicly readable copy. Use the same `-p kit-recovery-01` for all recovery commands. Stop the original before starting the restored server on the same port.

Pare em caso de erro. O usuário do contêiner precisa conseguir ler o arquivo. Mantenha a permissão restrita. Use o mesmo `-p kit-recovery-01` em todos os comandos de recuperação. Pare o original antes de iniciar o servidor restaurado na mesma porta.

## Architecture and rules

Browser → same-origin HTTP API → action validation → event-scoped SQLite transaction → role-filtered response. No caller supplies an event ID. `server/schema.sql` defines version 1. Composite keys guard event boundaries. Storage initialization refuses other schema versions. No upgrade tool is included.

- `GET /healthz` is a local process and database check. `GET /api/state` returns the current view. `POST /api/action` accepts JSON only, up to 32 KiB, from the configured origin. See [contracts](../shared.ts). Unrecognized routes return JSON errors.
- Serve at the root only, not under a path prefix. The default origin is `http://localhost:3000`. For a controlled HTTPS trial set `KIT_ORIGIN` to the browser's exact origin without a trailing slash. The proxy must preserve Origin, cookies and paths, terminate TLS, avoid caching responses, omit bodies from logs and limit abuse. Native mode accepts `KIT_PORT`. Never proxy the demo. Container ports bind to host loopback.
- One-use invitations expire in 24 hours. Sessions last 12 hours. Access tokens are stored as hashes. The server limits failed invitation attempts per direct peer, which can be shared behind a proxy. Use a private channel and verify identity before delivery. Revocation through logout is server-side.
- Team members share one checkpoint and project. An open switch and the deadline govern both. Team creation also ends at the deadline. Last accepted write wins until the first judge vote locks the project. Review only after the event's submission period if entrants must keep editing.
- Each slot is 30 minutes, on a UTC half-hour boundary in the next 90 days. UI times use the browser timezone. One booking per team and mentor per time. A booking gives the mentor access to that team's checkpoint, not its submission. Cancellation before start clears the room. Past bookings are not attendance evidence.
- Scores range from 1 to 5. Multiply each by its criterion weight, divide by the sum of weights and average submitted judge ballots. The dashboard excludes unrated projects, displays a provisional ranking and shares positions for equal scores. Progress uses submitted projects as the denominator. One ballot per judge and project, editable.

## Arquitetura e regras

Navegador → API na mesma origem → validação da ação → transação SQLite do evento → resposta filtrada pela função. A sessão determina o evento. As chaves compostas isolam os registros. O [esquema](../server/schema.sql) usa a versão 1. A aplicação recusa versões incompatíveis e não inclui ferramenta de migração.

- `GET /healthz` verifica o processo e a conexão local. `GET /api/state` traz a visão da pessoa. `POST /api/action` aceita apenas JSON de até 32 KiB da origem configurada. Consulte os [contratos](../shared.ts). Rotas desconhecidas retornam erros em JSON.
- Sirva na raiz do domínio, sem prefixo de caminho. A origem padrão é `http://localhost:3000`. Para um teste controlado em HTTPS, defina `KIT_ORIGIN` com a origem exata do navegador, sem barra final. O proxy deve preservar Origin, cookies e caminhos, terminar TLS, não armazenar respostas em cache, omitir corpos dos registros e limitar abusos. Fora do Docker, use `KIT_PORT` para a porta. Nunca exponha a demonstração. As portas do Compose só atendem localmente.
- Convites de uso único expiram em 24 horas. Sessões duram 12 horas. O servidor guarda hashes dos tokens e limita tentativas inválidas pelo endereço da conexão direta, que pode ser compartilhado atrás de proxy. Confira a identidade antes de enviar convites em canal privado. Sair revoga a sessão no servidor.
- A equipe compartilha um checkpoint e um projeto. Ambos dependem da abertura dos envios e do prazo. O prazo também encerra a criação de equipes. Prevalece a última alteração aceita. O primeiro voto bloqueia o projeto. Avalie depois do prazo se as equipes precisarem editar até o encerramento.
- Cada horário dura 30 minutos e começa na hora ou meia hora em UTC dentro dos próximos 90 dias. A interface exibe o fuso do navegador. Cada equipe e cada mentor podem ter uma reserva por horário. A reserva libera o checkpoint para o mentor, não a entrega. Cancelar antes do início apaga a sala. O histórico não comprova presença.
- Cada nota de 1 a 5 é multiplicada pelo peso do critério. Divide-se a soma pela soma dos pesos e calcula-se a média dos votos enviados. A classificação parcial não inclui projetos sem votos. Notas iguais dividem a posição. O progresso considera projetos enviados. Cada jurado pode atualizar seu único voto por projeto.
