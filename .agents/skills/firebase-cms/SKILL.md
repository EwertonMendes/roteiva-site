---
name: firebase-cms
description: Planejar ou implementar Firestore editorial, autenticação, Storage e publicação estática.
---

# firebase-cms

## Procedimento
Leia ADR-005 e PUBLICACAO.md. Use projeto separado, deny-by-default, menor privilégio, validação schema e sanitização de conteúdo. Build lê somente revisões publicadas; rascunhos nunca chegam ao dist. Não use SDK público para ler artigos. Painel protegido, mídia validada, publicação autenticada, concorrência e rollback. Não habilite cobrança ou crie recursos sem necessidade; não toque no Firebase da aplicação. Teste com emulador quando implementar.

## Critério de conclusão
Entregue alterações ou recomendação verificável, evidência dos testes relevantes e limitações. Atualize docs/ARQUITETURA.md se alterar uma decisão. Não amplie o escopo sem justificativa.
