import { render } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { ArticleFigure } from "../../src/features/article/ArticleFigure";

describe("articleFigure", () => {
	it("keeps the class that limits its height and makes it zoom, next to its own styles", () => {
		const { container } = render(
			<ArticleFigure slug="hello" image={{ src: "/a.jpg", alt: "A", width: 30, height: 20 }} />,
		);
		const figure = container.querySelector<HTMLElement>("figure > div");
		expect(figure?.classList.contains("article-zoom")).toBe(true);
		expect(figure?.classList.length).toBeGreaterThan(1);
		expect(figure?.querySelector("img")?.getAttribute("width")).toBe("30");
		expect(figure?.style.getPropertyValue("view-transition-name")).toBe("post-cover-hello");
		expect(container.querySelector("figcaption")).toBeNull();
	});

	it("says what is written under it outside of what is cut and moves", () => {
		const { container } = render(
			<ArticleFigure slug="hello" image={{ src: "/a.jpg", alt: "A", width: 30, height: 20 }}>
				Photo by Ada
			</ArticleFigure>,
		);
		expect(container.querySelector("figure > figcaption")?.textContent).toBe("Photo by Ada");
	});
});
