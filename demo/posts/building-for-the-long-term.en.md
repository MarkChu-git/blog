---
title: Building for the Long Term
excerpt: The frameworks will change. The databases will change. What survives is the clarity of your thinking.
category: development
tags:
  - opinion
cover: building-long-term.webp
cover_alt: Code on a monitor in a dark room
date: 2026-02-09
---

Every few years the industry collectively decides that everything we've been doing is wrong and there's a better way. New frameworks, new paradigms, new build tools. The churn is relentless, and if you're not careful, you spend more time migrating than building.

I've been writing software long enough to have seen several of these cycles. jQuery to Backbone to Angular to React to whatever comes next. Each transition felt urgent at the time. Looking back, the things that actually mattered were rarely about the framework.

## What survives

Clean data models survive. Clear boundaries between systems survive. Good naming survives. The decision to keep things simple when you could have made them clever - that definitely survives.

What doesn't survive is code that was written to impress, abstractions built for problems that never materialized, and architectures designed around a framework's opinions rather than the domain's reality.

Notice the pattern: the durable things are all about the problem, and the disposable things are all about the tools. The tools change on a schedule. The problem sits there, patient, waiting to be understood properly.

## The migration treadmill

The tell that you're on the treadmill: your roadmap has more "upgrade X to Y" items than features. Some upgrades are hygiene and worth doing. But a migration undertaken because the old thing fell out of fashion, rather than because it stopped working, is time traded for novelty. The bill comes due in bugs reintroduced, edge cases rediscovered, and documentation that no longer matches anything.

A useful question before any migration: what will this let us do that we can't do now? If the answer is a feeling rather than a capability, wait a year. The new thing will still be there, and by then someone else will have found the sharp edges.

### Boring on purpose

The best code I've written is boring. It reads like prose, does one thing well, and doesn't require a PhD in category theory to understand. The worst code I've written was technically impressive at the time.

Boring is a strategy, not a failure of imagination. Boring technology has known failure modes, findable answers, and a hiring pool. Save your innovation tokens for the parts of the system that are actually your product.

## The long view

Building for the long term isn't about predicting the future. It's about not needing to. Keep the data clean, the boundaries honest, and the cleverness on a short leash, and whatever comes next is just a new way to render what you already have.
