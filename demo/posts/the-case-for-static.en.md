---
title: The Case for Static
excerpt: Static sites aren't a step backwards. They're what you get when you take performance and simplicity seriously.
series: just-enough
category: development
tags:
  - webdev
  - opinion
cover: case-for-static.webp
cover_alt: Laptop and coffee on a wooden table
date: 2026-03-02
---

There's a certain irony in the fact that the web started static, went dynamic, and is now swinging back toward static again. But the static sites of today aren't the hand-coded HTML pages of 1998. They're generated, optimized, and deployed to edge networks that serve them in milliseconds.

The pitch for server-rendered everything was compelling: dynamic content, personalization, real-time data. But most sites don't need most of that most of the time. A blog post doesn't need to be rendered on every request. A product page doesn't change every second.

## What static actually buys you

The obvious win is speed, but the quieter wins compound. A static site has no database to breach, no server process to patch at 2am, no runtime to deprecate out from under you. The attack surface is a directory of files. The hosting bill rounds to zero. The backup strategy is `git clone`.

There's also a durability argument. A static site from 2015 still works. A server-rendered app from 2015 needs its framework, its runtime version, its database, and the patience to resurrect all three. HTML files just sit there, being correct.

## The performance argument

A static file served from a CDN is as fast as the web gets. No cold starts, no database queries, no server-side rendering overhead. The Time to First Byte is essentially the network latency to your nearest edge node. You can't beat physics.

And when you do need dynamic behavior, you can add it surgically. An island of interactivity in a sea of static HTML. The best of both worlds, without paying the cost of either at all times.

### Dynamic where it counts

The honest version of this argument admits the exceptions. Search, comments, personalization, auth — these want a server. The modern answer isn't to abandon static, it's to draw the boundary carefully: static by default, dynamic at the edges, and no apology for the mix. This site does exactly that; the pages are served fast, and the Inkstone behind them only wakes up when an editor does.

## The real reason

Strip away the benchmarks and the case for static is mostly about ownership. Files you can see, in a format that will outlive every framework, deployable anywhere that serves bytes. The web's oldest architecture turns out to be its most durable one.
