// V13 patch (Mournfall CPR): RED 0.93 renders item sheets with ApplicationV2 (element is an HTMLElement,
// not jQuery) and stores sources as structured data in system.sources [{book, page}], shown in
// .item-header-sources. Build the PDF Pager links from that data instead of parsing text.

function renderSourceLinks(app, element) {
	const root = element instanceof HTMLElement ? element : app.element;
	const container = root?.querySelector?.(".item-header-sources");
	if (!container) return;
	const sources = app.document?.system?.sources;
	if (!Array.isArray(sources) || !sources.length) return;
	if (typeof ui.pdfpager?.openPDFByCode !== "function") return;

	const links = sources.filter((s) => s?.book).map(({ book, page }) => {
		const link = document.createElement("a");
		link.classList.add("content-link");
		link.draggable = true;
		const icon = document.createElement("i");
		icon.className = "fas fa-file-pdf";
		link.append(icon, page ? `${book} ${page}` : book);
		link.addEventListener("click", (ev) => {
			ev.preventDefault();
			ev.stopPropagation();
			if (page) ui.pdfpager.openPDFByCode(book, { page: Number(page) });
			else ui.pdfpager.openPDFByCode(book);
		});
		return link;
	});
	if (!links.length) return;
	const parts = [];
	links.forEach((l, i) => { if (i) parts.push(", "); parts.push(l); });
	container.replaceChildren(...parts);
}

// Helper function to get all sources from all compendiums
async function log_sources() {
	const sources = {};
	for (const pack of game.packs.contents) {
		if (pack.documentName !== "Item") continue;
		for (const doc of await pack.getDocuments()) {
			for (const s of doc.system?.sources ?? []) if (s?.book) sources[s.book] = doc.name;
		}
	}
	console.dir(sources);
}

Hooks.once("ready", () => {
	if (!game.log_sources) game.log_sources = log_sources;
});

Hooks.on("renderCPRItemSheet", (app, element) => renderSourceLinks(app, element));
