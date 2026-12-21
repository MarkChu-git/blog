import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { ProjectCard } from "../../src/ui/showcase/ProjectCard";
import { ProjectGrid } from "../../src/ui/showcase/ProjectGrid";
import { StageBadge } from "../../src/ui/showcase/StageBadge";
import { stubMatchMedia } from "./helpers";

beforeEach(() => {
	stubMatchMedia();
	vi.unstubAllGlobals();
	stubMatchMedia();
});

describe("projectCard", () => {
	it("links the title to the project page", () => {
		render(<ProjectCard title="Dotfiles" href="/projects/dotfiles" />);
		const link = screen.getByRole("link", { name: "Dotfiles" });
		expect(link.getAttribute("href")).toBe("/projects/dotfiles");
		expect(link.closest("h2")).not.toBeNull();
	});

	it("draws a cover from the slug without an image", () => {
		const { container } = render(<ProjectCard title="emdash" href="/projects/emdash" />);
		expect(container.querySelector("img")).toBeNull();
		const cover = container.querySelector(".cover");
		expect(cover?.getAttribute("aria-hidden")).toBe("true");
		expect(cover?.querySelectorAll(".key--nose")).toHaveLength(1);
	});

	it("renders a decorative lazy image when one is provided", () => {
		const { container } = render(
			<ProjectCard
				title="Shot"
				href="/projects/shot"
				image={{ src: "/a.png", alt: "ignored", width: 640, height: 360 }}
			/>,
		);
		const img = container.querySelector("img");
		expect(img?.getAttribute("src")).toBe("/a.png");
		expect(img?.getAttribute("alt")).toBe("");
		expect(img?.getAttribute("loading")).toBe("lazy");
		expect(img?.getAttribute("width")).toBe("640");
	});

	it("renders outbound links as external when urlHref/repoHref are given", () => {
		render(
			<ProjectCard
				title="P"
				href="/projects/p"
				urlHref="https://example.com"
				repoHref="https://github.com/x/y"
			/>,
		);
		const visit = screen.getByRole("link", { name: /Visit/u });
		const source = screen.getByRole("link", { name: /Source/u });
		expect(visit.getAttribute("href")).toBe("https://example.com");
		expect(source.getAttribute("href")).toBe("https://github.com/x/y");
		expect(visit.getAttribute("rel")).toContain("noopener");
	});

	it("names the media box and title for the shared-element transition", () => {
		const { container } = render(<ProjectCard title="P" href="/projects/my-proj" />);
		const names = [...container.querySelectorAll<HTMLElement>("[style]")].map((el) =>
			el.style.getPropertyValue("view-transition-name"),
		);
		expect(names).toContain("project-media-my-proj");
		expect(names).toContain("project-title-my-proj");
	});
});

describe("stageBadge", () => {
	it("labels every known stage", () => {
		const labels = {
			active: "Active",
			maintained: "Maintained",
			archived: "Archived",
			idea: "Idea",
		};
		for (const [stage, label] of Object.entries(labels)) {
			const { unmount } = render(<StageBadge stage={stage} />);
			expect(screen.getByText(label)).toBeInstanceOf(HTMLElement);
			unmount();
		}
	});

	it("renders nothing without a stage", () => {
		for (const stage of [null, undefined, ""]) {
			const { container, unmount } = render(<StageBadge stage={stage} />);
			expect(container.innerHTML).toBe("");
			unmount();
		}
	});
});

describe("projectGrid", () => {
	it("renders one card per project under a Projects h1", () => {
		render(
			<ProjectGrid
				projects={[
					{ title: "One", href: "/projects/one" },
					{ title: "Two", href: "/projects/two" },
				]}
			/>,
		);
		expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Projects");
		const list = screen.getByRole("list");
		expect(within(list).getAllByRole("listitem")).toHaveLength(2);
		expect(within(list).getByRole("link", { name: "Two" }).getAttribute("href")).toBe(
			"/projects/two",
		);
	});
});
