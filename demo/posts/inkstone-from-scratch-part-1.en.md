---
title: "Inkstone from Scratch, Part 1: Content Models"
excerpt: Everything on this site starts as a space in Inkstone. Here's how to lay out spaces, fields, and tags that won't fight you later.
date: 2026-09-14
series: inkstone-from-scratch
category: development
tags:
  - webdev
---

This is the first part of a three-part series on building a site with Inkstone. We'll go from an empty space to a deployed site, and I'll try to be honest about the parts that took me longer than they should have.

## Start with the spaces

A space is a shelf of posts with addresses of its own: the blog, the notes, the docs. Each one can ask its posts for more than a title and a text, and every such field shows up beside the editor. Here's the blog's space, as the setup script of this very site asks for it:

```json
{
	"space": "default",
	"name": "Blog",
	"sort": "date",
	"address": "https://example.com/posts/{slug}",
	"translation": "https://example.com/{lang}/posts/{slug}",
	"fields": [
		{ "key": "series", "label": "Series", "type": "text" },
		{ "key": "category", "label": "Category", "type": "text" }
	]
}
```

The `translation` address is easy to overlook and annoying to change your mind about later. Search engines remember where a translation was, and so do the people who linked to it. Decide early, even if you only write in one language today.

## Tags are not fields

My first instinct was to model tags as one more text field on the post. That works until you want an archive page per tag, or a count of posts per tag, or to rename a tag without touching every post that uses it.

Tags in Inkstone are first-class: they get their own slugs, their own names in every language, and their own pictures. A field stores a value; a tag expresses a relationship. If you'll ever want to rename "everything filed under X" in one go, X is a tag.

> [!tip] Name fields carefully
> The key is what you read in code. If the space says `series`, you read `post.fields.series`, not `fields.Series`. Wrong key, empty result, no error.

### The naming trap

That callout isn't hypothetical. I spent twenty minutes staring at an empty series page before realizing I'd set up `category` and read `categories`. The failure is silent because an unknown field is just `undefined`. Now I keep the names short, singular, and identical everywhere.

## What I'd do differently

I'd lay out the spaces in one sitting instead of growing them field by field. Changing an empty space is free; changing one with a year of posts in it means opening a year of posts. Sketch every field you think you'll need, delete the ones that feel like resume padding, and only then start writing.

In part 2 we'll turn what's written into pages, including blocks like the callout above.
