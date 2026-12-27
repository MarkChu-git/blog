---
title: 配置
excerpt: 决定一切的三个文件：astro.config.ts、site.config.ts 和 cat.ts。
---

大部分定制只涉及三个文件之一。Astro 配置管适配器、字体和缓存；站点配置里有标题、菜单和你的 Inkstone 的地址；主题文件里是设计变量。

```ts title="src/site.config.ts"
export const siteConfig = {
	title: "My Site",
	menu: ["/posts", "/notes", "/pages/about"],
	inkstone: "https://write.example.com",
};
```

> [!warning] 不要直接改 cat.css
> 主题的样式表是生成出来的。请改 `cat.ts`，然后运行 `bun run theme:build`：写在生成文件里的东西，下次有人运行时就没了。
