import {
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	STICKER_CATEGORIES,
	STICKER_CATEGORY_MINIMUM_SIZE,
} from "@/lib/stickers/sticker-catalog";
import { useAssetLibraryStore } from "@/stores/asset-library-store";
import { useStickerPackStore } from "@/stores/sticker-pack-store";
import { useStickersStore } from "@/stores/stickers-store";
import { StickersView } from "../stickers-view";

const localCatalogMock = vi.hoisted(() => ({
	current: {
		catalog: {
			version: 1 as const,
			categories: [
				{
					id: "popular",
					label: "Trending",
					sourcePanel: "贴纸库 / 热门",
					items: Array.from({ length: 4 }, (_, index) => ({
						id: `reference-${index + 1}`,
						displayName:
							index === 0 ? "Hand-drawn curved arrow" : `参考贴纸 ${index + 1}`,
						fileName: `reference-${index + 1}.png`,
						filePath: `/tmp/reference-${index + 1}.png`,
						mimeType: "image/png" as const,
						sourceKind: "atlas-animation" as const,
						playback: {
							kind: "animated" as const,
							frameCount: 4,
							frameRate: 5,
							cycleDuration: 0.8,
							loop: true,
						},
					})),
				},
			],
		},
		error: null as string | null,
		isAvailable: true,
		isLoading: false,
		localReferenceWarningCount: 0,
		privateCatalogs: [
			{
				version: 1 as const,
				batchId: "jianying-batch-18",
				referenceOnly: true as const,
				categories: [
					{
						id: "trending",
						label: "Trending",
						sourcePanel: "剪映贴纸面板",
						items: [
							{
								id: "private-1",
								displayName: "参照贴纸 甲",
								fileName: "private-1.png",
								mimeType: "image/png" as const,
								sourceKind: "atlas-animation" as const,
								playback: {
									kind: "animated" as const,
									frameCount: 4,
									frameRate: 5,
									cycleDuration: 0.8,
									loop: true,
								},
								asset: {
									kind: "local-reference" as const,
									rootPath: "/Users/tester/Movies/Offcut Sticker Lab",
									batchId: "jianying-batch-18",
									stickerId: "private-1",
									byteSize: 4,
									checksumSha256: "a".repeat(64),
								},
							},
						],
					},
				],
			},
		],
	},
}));
const stickerSelectMocks = vi.hoisted(() => ({
	download: vi.fn(),
	select: vi.fn(),
	upload: vi.fn(),
}));

vi.mock("../hooks/use-local-sticker-catalog", () => ({
	useLocalStickerCatalog: () => localCatalogMock.current,
}));

vi.mock("../hooks/use-sticker-select", () => ({
	useStickerSelect: () => ({
		handleStickerDownload: stickerSelectMocks.download,
		handleStickerSelect: stickerSelectMocks.select,
		handleStickerUpload: stickerSelectMocks.upload,
	}),
}));

vi.mock("@/lib/stickers/local-sticker-reference", async (importOriginal) => {
	const actual =
		await importOriginal<
			typeof import("@/lib/stickers/local-sticker-reference")
		>();
	return {
		...actual,
		loadStickerLabReferenceFile: async ({
			reference,
		}: {
			reference: { fileName: string };
		}) =>
			new File([new Uint8Array([137, 80, 78, 71])], reference.fileName, {
				type: "image/png",
			}),
	};
});

describe("StickersView", () => {
	beforeEach(() => {
		class ImmediateIntersectionObserver {
			callback: IntersectionObserverCallback;

			constructor(callback: IntersectionObserverCallback) {
				this.callback = callback;
			}

			disconnect = vi.fn();
			observe = (target: Element) =>
				this.callback(
					[{ isIntersecting: true, target } as IntersectionObserverEntry],
					this as unknown as IntersectionObserver
				);
			unobserve = vi.fn();
			takeRecords = () => [];
			root = null;
			rootMargin = "240px";
			thresholds = [0];
		}
		vi.stubGlobal("IntersectionObserver", ImmediateIntersectionObserver);
		localCatalogMock.current.isAvailable = true;
		localCatalogMock.current.isLoading = false;
		localCatalogMock.current.error = null;
		stickerSelectMocks.download.mockReset();
		stickerSelectMocks.select.mockReset();
		stickerSelectMocks.upload.mockReset();
		stickerSelectMocks.upload.mockResolvedValue("local-media-id");
		useAssetLibraryStore.getState().resetLibrary();
		useStickerPackStore.getState().resetPacks();
		useStickersStore.setState({
			recentStickers: [],
		});
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("opens the creator catalog on the popular category", () => {
		render(<StickersView />);

		expect(screen.getByTestId("sticker-category-popular")).toHaveAttribute(
			"aria-pressed",
			"true"
		);
		expect(
			screen.getByText(`${STICKER_CATEGORY_MINIMUM_SIZE} stickers`)
		).toBeInTheDocument();
		expect(
			within(screen.getByTestId("sticker-category-grid")).getAllByTestId(
				"sticker-item"
			)
		).toHaveLength(STICKER_CATEGORY_MINIMUM_SIZE);
		expect(
			screen.getAllByRole("img", { name: "Popular Trending pick Pill" }).length
		).toBeGreaterThan(0);
	});

	it("uses one collapsible sticker library hierarchy", () => {
		render(<StickersView />);

		const sidebar = screen.getByTestId("sticker-sidebar");
		const libraryButton = within(sidebar).getByRole("button", {
			name: "Sticker library",
		});
		expect(libraryButton).toHaveAttribute("aria-expanded", "true");
		expect(
			within(sidebar).getAllByRole("button", { name: "Sticker library" })
		).toHaveLength(1);

		fireEvent.click(libraryButton);
		expect(libraryButton).toHaveAttribute("aria-expanded", "false");
		expect(screen.queryByTestId("sticker-category-popular")).toBeNull();

		fireEvent.click(libraryButton);
		expect(screen.getByTestId("sticker-category-popular")).toBeInTheDocument();
	});

	// Iterates every creator category; slow Windows CI runners exceed the 5s default.
	it(
		"renders at least five stickers in every creator category",
		{ timeout: 20_000 },
		() => {
			render(<StickersView />);

			for (const category of STICKER_CATEGORIES) {
				fireEvent.click(screen.getByTestId(`sticker-category-${category.id}`));
				const items = within(
					screen.getByTestId("sticker-category-grid")
				).getAllByTestId("sticker-item");
				expect(items.length, category.id).toBeGreaterThanOrEqual(
					STICKER_CATEGORY_MINIMUM_SIZE
				);
				expect(
					screen.getByTestId(`sticker-category-${category.id}`)
				).toHaveAttribute("aria-pressed", "true");
			}
		}
	);

	it("searches curated stickers in Chinese", () => {
		render(<StickersView />);

		fireEvent.change(
			screen.getByRole("textbox", {
				name: "Search stickers",
			}),
			{ target: { value: "奶茶" } }
		);

		const results = screen.getAllByTestId("sticker-item");
		expect(results).toHaveLength(STICKER_CATEGORY_MINIMUM_SIZE);
		expect(
			screen.getByRole("img", { name: "Milk Tea Mouse Happy" })
		).toBeInTheDocument();
		expect(
			screen.getByRole("img", { name: "Milk Tea Mouse Selfie" })
		).toBeInTheDocument();
	});

	it("switches between the library, store, recent, favorites, and sticker lab", () => {
		render(<StickersView />);

		fireEvent.click(screen.getByRole("button", { name: "Store" }));
		expect(screen.getByTestId("sticker-storefront")).toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Recent" }));
		expect(screen.getByText("No recent stickers yet")).toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Favorites" }));
		expect(screen.getByText("No favorite stickers")).toBeInTheDocument();

		const sidebar = screen.getByTestId("sticker-sidebar");
		expect(screen.getByTestId("sticker-reference-lab-entry")).toHaveTextContent(
			"Local video export allowed · Exporting or redistributing source media and project packages is prohibited"
		);
		fireEvent.click(within(sidebar).getByRole("button", { name: "Original" }));
		expect(
			screen.getByTestId("local-sticker-reference-panel")
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", {
				name: "Add Hand-drawn curved arrow to timeline",
			})
		).toBeInTheDocument();
		expect(
			screen.getByTestId("sticker-lab-category-public-popular")
		).toHaveAttribute("aria-pressed", "true");

		// The reference slice is its own sidebar section named 贴纸实验室.
		fireEvent.click(
			within(sidebar).getByRole("button", { name: "Sticker Lab" })
		);
		expect(
			screen.getByTestId("sticker-lab-category-private-trending")
		).toHaveAttribute("aria-pressed", "true");

		fireEvent.click(screen.getByTestId("sticker-category-interaction"));
		expect(screen.getByTestId("sticker-category-grid")).toBeInTheDocument();
		expect(screen.queryByTestId("local-sticker-reference-panel")).toBeNull();
	});

	it("folds the 原创 and 贴纸实验室 sections independently", () => {
		render(<StickersView />);
		const sidebar = screen.getByTestId("sticker-sidebar");
		const labHeader = within(sidebar).getByRole("button", {
			name: "Sticker Lab",
		});

		// First click enters the lab on the reference slice…
		fireEvent.click(labHeader);
		expect(
			screen.getByTestId("sticker-lab-category-private-trending")
		).toHaveAttribute("aria-pressed", "true");

		// …and the second click only folds the section.
		fireEvent.click(labHeader);
		expect(labHeader).toHaveAttribute("aria-expanded", "false");
		expect(
			screen.queryByTestId("sticker-lab-category-private-trending")
		).toBeNull();
		expect(
			screen.getByTestId("sticker-lab-category-public-popular")
		).toBeInTheDocument();

		fireEvent.click(labHeader);
		expect(labHeader).toHaveAttribute("aria-expanded", "true");
		expect(
			screen.getByTestId("sticker-lab-category-private-trending")
		).toBeInTheDocument();
	});

	it("opens the shape library from the sidebar entry below the lab", () => {
		render(<StickersView />);

		const sidebar = screen.getByTestId("sticker-sidebar");
		const labEntry = screen.getByTestId("sticker-reference-lab-entry");
		const shapesEntry = screen.getByTestId("sticker-shapes-entry");
		// 图形库 sits below the sticker lab section, Jianying-style.
		expect(
			labEntry.compareDocumentPosition(shapesEntry) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();

		fireEvent.click(
			within(sidebar).getByRole("button", { name: "Shape library" })
		);
		expect(screen.getByTestId("sticker-shape-library")).toBeInTheDocument();
		expect(
			screen.getAllByTestId("sticker-shape-item").length
		).toBeGreaterThanOrEqual(7);
	});

	it("keeps the shape library available without a sticker lab catalog", () => {
		localCatalogMock.current.isAvailable = false;
		render(<StickersView />);

		fireEvent.click(screen.getByRole("button", { name: "Shape library" }));
		expect(screen.getByTestId("sticker-shape-library")).toBeInTheDocument();
	});

	it("keeps both lab sections hidden on unsupported platforms", () => {
		localCatalogMock.current.isAvailable = false;
		render(<StickersView />);

		expect(screen.queryByRole("button", { name: "Sticker Lab" })).toBeNull();
		expect(screen.queryByRole("button", { name: "Original" })).toBeNull();
	});

	it("shows an empty Sticker Lab entry by default on desktop", () => {
		const privateCatalogs = localCatalogMock.current.privateCatalogs;
		localCatalogMock.current.privateCatalogs = [];
		try {
			render(<StickersView />);

			const labEntry = screen.getByTestId("sticker-reference-lab-entry");
			const labButton = within(labEntry).getByRole("button", {
				name: "Sticker Lab",
			});
			expect(within(labEntry).getByText("None yet")).toBeInTheDocument();

			fireEvent.click(labButton);
			expect(
				screen.getByTestId("local-sticker-reference-panel")
			).toBeInTheDocument();
			expect(screen.getByText("No experimental stickers")).toBeInTheDocument();
			expect(
				screen.getByTestId("sticker-lab-reference-policy")
			).toHaveTextContent(
				"Exporting or redistributing source media and project packages is prohibited"
			);
		} finally {
			localCatalogMock.current.privateCatalogs = privateCatalogs;
		}
	});

	it("surfaces a failed local reference upload as a retryable card error", async () => {
		stickerSelectMocks.upload.mockResolvedValue(undefined);
		render(<StickersView />);
		fireEvent.click(screen.getByRole("button", { name: "Original" }));

		const referenceButton = await screen.findByRole("button", {
			name: "Add Hand-drawn curved arrow to timeline",
		});
		await waitFor(() => expect(referenceButton).toBeEnabled());
		fireEvent.click(referenceButton);

		expect(
			await screen.findByText("Could not add to the timeline. Please try again")
		).toBeInTheDocument();
		expect(stickerSelectMocks.upload).toHaveBeenCalledTimes(1);
	});

	it("forwards local reference policy metadata to the media upload", async () => {
		render(<StickersView />);
		fireEvent.click(screen.getByRole("button", { name: "Sticker Lab" }));

		const referenceButton = await screen.findByRole("button", {
			name: "Add 参照贴纸 甲 to timeline",
		});
		await waitFor(() => expect(referenceButton).toBeEnabled());
		fireEvent.click(referenceButton);

		await waitFor(() => expect(stickerSelectMocks.upload).toHaveBeenCalled());
		expect(stickerSelectMocks.upload).toHaveBeenCalledWith({
			file: expect.any(File),
			metadata: {
				referenceOnly: true,
				usage: "internal-reference-only",
				redistribution: "prohibited",
				batchId: "jianying-batch-18",
				itemId: "private-1",
				checksumSha256: "a".repeat(64),
			},
		});
	});
});
