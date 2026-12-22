import type { Locale } from "./locale";

/** Words of the pages. Rendered on the server only, so they never reach the browser as code. */
const en = {
	untitled: "Untitled",
	minRead: (minutes: number) => `${minutes} min read`,
	/** Labels of the menu, for a language that has no menu of its own yet, by address. */
	menu: {
		"/posts": "Writing",
		"/notes": "Notes",
		"/series": "Series",
		"/projects": "Projects",
		"/pages/about": "About",
		"/docs": "Docs",
		"/archive": "Archive",
	} as Record<string, string | undefined>,
	home: {
		read: "Read my writing",
		about: "About me",
		series: "Series",
		allSeries: "All series",
		writing: "Writing",
		allWriting: "All writing",
		notes: "Notes",
		allNotes: "All notes",
		empty: "Nothing published yet.",
		emptyLink: "Write something.",
	},
	posts: {
		title: "Writing",
		description: "Everything I've written, newest first",
		empty: "Nothing here yet.",
	},
	article: {
		details: "Post details",
		part: (part: number, total: number) => `Part ${part} of ${total}`,
		partOf: (part: number, total: number, series: string) => `Part ${part} of ${total}: ${series}`,
		partIn: (part: number, total: number, series: string) =>
			`Part ${part} of ${total} in ${series}`,
		seriesNav: "Series navigation",
		seeSeries: "See the series",
		morePosts: "More posts",
		next: "Next",
		previous: "Previous",
		comment: "Leave a comment",
	},
	/** The words of EmDash's comments; `undefined` leaves its own, which are English. */
	comments: undefined as
		| {
				list: { heading: (count: number) => string; member: string; like: string };
				form: Record<
					| "name"
					| "email"
					| "comment"
					| "submit"
					| "submitting"
					| "published"
					| "pending"
					| "error"
					| "networkError",
					string
				>;
		  }
		| undefined,
	series: {
		kicker: "Series",
		title: (series: string) => `${series} — Series`,
		description: (series: string, parts: number) => `All ${parts} parts of the ${series} series`,
		more: (n: number) => `${n} more`,
		mark: (part: number) => `Part ${part}`,
		empty: "No posts in this series yet.",
		/** The page that lists them all. */
		list: {
			title: "Series",
			meta: "Posts that belong together, collected by subject",
			description:
				"Some subjects need more than one post. These belong together, and each set has its own page.",
			empty: "No series yet.",
		},
	},
	category: {
		kicker: "Category",
		title: (term: string) => `${term} posts`,
		description: (term: string) => `All posts in ${term}`,
		empty: "No posts in this category yet.",
	},
	tag: {
		kicker: "Tag",
		title: (term: string) => `Posts tagged "${term}"`,
		description: (term: string) => `All posts tagged with ${term}`,
		empty: "No posts with this tag yet.",
	},
	postCount: (n: number) => `${n} ${n === 1 ? "post" : "posts"}`,
	archive: {
		title: "Archive",
		description: "Every post, by year and month",
		total: (n: number) => `${n} ${n === 1 ? "post" : "posts"} total.`,
		empty: "No posts yet.",
	},
	notes: {
		title: "Notes",
		meta: "Short notes, half-formed thoughts, and things worth writing down",
		description:
			"Shorter than posts, rougher too. Thoughts that haven't earned a full article yet — some of them never will, and that's fine.",
		empty: "No notes yet.",
		growth: { seedling: "Seedling", budding: "Budding", evergreen: "Evergreen" } as Record<
			string,
			string | undefined
		>,
	},
	projects: {
		title: "Projects",
		meta: "Things I've built or am building",
		description: "Things I've built or am building. Some are useful, all taught me something.",
		empty: "No projects yet.",
		visit: "Visit site",
		source: "Source code",
		stage: {
			active: "Active",
			maintained: "Maintained",
			archived: "Archived",
			idea: "Idea",
		} as Record<string, string | undefined>,
	},
	docs: {
		title: "Docs",
		meta: "Guides and reference documentation",
		description:
			"Guides and reference material. Longer-lived than posts, kept up to date as things change.",
		empty: "No docs yet.",
		other: "Other",
		more: "More docs",
		next: "Next",
		previous: "Previous",
		updated: (date: string) => `Last updated ${date}`,
	},
	search: {
		title: "Search",
		titleFor: (query: string) => `Search: ${query}`,
		meta: "Search blog posts",
		label: "Search posts",
		placeholder: "Search posts...",
		button: "Search",
		start: "Enter a search term to find posts.",
		none: (query: string) => `No results for "${query}"`,
		found: (n: number, query: string) => `${n} result${n === 1 ? "" : "s"} for "${query}"`,
	},
	notFound: {
		title: "Page not found",
		text: "The page you're looking for doesn't exist.",
		home: "Go back home",
	},
	feed: (site: string) => `${site} feed`,
	breadcrumbs: "Breadcrumb",
};

export type PageStrings = typeof en;

const zh: PageStrings = {
	untitled: "未命名",
	minRead: (minutes) => `${minutes} 分钟读完`,
	menu: {
		"/posts": "文章",
		"/notes": "笔记",
		"/series": "专题",
		"/projects": "项目",
		"/pages/about": "关于",
		"/docs": "文档",
		"/archive": "归档",
	},
	home: {
		read: "读我写的文章",
		about: "关于我",
		series: "专题",
		allSeries: "全部专题",
		writing: "文章",
		allWriting: "全部文章",
		notes: "笔记",
		allNotes: "全部笔记",
		empty: "还没有发布内容。",
		emptyLink: "写点什么。",
	},
	posts: {
		title: "文章",
		description: "我写过的所有文章，最新的在前",
		empty: "这里还没有文章。",
	},
	article: {
		details: "文章信息",
		part: (part, total) => `第 ${part} 篇，共 ${total} 篇`,
		partOf: (part, total, series) => `第 ${part} 篇，共 ${total} 篇：${series}`,
		partIn: (part, total, series) => `${series}，第 ${part} 篇，共 ${total} 篇`,
		seriesNav: "专题导航",
		seeSeries: "查看整个专题",
		morePosts: "更多文章",
		next: "下一篇",
		previous: "上一篇",
		comment: "写评论",
	},
	comments: {
		list: { heading: (count) => `${count} 条评论`, member: "作者", like: "赞" },
		form: {
			name: "名字",
			email: "邮箱",
			comment: "评论",
			submit: "发表评论",
			submitting: "正在提交…",
			published: "评论已发布。",
			pending: "评论已提交，审核后显示。",
			error: "评论没有提交成功，请再试一次。",
			networkError: "网络出错了，请再试一次。",
		},
	},
	series: {
		kicker: "专题",
		title: (series) => `${series} — 专题`,
		description: (series, parts) => `“${series}”专题，共 ${parts} 篇`,
		more: (n) => `还有 ${n} 篇`,
		mark: (part) => `第 ${part} 篇`,
		empty: "这个专题还没有文章。",
		list: {
			title: "专题",
			meta: "按主题收在一起的文章",
			description: "有些话题一篇写不完。同一个主题的文章收在一起，每个专题自成一页。",
			empty: "还没有专题。",
		},
	},
	category: {
		kicker: "分类",
		title: (term) => `分类：${term}`,
		description: (term) => `“${term}”分类下的所有文章`,
		empty: "这个分类还没有文章。",
	},
	tag: {
		kicker: "标签",
		title: (term) => `标签：${term}`,
		description: (term) => `带有“${term}”标签的所有文章`,
		empty: "这个标签还没有文章。",
	},
	postCount: (n) => `${n} 篇文章`,
	archive: {
		title: "归档",
		description: "按年月排列的所有文章",
		total: (n) => `共 ${n} 篇文章。`,
		empty: "还没有文章。",
	},
	notes: {
		title: "笔记",
		meta: "短笔记、没想完的念头，以及值得记下来的东西",
		description:
			"比文章短，也更粗糙。都是还不够写成一篇文章的想法，有些永远也不会写成，那也没关系。",
		empty: "还没有笔记。",
		growth: { seedling: "刚发芽", budding: "生长中", evergreen: "常青" },
	},
	projects: {
		title: "项目",
		meta: "我做过和正在做的东西",
		description: "我做过和正在做的东西。有些有用，每一个都教会了我一点什么。",
		empty: "还没有项目。",
		visit: "访问网站",
		source: "源代码",
		stage: { active: "进行中", maintained: "维护中", archived: "已归档", idea: "构想" },
	},
	docs: {
		title: "文档",
		meta: "指南和参考文档，情况有变就会更新",
		description: "指南和参考资料。比文章更长久，情况有变就会更新。",
		empty: "还没有文档。",
		other: "其他",
		more: "更多文档",
		next: "下一篇",
		previous: "上一篇",
		updated: (date) => `最后更新于 ${date}`,
	},
	search: {
		title: "搜索",
		titleFor: (query) => `搜索：${query}`,
		meta: "按关键词搜索这个博客里的文章",
		label: "搜索文章",
		placeholder: "搜索文章…",
		button: "搜索",
		start: "输入关键词查找文章。",
		none: (query) => `没有找到与“${query}”相关的文章`,
		found: (n, query) => `找到 ${n} 篇与“${query}”相关的文章`,
	},
	notFound: {
		title: "页面不存在",
		text: "你要找的页面不存在。",
		home: "回到首页",
	},
	feed: (site) => `${site} 订阅`,
	breadcrumbs: "面包屑导航",
};

export const pageStrings: Record<Locale, PageStrings> = { en, zh };
