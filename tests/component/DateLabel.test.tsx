import { render } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { DateLabel } from "../../src/ui/DateLabel";

describe("dateLabel", () => {
	it("renders the short date in a <time> element", () => {
		const { container } = render(<DateLabel date="2026-12-20T23:59:00Z" />);
		const time = container.querySelector("time");
		expect(time?.textContent).toBe("Dec 20, 2026");
	});

	it("sets a machine-readable dateTime attribute", () => {
		const { container } = render(<DateLabel date="2026-03-04T05:06:07Z" />);
		expect(container.querySelector("time")?.getAttribute("datetime")).toBe(
			"2026-03-04T05:06:07.000Z",
		);
	});

	it("renders nothing for missing or invalid dates", () => {
		for (const value of [null, undefined, "", "not-a-date"]) {
			const { container, unmount } = render(<DateLabel date={value} />);
			expect(container.innerHTML).toBe("");
			unmount();
		}
	});
});
