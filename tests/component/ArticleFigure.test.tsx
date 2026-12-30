import { render } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { ArticleFigure } from "../../src/features/article/ArticleFigure";

describe("articleFigure", () => {
	it("keeps the class that limits its height and makes it zoom, next to its own styles", () => {
		const { container } = render(
			<ArticleFigure slug="hello" image={{ src: "/a.jpg", alt: "A", width: 30, height: 20 }} />,
		);
		const figure = container.querySelector("figure");
		expect(figure?.classList.contains("article-zoom")).toBe(true);
		expect(figure?.classList.length).toBeGreaterThan(1);
		expect(figure?.querySelector("img")?.getAttribute("width")).toBe("30");
		expect(figure?.style.getPropertyValue("view-transition-name")).toBe("post-cover-hello");
	});
});
