---
title: 部署到 Cloudflare
excerpt: 网站一个 Worker，Inkstone 一个 Worker，一条命令完成部署。
---

先登录 Cloudflare，再部署。网站需要一个已经在运行的 Inkstone，地址写在 site.config.ts 里：

```bash
bunx cf auth login
bun run deploy
```

然后运行一次 scripts/setup-inkstone.ts。它会建好网站要读的空间，告诉 Inkstone 每篇文章将来在哪里，并打印出要设为 Worker 密钥的几个 key。之后的一切都在 Inkstone 里进行。
