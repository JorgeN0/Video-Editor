import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useMediaPanelStore } from "@/components/editor/media-panel/store";
import { AUDIO_LIBRARY_DRAG_MIME } from "@/lib/audio/audio-library-drag";
import { BUILT_IN_AUDIO } from "@/lib/audio/audio-library-catalog";
import { useLocaleStore } from "@/stores/locale-store";
import { useMediaStore } from "@/stores/media/media-store";
import { useSoundsStore } from "@/stores/media/sounds-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";
import type { MediaElement, TimelineTrack } from "@/types/timeline";
import { SoundsView } from "../sounds";

vi.mock("@/hooks/media/use-audio-preview", () => ({
	useAudioPreview: () => ({
		playingId: null,
		playingSound: undefined,
		isPlaying: false,
		currentTime: 0,
		duration: 0,
		volume: 0.8,
		togglePreview: vi.fn(),
		seek: vi.fn(),
		setVolume: vi.fn(),
		stop: vi.fn(),
	}),
}));

vi.mock("@/lib/audio/audio-artwork", () => ({
	audioArtworkSeed: ({ value }: { value: string }) => value.length,
	renderAudioArtworkDataUrl: ({ seed }: { seed: number }) =>
		`data:image/webp;base64,generated-${seed}`,
}));

const AUDIO_VISIBLE_BATCH_SIZE = 60;

/** A library large enough that mounting all of it would be the bug. */
const MANY_PROJECT_AUDIO = Array.from({ length: 90 }, (_, index) => ({
	id: `project-audio-${index}`,
	name: `track-${index}.mp3`,
	type: "audio" as const,
	file: new File(["audio"], `track-${index}.mp3`, { type: "audio/mpeg" }),
	url: `blob:track-${index}`,
	duration: 120,
}));

function mountedCards(): number {
	return document.querySelectorAll('[data-testid^="audio-library-item-"]')
		.length;
}

describe("SoundsView", () => {
	// Captured once so afterEach can restore actions even when a failing
	// assertion skips a test's own cleanup.
	const originalStoreActions = {
		addSoundToTimeline: useSoundsStore.getState().addSoundToTimeline,
		addSoundCuesToTimeline: useSoundsStore.getState().addSoundCuesToTimeline,
	};

	afterEach(() => {
		useSoundsStore.setState(originalStoreActions);
	});

	beforeEach(() => {
		localStorage.clear();
		useLocaleStore.getState().setLocale({ locale: "zh" });
		useMediaPanelStore.setState({
			activeSoundsTab: "music-latest",
			collapsedAudioGroups: {
				my: false,
				folders: false,
				music: false,
				sfx: true,
			},
		});
		useSoundsStore.setState({
			savedSounds: [],
			recentSounds: [],
			audioFolders: [],
			isSavedSoundsLoaded: true,
		});
		useMediaStore.setState({ mediaItems: [] });
		useTimelineStore.setState({ _tracks: [], tracks: [] });
	});

	it("renders a no-key Chinese content home with bundled audio", () => {
		render(<SoundsView />);

		expect(screen.getByText("音乐库")).toBeVisible();
		expect(screen.getByText("音效库")).toBeVisible();
		expect(screen.getByText("静谧流光")).toBeVisible();
		expect(screen.getByText("霓虹节拍")).toBeVisible();
		expect(screen.getByText("Triumphant")).toBeVisible();
		expect(screen.getByText("Achievement")).toBeVisible();
		expect(screen.getAllByText("1.3万").length).toBeGreaterThan(0);
		expect(screen.getAllByTitle("调性 E").length).toBeGreaterThan(0);
		expect(screen.getAllByTestId(/^audio-library-item-music-/)).toHaveLength(9);
	});

	it("collapses and expands sidebar groups from their headers", () => {
		render(<SoundsView />);

		// Sound effect categories start collapsed (Jianying-style short sidebar).
		expect(
			screen.queryByRole("button", { name: "转场", pressed: false })
		).not.toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "音效库" }));
		expect(
			screen.getByRole("button", { name: "转场", pressed: false })
		).toBeVisible();

		// Music categories start expanded and collapse on header click.
		expect(
			screen.getByRole("button", { name: "旅行", pressed: false })
		).toBeVisible();
		fireEvent.click(screen.getByRole("button", { name: "音乐库" }));
		expect(
			screen.queryByRole("button", { name: "旅行", pressed: false })
		).not.toBeInTheDocument();
	});

	it("filters bundled content by scene and Chinese search", () => {
		render(<SoundsView />);

		fireEvent.click(
			screen.getByRole("button", { name: "旅行", pressed: false })
		);
		expect(screen.getByText("向远方")).toBeVisible();
		expect(screen.queryByText("霓虹节拍")).not.toBeInTheDocument();

		fireEvent.change(screen.getByLabelText("搜索音频库"), {
			target: { value: "治愈" },
		});
		expect(screen.getByText("静谧流光")).toBeVisible();
	});

	it("finds tracks by artist name", () => {
		render(<SoundsView />);

		fireEvent.change(screen.getByLabelText("搜索音频库"), {
			target: { value: "QCut Studio" },
		});
		expect(screen.getByText("静谧流光")).toBeVisible();

		fireEvent.change(screen.getByLabelText("搜索音频库"), {
			target: { value: "Unknown Artist" },
		});
		expect(screen.queryByText("静谧流光")).not.toBeInTheDocument();
	});

	it("switches all library chrome to English", () => {
		render(<SoundsView />);

		act(() => {
			useLocaleStore.getState().setLocale({ locale: "en" });
		});

		expect(screen.getByText("Music library")).toBeVisible();
		expect(screen.getByText("Sound effects")).toBeVisible();
		expect(screen.getByText("Quiet Current")).toBeVisible();
		expect(
			screen.getByPlaceholderText("Search songs, artists, or sound effects")
		).toBeVisible();
	});

	it("renders cover artwork and generates a replacement on error", () => {
		render(<SoundsView />);

		const artwork = screen.getByTestId("audio-artwork-music--1002");
		expect(artwork).toHaveAttribute(
			"src",
			"/audio/builtin/artwork/neon-steps.webp"
		);

		fireEvent.error(artwork);
		expect(screen.getByTestId("audio-artwork-music--1002")).toHaveAttribute(
			"src",
			expect.stringMatching(/^data:image\/webp;base64,generated-/)
		);
	});

	it("generates cover artwork when an item has no image", () => {
		useMediaStore.setState({ mediaItems: MANY_PROJECT_AUDIO.slice(0, 1) });
		render(<SoundsView />);

		fireEvent.click(screen.getByText("项目音频"));

		expect(screen.getByRole("presentation")).toHaveAttribute(
			"src",
			expect.stringMatching(/^data:image\/webp;base64,generated-/)
		);
	});

	it("shows the artist source on every card", () => {
		render(<SoundsView />);

		const card = screen.getByTestId("audio-library-item-music--1002");
		expect(within(card).getByText("QCut Studio")).toBeVisible();
	});

	it("starts a preview after dwelling on the artwork", () => {
		vi.useFakeTimers();
		try {
			render(<SoundsView />);

			const card = screen.getByTestId("audio-library-item-music--1002");
			const playButton = within(card).getAllByRole("button")[0];
			fireEvent.pointerEnter(playButton);
			expect(useSoundsStore.getState().recentSounds).toHaveLength(0);

			act(() => {
				vi.advanceTimersByTime(600);
			});
			expect(useSoundsStore.getState().recentSounds[0]).toMatchObject({
				id: -1002,
				kind: "music",
			});
		} finally {
			vi.useRealTimers();
		}
	});

	it("publishes a compatible audio payload while dragging a card", () => {
		render(<SoundsView />);
		const card = screen.getAllByTestId(/^audio-library-item-music-/)[0];
		const setData = vi.fn();
		const dataTransfer = { effectAllowed: "none", setData };

		fireEvent.dragStart(card, { dataTransfer });

		expect(dataTransfer.effectAllowed).toBe("copy");
		expect(setData).toHaveBeenCalledWith(
			AUDIO_LIBRARY_DRAG_MIME,
			expect.stringContaining('"kind":"music"')
		);
		expect(setData).toHaveBeenCalledWith("text/plain", "高光定格");
		expect(card).toHaveClass("opacity-55");

		fireEvent.dragEnd(card);
		expect(card).not.toHaveClass("opacity-55");
	});

	it("offers project-fit and auto-duck actions for loopable music", async () => {
		const addSoundToTimeline = vi.fn(async () => true);
		useSoundsStore.setState({ addSoundToTimeline });
		render(<SoundsView />);

		const moreActions = screen.getByLabelText("霓虹节拍的更多操作");
		fireEvent.pointerDown(moreActions, { button: 0, ctrlKey: false });
		fireEvent.click(await screen.findByText("循环并自动闪避"));

		expect(addSoundToTimeline).toHaveBeenCalledWith(
			expect.objectContaining({
				kind: "music",
				mode: "fit-project",
				autoDucking: true,
			})
		);
	});

	it("adds BPM-tagged music on the nearest beat", async () => {
		const addSoundToTimeline = vi.fn(async () => true);
		useSoundsStore.setState({ addSoundToTimeline });
		render(<SoundsView />);

		const moreActions = screen.getByLabelText("霓虹节拍的更多操作");
		fireEvent.pointerDown(moreActions, { button: 0, ctrlKey: false });
		fireEvent.click(await screen.findByText("按最近节拍添加"));

		expect(addSoundToTimeline).toHaveBeenCalledWith(
			expect.objectContaining({
				kind: "music",
				beatAlignment: "nearest",
			})
		);
	});

	it("shows current project audio as reusable library cards", () => {
		useMediaStore.setState({
			mediaItems: [
				{
					id: "project-audio-1",
					name: "generated-track.mp3",
					type: "audio",
					file: new File(["audio"], "generated-track.mp3", {
						type: "audio/mpeg",
					}),
					url: "blob:generated-track",
					duration: 30,
					metadata: { source: "ai-music", bpm: 96 },
				},
			],
		});
		render(<SoundsView />);

		fireEvent.click(screen.getByText("项目音频"));

		expect(screen.getByText("generated-track.mp3")).toBeVisible();
		expect(screen.getByText("96 BPM")).toBeVisible();
	});

	it("shows saved audio inside a custom folder", () => {
		const quietCurrent = BUILT_IN_AUDIO.find(
			(sound) => sound.name === "Quiet Current"
		);
		expect(quietCurrent).toBeDefined();
		if (!quietCurrent) return;
		useSoundsStore.setState({
			savedSounds: [
				{
					id: quietCurrent.id,
					kind: "music",
					name: quietCurrent.name,
					username: quietCurrent.username,
					previewUrl: quietCurrent.previewUrl,
					duration: quietCurrent.duration,
					tags: quietCurrent.tags,
					license: quietCurrent.license,
					savedAt: "2026-07-17T00:00:00.000Z",
					localizedName: quietCurrent.localizedName,
					localizedDescription: quietCurrent.localizedDescription,
					artworkColors: quietCurrent.artworkColors,
					bpm: quietCurrent.bpm,
					moods: quietCurrent.moods,
					scenes: quietCurrent.scenes,
					loopable: quietCurrent.loopable,
				},
			],
			audioFolders: [
				{
					id: "calm-folder",
					name: "安静常用",
					assetKeys: [`music:${quietCurrent.id}`],
					createdAt: 1,
					updatedAt: 1,
				},
			],
		});
		render(<SoundsView />);

		fireEvent.click(screen.getByText("安静常用"));

		expect(screen.getByText("静谧流光")).toBeVisible();
		expect(screen.getByText("1 项")).toBeVisible();
	});

	it("auto-places project-aware SFX suggestions at fast cuts", async () => {
		const clips: MediaElement[] = [0, 2, 4, 6].map((startTime, index) => ({
			id: `clip-${index}`,
			type: "media",
			mediaId: `media-${index}`,
			name: `Clip ${index}`,
			duration: 2,
			startTime,
			trimStart: 0,
			trimEnd: 0,
		}));
		const track: TimelineTrack = {
			id: "main",
			name: "Main",
			type: "media",
			elements: clips,
		};
		useTimelineStore.setState({ _tracks: [track], tracks: [track] });
		const addSoundCuesToTimeline = vi.fn(async () => 3);
		useSoundsStore.setState({ addSoundCuesToTimeline });
		render(<SoundsView />);

		fireEvent.click(
			screen.getByRole("button", { name: "适合本项目", pressed: false })
		);
		fireEvent.click(
			screen.getByRole("button", { name: "自动铺设 3 个建议音效" })
		);

		expect(addSoundCuesToTimeline).toHaveBeenCalledWith({
			cues: expect.arrayContaining([
				expect.objectContaining({ startTime: 2, kind: "sound-effect" }),
				expect.objectContaining({ startTime: 4, kind: "sound-effect" }),
				expect.objectContaining({ startTime: 6, kind: "sound-effect" }),
			]),
		});
	});

	it("reveals a large library in bounded batches", () => {
		useMediaStore.setState({ mediaItems: MANY_PROJECT_AUDIO });
		render(<SoundsView />);
		fireEvent.click(screen.getByText("项目音频"));

		expect(mountedCards()).toBe(AUDIO_VISIBLE_BATCH_SIZE);
		// The count still reports the whole library, not just what is mounted.
		expect(screen.getByText("90 项")).toBeVisible();

		fireEvent.click(screen.getByRole("button", { name: "加载更多" }));

		expect(mountedCards()).toBe(90);
		expect(
			screen.queryByRole("button", { name: "加载更多" })
		).not.toBeInTheDocument();
	});

	it("hides saved entries that only exist online", () => {
		useSoundsStore.setState({
			savedSounds: [
				{
					id: 42,
					kind: "sound-effect",
					name: "Online Rain",
					username: "someone",
					previewUrl: "https://cdn.example.test/rain.mp3",
					duration: 3,
					tags: [],
					license: "https://creativecommons.org/publicdomain/zero/1.0/",
					savedAt: "2026-07-17T00:00:00.000Z",
				},
			],
		});
		render(<SoundsView />);

		fireEvent.click(screen.getByText("收藏"));

		expect(screen.queryByText("Online Rain")).not.toBeInTheDocument();
	});

	it("draws waveforms for bundled tracks, whose audio is local", () => {
		render(<SoundsView />);

		const bundled = BUILT_IN_AUDIO.find((sound) => sound.kind === "music");
		const bundledCard = document.querySelector(
			`[data-testid="audio-library-item-music-${bundled?.id}"]`
		);

		expect(bundledCard).not.toBeNull();
		expect(
			bundledCard?.querySelector('[data-testid="audio-waveform"]')
		).not.toBeNull();
	});
});
