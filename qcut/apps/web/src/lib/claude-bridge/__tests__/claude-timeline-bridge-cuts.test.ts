import {
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";

/**
 * A linked video and its audio stay linked, side by side, when the bridge cuts
 * a range; a cut to one of them alone leaves its right piece ungrouped.
 */

const bridge = vi.hoisted(() => {
	const handlers: Record<string, (data: unknown) => unknown> = {};
	const timeline = new Proxy({} as Record<string, unknown>, {
		get: (target, name: string) => {
			target[name] ??= name.startsWith("on")
				? (handler: (data: unknown) => unknown) => {
						handlers[name] = handler;
					}
				: vi.fn();
			return target[name];
		},
	});
	return { handlers, timeline };
});

vi.mock("@qcut/platform-core", async (importOriginal) => ({
	...(await importOriginal<object>()),
	platform: () => ({ claude: { timeline: bridge.timeline } }),
}));
vi.mock("@/lib/storage/storage-service", () => ({
	storageService: {
		saveTimeline: vi.fn(() => Promise.resolve()),
		saveProjectTimeline: vi.fn(() => Promise.resolve()),
		loadTimeline: vi.fn(() => Promise.resolve(null)),
	},
}));
vi.mock("@/stores/project-store", () => ({
	useProjectStore: {
		getState: vi.fn(() => ({ activeProject: { id: "p1", fps: 30 } })),
	},
}));

import { clearAutoSaveTimer } from "@/stores/timeline/timeline-store-autosave";
import { useTimelineStore } from "@/stores/timeline/timeline-store";
import type { MediaElement, TimelineTrack } from "@/types/timeline";
import { setupClaudeTimelineBridge } from "../claude-timeline-bridge";

const clip = (id: string): MediaElement => ({
	id,
	name: id,
	type: "media",
	mediaId: "m",
	startTime: 0,
	duration: 10,
	trimStart: 0,
	trimEnd: 0,
	groupId: "g",
});

const store = () => useTimelineStore.getState();
const groups = (trackId: string) =>
	store()
		.tracks.find((track) => track.id === trackId)!
		.elements.map((element) => element.groupId);

beforeAll(() => setupClaudeTimelineBridge());

beforeEach(() => {
	const tracks: TimelineTrack[] = [
		{ id: "v", name: "v", type: "media", elements: [clip("video")] },
		{ id: "a", name: "a", type: "audio", elements: [clip("audio")] },
	];
	useTimelineStore.setState({
		_tracks: tracks,
		tracks,
		history: [],
		redoStack: [],
		// The pair is selected, as after clicking a group in the editor.
		selectedElements: [
			{ trackId: "v", elementId: "video" },
			{ trackId: "a", elementId: "audio" },
		],
	});
});

afterEach(() => clearAutoSaveTimer());

describe("cuts through the Claude bridge", () => {
	it("range delete leaves two linked pairs in one undo step", () => {
		bridge.handlers.onDeleteRange({
			requestId: "r",
			request: { startTime: 4, endTime: 6 },
		});

		const [left, right] = groups("v");
		expect(groups("a")).toEqual([left, right]);
		expect(left).toBe("g");
		expect(right).toBeDefined();
		expect(right).not.toBe(left);
		expect(store().history).toHaveLength(1);
	});

	it("batch cuts on one clip do not group its right piece", () => {
		bridge.handlers.onExecuteCuts({
			requestId: "r",
			projectId: "p1",
			elementId: "video",
			cuts: [{ start: 4, end: 6 }],
		});

		expect(groups("v")).toEqual(["g", undefined]);
		expect(groups("a")).toEqual(["g"]);
		expect(store().history).toHaveLength(1);
	});

	it("a split of one clip does not group its right piece", () => {
		bridge.handlers.onSplitElement({ elementId: "video", splitTime: 4 });

		expect(groups("v")).toEqual(["g", undefined]);
	});
});
