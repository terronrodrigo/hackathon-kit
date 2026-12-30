# Hackathon Kit roadmap

## English

The public beta is for local testing with fictional data. The items under consideration have no committed dates.

### Current scope

- Organizers manage teams, invite participants by token and replace access for returning team members. The app does not send email.
- Operators can create a snapshot without active access credentials and restore it to an empty installation.
- Mentors offer time slots. Teams book a slot, record a text checkpoint and submit an HTTPS solution link. A repository link is optional.
- Organizers can filter teams by missing checkpoints, submissions and bookings. Users can download a calendar snapshot of an active booking.
- Each judge evaluates all submitted projects against weighted criteria. Organizers track each judge's progress. Only organizers can see the ranking.

### Under consideration

- Store attachments with access controls and define upload deadlines alongside the existing submission deadline.
- Add optional SMTP delivery and automatic calendar updates. Keep token invitations usable without email.
- Evaluate PostgreSQL alongside SQLite, more granular role-based access and an audit trail for permission and score changes.

### Regression checks

Test sign-in and logout both directly and behind a reverse proxy. Logging out must invalidate only the current session. Check that concurrent bookings cannot claim the same slot and that rankings stay private. Test keyboard navigation, visible focus and screen reader announcements for errors.

## Português (PT-BR)

A beta pública serve para testes locais com dados fictícios. Os itens em análise não têm datas definidas.

### Escopo atual

- A organização gerencia equipes, convida participantes por token e reemite o acesso de integrantes da equipe. A aplicação não envia e-mails.
- A operação pode gerar uma cópia sem credenciais de acesso ativas e restaurá-la em uma instalação vazia.
- Mentores oferecem horários. As equipes reservam um horário, registram um checkpoint em texto e enviam um link HTTPS para a solução. O link do repositório é opcional.
- A organização pode filtrar equipes sem checkpoint, envio ou reserva. É possível baixar uma reserva ativa para o calendário.
- Cada jurado avalia todos os projetos enviados com base em critérios ponderados. A organização acompanha o progresso de cada jurado. Só a organização pode ver a classificação.

### Em análise

- Armazenar anexos com controle de acesso e definir prazos para anexá-los, além do prazo de entrega já existente.
- Oferecer envio opcional por SMTP e atualizações automáticas de calendário. Manter os convites por token sem exigir e-mail.
- Avaliar o PostgreSQL como alternativa ao SQLite, permissões mais detalhadas por função e uma trilha de auditoria para alterações de permissões e notas.

### Testes de regressão

Teste a entrada e a saída da conta com e sem proxy reverso. Sair deve invalidar apenas a sessão atual. Confira se duas equipes não conseguem reservar o mesmo horário e se a classificação continua restrita à organização. Teste a navegação por teclado, o foco visível e a leitura de mensagens de erro por leitores de tela.
