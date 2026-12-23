/**
 * The browser's entry. Only the admin is a React application; a page of the site is finished when
 * it comes from the server, and gets its small scripts.
 */
if (document.documentElement.dataset.site === undefined) {
	void import("./admin");
} else {
	void import("./site/browser");
}
export {};
