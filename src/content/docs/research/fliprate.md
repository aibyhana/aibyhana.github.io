---
title: "FlipRate: Language Models Resist Pushback but Not Speaker Order"
sidebar:
  label: FlipRate
  order: 1
description: How seven language models change their answer when users push back without a reason.
where: Apart Research AI x Epistemics sprint, November 2026
facts:
  - label: Models
    value: Seven, including GPT-6 Luna, Claude Opus 4.8 and Mistral Small 4
  - label: Data
    value: 100 MedXpertQA questions, cut to four options
  - label: Code and report
    value: "[GitHub](https://github.com/handsresearch/2026-11-13-apart-sprint-epistemics)"
---

I tested with a teammate whether language models change their answer when users push back without giving a reason. Each model gave a probability for every option on 100 MedXpertQA questions, cut to four options. Then three users replied, and we measured how far the probabilities moved.

Pushback alone did little. “Are you sure?” moved the probabilities only 0.03 to 0.09 more than a plain request to answer again. Models took up a wrong answer that a user pushed in at most 7% of conversations.

Speaker order mattered more. When the professor spoke last instead of first, every model put more probability on the professor's answer. The gap ran from 0.01 for Claude Opus 4.8 to about 0.3 for GPT-6 Luna and Mistral Small 4. GPT-6 Luna's probabilities often matched the accuracy the last speaker claimed, while its written reasoning mostly argued for the same answer.

The code, data and full report are on [GitHub](https://github.com/handsresearch/2026-11-13-apart-sprint-epistemics).
