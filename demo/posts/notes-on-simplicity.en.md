---
title: Notes on Simplicity
excerpt: Simplicity isn't the absence of complexity. It's the result of understanding a problem well enough to solve it cleanly.
series: just-enough
category: musings
tags:
  - opinion
cover: notes-on-simplicity.webp
cover_alt: Geometric pattern carved into white paper
date: 2026-07-20
---

Every piece of software starts simple. A few files, a clear purpose, a small surface area. Then features get added, edge cases get handled, and before long you're looking at something that requires a diagram to understand. This isn't inevitable, but it takes discipline to prevent.

The hard part of simplicity isn't the initial design. It's the ongoing resistance to complication. Every feature request, every bug fix, every refactor is an opportunity to add complexity. Saying no is the most important design skill, and the least celebrated.

## The complexity budget

I find it useful to think of complexity as a budget rather than a sin. Every project gets one, and you spend it whether you track it or not. A clever abstraction here, a configuration option there, a special case for that one important user. None of these are wrong individually. The failure mode is never a single bad decision; it's a thousand reasonable ones.

The question that keeps me honest: does this addition pay rent? Not "is it useful" — almost everything is useful to someone — but does it carry enough weight to justify the permanent cost of existing.

## Removing as a feature

The best version of a product often has fewer features than the previous one. Not because features were missing, but because someone had the courage to remove things that weren't earning their keep. Every feature has a cost - in maintenance, in cognitive load, in the weight of the interface.

Removal is unglamorous and nobody writes release notes about it, but users feel it. The settings screen gets shorter. The docs get clearer. The thing you actually came to do is easier to find.

### The graveyard test

When I'm unsure whether something should be removed, I ask what would happen if it disappeared tomorrow. If the honest answer is "most users wouldn't notice for a month", it was never pulling its weight. The features that survive this test are the product. Everything else is inventory.

## A practice, not a destination

Simplicity is a practice, not a destination. You never arrive at simple. You just keep asking: is this necessary? Could this be clearer? Is there a way to solve this problem by removing something instead of adding something? The answer is yes more often than you'd expect.
