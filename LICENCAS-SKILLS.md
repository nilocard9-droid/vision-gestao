# Skills do VISION: origem e licenças

Os textos das skills internas (`VISION/js/skills.js`) foram escritos em português para o VISION. Métodos e estruturas foram consultados em novembro de 2026 nestes projetos abertos:

| Projeto | Licença | Uso |
|---|---|---|
| https://github.com/anthropics/knowledge-work-plugins | Apache-2.0 | status report, riscos, processos, mudança, capacidade, conformidade, preparação de reunião |
| https://github.com/phuryn/pm-skills | MIT | resumo de reunião, retrospectiva, priorização, partes interessadas, OKR, SWOT |
| https://github.com/anthropics/financial-services | Apache-2.0 | planilhas (layout, auditoria, limpeza), fechamento mensal, variação, conciliação, DRE (dezembro de 2026) |
| https://github.com/alirezarezvani/claude-skills | MIT | registro de decisões, deliberação, análise de reunião, CAPA, auditoria, gestão de projetos |

Métodos clássicos (PDCA, Ishikawa, GUT, Pareto, RACI, A3, BSC) são de domínio comum.

Skills instaladas depois, em Configurações › Integrações, guardam o repositório, o caminho, a versão (sha) e a licença informada pelo GitHub. Quem instala deve conferir a licença.
As skills `docx`, `pdf`, `pptx` e `xlsx` de `anthropics/skills` não foram copiadas (o repositório não informa licença aberta geral); o VISION já gera Word, PDF e Excel com recursos próprios.

## Skills incluídas com o texto original (`VISION/js/skills-github.js`)

Sem alteração de conteúdo (só o cabeçalho foi separado; as marcadas com * foram cortadas em 16 mil caracteres). Textos das licenças em `VISION/licencas/`.

| Skill | Repositório e caminho | Versão | Licença |
|---|---|---|---|
| summarize-meeting | phuryn/pm-skills/pm-execution/skills/summarize-meeting/SKILL.md | 9af7bfd0bc47 | MIT |
| retro | phuryn/pm-skills/pm-execution/skills/retro/SKILL.md | 9af7bfd0bc47 | MIT |
| prioritization-frameworks | phuryn/pm-skills/pm-execution/skills/prioritization-frameworks/SKILL.md | 9af7bfd0bc47 | MIT |
| stakeholder-map | phuryn/pm-skills/pm-execution/skills/stakeholder-map/SKILL.md | 9af7bfd0bc47 | MIT |
| brainstorm-okrs | phuryn/pm-skills/pm-execution/skills/brainstorm-okrs/SKILL.md | 9af7bfd0bc47 | MIT |
| status-report | anthropics/knowledge-work-plugins/operations/skills/status-report/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| risk-assessment | anthropics/knowledge-work-plugins/operations/skills/risk-assessment/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| process-optimization | anthropics/knowledge-work-plugins/operations/skills/process-optimization/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| change-request | anthropics/knowledge-work-plugins/operations/skills/change-request/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| capacity-plan | anthropics/knowledge-work-plugins/operations/skills/capacity-plan/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| compliance-tracking | anthropics/knowledge-work-plugins/operations/skills/compliance-tracking/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| meeting-briefing | anthropics/knowledge-work-plugins/legal/skills/meeting-briefing/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| meeting-analyzer | alirezarezvani/claude-skills/project-management/skills/meeting-analyzer/SKILL.md | ea7b5ab8da93 | MIT |
| senior-pm | alirezarezvani/claude-skills/project-management/skills/senior-pm/SKILL.md | ea7b5ab8da93 | MIT |
| decision-logger | alirezarezvani/claude-skills/c-level-advisor/skills/decision-logger/SKILL.md | ea7b5ab8da93 | MIT |
| chief-of-staff | alirezarezvani/claude-skills/c-level-advisor/skills/chief-of-staff/SKILL.md | ea7b5ab8da93 | MIT |
| capa-officer | alirezarezvani/claude-skills/ra-qm-team/skills/capa-officer/SKILL.md | ea7b5ab8da93 | MIT |
| qms-audit-expert | alirezarezvani/claude-skills/ra-qm-team/skills/qms-audit-expert/SKILL.md | ea7b5ab8da93 | MIT |
| risk-management-specialist* | alirezarezvani/claude-skills/ra-qm-team/skills/risk-management-specialist/SKILL.md | ea7b5ab8da93 | MIT |
| process-mapper | alirezarezvani/claude-skills/business-operations/skills/process-mapper/SKILL.md | ea7b5ab8da93 | MIT |

## Técnicas da IA

Cache de prompt e conferência por segundo passo (avaliador) seguem ideias dos exemplos públicos de https://github.com/anthropics/claude-cookbooks (MIT). Nenhum código foi copiado.

## Segundo lote de skills incluídas (23/11/2026)

| Skill | Repositório e caminho | Versão | Licença |
|---|---|---|---|
| strategy-red-team | phuryn/pm-skills/pm-execution/skills/strategy-red-team/SKILL.md | 9af7bfd0bc47 | MIT |
| pre-mortem | phuryn/pm-skills/pm-execution/skills/pre-mortem/SKILL.md | 9af7bfd0bc47 | MIT |
| outcome-roadmap | phuryn/pm-skills/pm-execution/skills/outcome-roadmap/SKILL.md | 9af7bfd0bc47 | MIT |
| ansoff-matrix | phuryn/pm-skills/pm-product-strategy/skills/ansoff-matrix/SKILL.md | 9af7bfd0bc47 | MIT |
| business-model | phuryn/pm-skills/pm-product-strategy/skills/business-model/SKILL.md | 9af7bfd0bc47 | MIT |
| lean-canvas | phuryn/pm-skills/pm-product-strategy/skills/lean-canvas/SKILL.md | 9af7bfd0bc47 | MIT |
| pestle-analysis | phuryn/pm-skills/pm-product-strategy/skills/pestle-analysis/SKILL.md | 9af7bfd0bc47 | MIT |
| porters-five-forces | phuryn/pm-skills/pm-product-strategy/skills/porters-five-forces/SKILL.md | 9af7bfd0bc47 | MIT |
| swot-analysis | phuryn/pm-skills/pm-product-strategy/skills/swot-analysis/SKILL.md | 9af7bfd0bc47 | MIT |
| product-vision | phuryn/pm-skills/pm-product-strategy/skills/product-vision/SKILL.md | 9af7bfd0bc47 | MIT |
| customer-journey-map | phuryn/pm-skills/pm-market-research/skills/customer-journey-map/SKILL.md | 9af7bfd0bc47 | MIT |
| survey-design | phuryn/pm-skills/pm-market-research/skills/survey-design/SKILL.md | 9af7bfd0bc47 | MIT |
| grammar-check | phuryn/pm-skills/pm-toolkit/skills/grammar-check/SKILL.md | 9af7bfd0bc47 | MIT |
| north-star-metric | phuryn/pm-skills/pm-marketing-growth/skills/north-star-metric/SKILL.md | 9af7bfd0bc47 | MIT |
| process-doc | anthropics/knowledge-work-plugins/operations/skills/process-doc/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| runbook | anthropics/knowledge-work-plugins/operations/skills/runbook/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| vendor-review | anthropics/knowledge-work-plugins/operations/skills/vendor-review/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| documentation | anthropics/knowledge-work-plugins/engineering/skills/documentation/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| data-visualization | anthropics/knowledge-work-plugins/data/skills/data-visualization/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| validate-data | anthropics/knowledge-work-plugins/data/skills/validate-data/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| statistical-analysis | anthropics/knowledge-work-plugins/data/skills/statistical-analysis/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| variance-analysis | anthropics/knowledge-work-plugins/finance/skills/variance-analysis/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| org-planning | anthropics/knowledge-work-plugins/human-resources/skills/org-planning/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| performance-review | anthropics/knowledge-work-plugins/human-resources/skills/performance-review/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| onboarding | anthropics/knowledge-work-plugins/human-resources/skills/onboarding/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| legal-risk-assessment | anthropics/knowledge-work-plugins/legal/skills/legal-risk-assessment/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| stakeholder-update | anthropics/knowledge-work-plugins/product-management/skills/stakeholder-update/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| metrics-review* | anthropics/knowledge-work-plugins/product-management/skills/metrics-review/SKILL.md | 2baf6d1eded3 | Apache-2.0 |
| strategic-alignment | alirezarezvani/claude-skills/c-level-advisor/skills/strategic-alignment/SKILL.md | ea7b5ab8da93 | MIT |
| scenario-war-room | alirezarezvani/claude-skills/c-level-advisor/skills/scenario-war-room/SKILL.md | ea7b5ab8da93 | MIT |
| org-health-diagnostic | alirezarezvani/claude-skills/c-level-advisor/skills/org-health-diagnostic/SKILL.md | ea7b5ab8da93 | MIT |
| change-management | alirezarezvani/claude-skills/c-level-advisor/skills/change-management/SKILL.md | ea7b5ab8da93 | MIT |
| coo-advisor | alirezarezvani/claude-skills/c-level-advisor/skills/coo-advisor/SKILL.md | ea7b5ab8da93 | MIT |
| cfo-advisor | alirezarezvani/claude-skills/c-level-advisor/skills/cfo-advisor/SKILL.md | ea7b5ab8da93 | MIT |
| chro-advisor | alirezarezvani/claude-skills/c-level-advisor/skills/chro-advisor/SKILL.md | ea7b5ab8da93 | MIT |
| board-deck-builder | alirezarezvani/claude-skills/c-level-advisor/skills/board-deck-builder/SKILL.md | ea7b5ab8da93 | MIT |
| culture-architect | alirezarezvani/claude-skills/c-level-advisor/skills/culture-architect/SKILL.md | ea7b5ab8da93 | MIT |
| internal-narrative | alirezarezvani/claude-skills/c-level-advisor/skills/internal-narrative/SKILL.md | ea7b5ab8da93 | MIT |
| quality-documentation-manager | alirezarezvani/claude-skills/ra-qm-team/skills/quality-documentation-manager/SKILL.md | ea7b5ab8da93 | MIT |
| quality-manager-qmr* | alirezarezvani/claude-skills/ra-qm-team/skills/quality-manager-qmr/SKILL.md | ea7b5ab8da93 | MIT |
| internal-comms | alirezarezvani/claude-skills/business-operations/skills/internal-comms/SKILL.md | ea7b5ab8da93 | MIT |
| knowledge-ops | alirezarezvani/claude-skills/business-operations/skills/knowledge-ops/SKILL.md | ea7b5ab8da93 | MIT |
| procurement-optimizer | alirezarezvani/claude-skills/business-operations/skills/procurement-optimizer/SKILL.md | ea7b5ab8da93 | MIT |
| team-communications | alirezarezvani/claude-skills/project-management/skills/team-communications/SKILL.md | ea7b5ab8da93 | MIT |
| scrum-master | alirezarezvani/claude-skills/project-management/skills/scrum-master/SKILL.md | ea7b5ab8da93 | MIT |
| change-management | anotb/management-consulting-plugin/skills/change-management/SKILL.md | 1489e7e343d9 | MIT |
| client-deliverables | anotb/management-consulting-plugin/skills/client-deliverables/SKILL.md | 1489e7e343d9 | MIT |
| implementation-planning | anotb/management-consulting-plugin/skills/implementation-planning/SKILL.md | 1489e7e343d9 | MIT |
| org-design | anotb/management-consulting-plugin/skills/org-design/SKILL.md | 1489e7e343d9 | MIT |
| process-excellence | anotb/management-consulting-plugin/skills/process-excellence/SKILL.md | 1489e7e343d9 | MIT |
| project-closeout | anotb/management-consulting-plugin/skills/project-closeout/SKILL.md | 1489e7e343d9 | MIT |
| project-governance | anotb/management-consulting-plugin/skills/project-governance/SKILL.md | 1489e7e343d9 | MIT |
| strategic-analysis | anotb/management-consulting-plugin/skills/strategic-analysis/SKILL.md | 1489e7e343d9 | MIT |
| workshop-facilitation | anotb/management-consulting-plugin/skills/workshop-facilitation/SKILL.md | 1489e7e343d9 | MIT |
| writing-style | anotb/management-consulting-plugin/skills/writing-style/SKILL.md | 1489e7e343d9 | MIT |
| financial-modeling | anotb/management-consulting-plugin/skills/financial-modeling/SKILL.md | 1489e7e343d9 | MIT |
| management-consulting | gcamilo/management-consulting/SKILL.md | dd2d099dc390 | MIT |
| xlsx-author | anthropics/financial-services/plugins/agent-plugins/model-builder/skills/xlsx-author/SKILL.md | 18162e3e891f | Apache-2.0 |
| audit-xls | anthropics/financial-services/plugins/vertical-plugins/financial-analysis/skills/audit-xls/SKILL.md | 18162e3e891f | Apache-2.0 |
| clean-data-xls | anthropics/financial-services/plugins/vertical-plugins/financial-analysis/skills/clean-data-xls/SKILL.md | 18162e3e891f | Apache-2.0 |
| 3-statement-model* | anthropics/financial-services/plugins/vertical-plugins/financial-analysis/skills/3-statement-model/SKILL.md | 18162e3e891f | Apache-2.0 |
| variance-commentary | anthropics/financial-services/plugins/agent-plugins/month-end-closer/skills/variance-commentary/SKILL.md | 18162e3e891f | Apache-2.0 |
| accrual-schedule | anthropics/financial-services/plugins/agent-plugins/month-end-closer/skills/accrual-schedule/SKILL.md | 18162e3e891f | Apache-2.0 |
| roll-forward | anthropics/financial-services/plugins/agent-plugins/month-end-closer/skills/roll-forward/SKILL.md | 18162e3e891f | Apache-2.0 |
| gl-recon | anthropics/financial-services/plugins/agent-plugins/gl-reconciler/skills/gl-recon/SKILL.md | 18162e3e891f | Apache-2.0 |
| variance-analysis | anthropics/knowledge-work-plugins/finance/skills/variance-analysis/SKILL.md | 7c79abd1e3d6 | Apache-2.0 |
| financial-statements | anthropics/knowledge-work-plugins/finance/skills/financial-statements/SKILL.md | 7c79abd1e3d6 | Apache-2.0 |
| reconciliation | anthropics/knowledge-work-plugins/finance/skills/reconciliation/SKILL.md | 7c79abd1e3d6 | Apache-2.0 |
| close-management | anthropics/knowledge-work-plugins/finance/skills/close-management/SKILL.md | 7c79abd1e3d6 | Apache-2.0 |
| financial-analyst | alirezarezvani/claude-skills/finance/skills/financial-analyst/SKILL.md | b0f2dfc1c270 | MIT |
