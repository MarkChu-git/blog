import { validateSeed } from "emdash/seed";
import { describe, it } from "vite-plus/test";

import { ROUTES } from "../e2e/routes";
import { loadSeed, seedText } from "../schema/support/seed";
import { pageRoutes, resolvesToPage } from "../schema/support/site";

const routes = pageRoutes();

describe("seed handling", () => {
	it("parses and validates the seed", async ({ bench }) => {
		await bench.compare(
			bench("parse seed/seed.json", () => {
				JSON.parse(seedText);
			}),
			bench("validate with content checks", () => {
				validateSeed(loadSeed());
			}),
			bench("validate without content checks", () => {
				validateSeed(loadSeed(), { validateContent: false });
			}),
		);
	});
});

describe("route resolution", () => {
	it("resolves every route in the e2e matrix", async ({ bench }) => {
		await bench("resolve all ROUTES", () => {
			for (const route of ROUTES) {
				resolvesToPage(route, routes);
			}
		}).run();
	});
});
