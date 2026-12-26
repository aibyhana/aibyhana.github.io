---
title: So I’ve applied to your AI safety fellowship
letter: true
photo: /images/hana.jpg
stamp: AI Safety 2027
---

Hi, I’m Hana. I’m an AI engineer based in Germany with an M.Sc. in Data Science and a research interest in AI evaluations and model behavior.

I’m particularly interested in what we can infer about an AI system from its observable behavior, where those inferences break down, and how we can design better evaluations.

Previously, I worked on interpretability at Safe AI Germany and reviewed research for NeurIPS Ethics (2024–2026).

[CV](https://drive.google.com/file/d/1QiVrqhnAQd8YE_C5gb5k3Yjr0g9kY2_G/view?usp=sharing) · [GitHub](https://github.com/aibyhana) · [LinkedIn](https://www.linkedin.com/in/hana-h-ibrahim/) · [Research](/research/)

## Selected research

### Who Copied Whom?

*Tracing shared work between LLM agents in evaluations*

If two AI agents produce identical solutions, how can we tell whether one copied the other or whether they independently arrived at the same answer?

During an Apart Research sprint, Swante Scholz and I developed a transcript-based detector using techniques from plagiarism detection.

After the sprint, I identified methodological weaknesses in our original evaluation and independently ran 140 controlled experiments with fixed detection rules and trusted ground-truth logs.

**What I found**

- The detector identified the correct source in all 78 successful record transfers, although it also implicated additional agents in 20 cases.
- Post-hoc decoding improved unique source attribution from 74.4% to 98.7%.
- In 6 of 20 SQL tasks, agents independently produced byte-identical solutions.

The last finding particularly interests me. It illustrates a fundamental ambiguity in behavioral monitoring. Even a perfect textual match can be insufficient evidence of copying.

[Research write-up](/research/who-copied-whom/) · [Sprint code](https://github.com/autumnsmith758/2026-09-11-apart-sprint-incident-response)

## Ongoing work

I’m currently working on a paper exploring the reliability of AI agents that interact with tools. What do existing evaluations actually tell us about an agent’s ability to make informed decisions and handle real world tasks responsibly when using tools? 

## Questions I’m currently thinking about

- When are agent transcripts sufficient to establish how an agent obtained information?
- Can an agent achieve high benchmark performance while consistently making poorly informed decisions?
- How can we distinguish genuine robustness from adaptation to an evaluation environment?
- What kinds of agent failures remain invisible to outcome-based evaluations?

## Relevant experience

- 2026: Safe AI Germany (SAIGE) research incubator. Built a live interpretability workbench involving hidden objectives, linear probes and model steering.
- 2026: Technical AI Safety by BlueDot Impact (live cohort)
- 2024–2026: NeurIPS Ethics Reviewer
- 2025: Ethics, Technology and Public Policy for Practitioners by Stanford (live cohort)
- The Future of AI by BlueDot Impact

## Selected technical work

Everything below was made without AI unless marked.

[Finding minima algorithms, detailed handout (June 2024)](/files/finding-minima-algorithms-detailed-handout.pdf) (AI for paraphrasing only)

[Finding minima algorithms, short handout (June 2024)](/files/finding-minima-algorithms-handout.pdf)

[Humanized AI presentation](https://www.canva.com/design/DAFlKCRuEWI/xgBzp52Sj7ro4dpyQRfFUg/watch)

## A little more about me

[AI life dashboard (It saves me time on everyday decisions, so I have more time for research.)](/life-dashboard/) (AI used)

[Chocolate and Flowers (An original leetcode style problem I created.)](/notes/chocolate-and-flowers/)

I also keep a list of [what I’ve been reading](/reading/).
