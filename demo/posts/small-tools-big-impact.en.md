---
title: Small Tools, Big Impact
excerpt: The best developer tools do one thing well and get out of your way. A love letter to focused software.
series: just-enough
category: development
tags:
  - tools
cover: small-tools.webp
cover_alt: Wrenches and hand tools hanging on a workshop wall
date: 2026-04-13
---

There's a class of software that doesn't get enough appreciation. Not the frameworks or the platforms or the IDEs, but the small, sharp tools that solve one problem so well you stop thinking about them. They become invisible, which is the highest compliment you can pay a tool.

I'm talking about things like ripgrep, which searches code so fast it changed how I think about searching. Or jq, which makes JSON feel like a first-class data format in the terminal. Or curl, which has been quietly powering the internet's plumbing for decades.

## Speed changes behavior

The interesting thing about ripgrep isn't that it's fast. It's that fast enough becomes a different feature. When a search takes ten seconds, you think before you search. When it takes a hundred milliseconds, you search before you think — and the second workflow finds things the first one never would.

This pattern repeats everywhere. Format-on-save doesn't just format; it ends arguments about formatting. A test suite that runs in two seconds gets run; one that takes ten minutes gets skipped. The tool's speed isn't a luxury spec. It's the difference between a habit and a chore.

## The Unix philosophy, revisited

Do one thing well. The advice is old enough to be a cliche, but the best modern tools still follow it. They don't try to be platforms. They don't have plugin ecosystems or configuration languages or startup wizards. They do their job and they compose with other tools that do theirs.

The temptation is always to add more. One more feature, one more option, one more integration. But every addition is a decision someone has to make, a path through the code that has to be maintained, a thing that can break. The best tools resist this. They stay small, and in staying small, they stay reliable.

### Compose, don't integrate

A tool that reads stdin and writes stdout can be combined with anything, including tools that didn't exist when it was written. A tool with an integration marketplace can be combined with whatever the marketplace allows. One of these ages better than the other, and it's not the one with the marketplace.

## The quiet payoff

Nobody demos their dotfiles. There's no conference talk about a well-behaved CLI. But add up the seconds saved, the friction removed, the problems that never happen because the sharp tool was within reach — that's a meaningful fraction of a career. The big tools get the credit. The small ones do the work.
