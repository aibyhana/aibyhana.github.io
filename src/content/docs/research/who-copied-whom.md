---
title: Who Copied Whom? Tracing Shared Work Between LLM Agents in Evaluations
sidebar:
  label: Who Copied Whom?
  order: 2
description: Finding text that one agent wrote inside another agent's inputs, from the transcripts alone.
where: Apart Research and CeSIA AI Incident Response sprint, September 2026
facts:
  - label: Team
    value: Two people. I ran the experiments.
  - label: Status
    value: Paper in progress
  - label: Sprint code
    value: "[GitHub](https://github.com/autumnigloo/2026-09-11-apart-sprint-incident-response)"
---

AI evaluations often run many agents side by side. Text that one agent wrote can end up in another agent's inputs, for example through a shared cache or a public wiki. Then the scores no longer measure each agent on its own.

At the sprint, a teammate and I built a detector that works from the transcripts alone. It hashes content across runs, credits each piece of text to whoever wrote it first, and ignores text that clean runs write independently. I ran the experiments. We tested it on planted leaks and on live agent swarms, and compared it with per-run keyed watermarking.

I am now turning this into a paper. It finds two limits. The set of clean runs used as a reference decides who gets wrongly accused. And the text can show where a leak came from, but not which agent passed it on.

The sprint code and results are on [GitHub](https://github.com/autumnigloo/2026-09-11-apart-sprint-incident-response).
