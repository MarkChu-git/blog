---
date: 2026-09-09
---

One line of light-dark() replaced half of my dark-mode CSS. The best refactors feel like finding out the work was never needed.

```css
:root {
	--color-brand: light-dark(#0066cc, #4d9fff);
}
```
