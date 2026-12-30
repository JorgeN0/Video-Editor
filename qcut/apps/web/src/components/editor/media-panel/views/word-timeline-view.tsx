"use client";

/**
 * Word Timeline View Component
 *
 * Displays word-level transcription data from JSON files.
 * Features:
 * - Drag & drop JSON file import
 * - Click word to seek timeline to that timestamp
 * - Toggle word deletion (red color + strikethrough)
 * - Tooltip showing word timing on hover
 *
 * @module components/editor/media-panel/views/word-timeline-view
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { useWordTimelineStore } from "@/stores/timeline/word-timeline-store";
import { usePlaybackStore } from "@/stores/editor/playback-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";
import { X, AlertCircle, SearchIcon, Captions } from "lucide-react";
import { WORD_FILTER_STATE, type WordItem } from "@/types/word-timeline";
import { toast } from "sonner";
import { CAPTION_STYLE_PRESETS } from "@/lib/captions/caption-style-presets";
import { buildWordTimelineCaptionElements } from "@/lib/captions/word-timeline-captions";
import { WordSearch } from "./word-timeline/word-search";
import {
	formatTime,
	formatDuration,
	calculateRemovedDuration,
} from "./word-timeline/helpers";
import { WordChip } from "./word-timeline/word-chip";
import { DropZone } from "./word-timeline/drop-zone";
import {
	buildWordDisplayGroups,
	getDisplayGroupWordIds,
	type WordDisplayGroup,
} from "./word-timeline/word-display-groups";

/**
 * Render the word timeline UI for editing transcriptions and managing filler-word filters.
 *
 * The component synchronizes selection with playback, allows accepting/resetting AI filter
 * suggestions, supports importing transcript JSON, provides keyboard
 * shortcuts for common actions, and shows error/empty states and removal statistics.
 *
 * @returns The React element for the word timeline view
 */
export function WordTimelineView() {
	const {
		data,
		fileName,
		selectedWordId,
		isLoading,
		error,
		loadFromJson,
		clearData,
		setFilterState,
		setMultipleFilterStates,
		acceptAllAiSuggestions,
		resetAllFilters,
		undoLastFilterChange,
		selectWord,
	} = useWordTimelineStore();

	const { seek, currentTime, isPlaying } = usePlaybackStore();
	const [previewSkipFiltered, setPreviewSkipFiltered] = useState(true);
	const [showSearch, setShowSearch] = useState(false);
	const [selectedCaptionPresetId, setSelectedCaptionPresetId] =
		useState("talking-head-bold");

	const allWords = data?.words || [];
	const words = useMemo(
		() => allWords.filter((word) => word.type === "word"),
		[allWords]
	);
	const displayWords = useMemo(
		() => buildWordDisplayGroups({ words }),
		[words]
	);

	// Auto-select word based on current playback time (karaoke-style sync)
	useEffect(() => {
		if (!isPlaying || words.length === 0) return;

		// Find the word that contains the current time
		const currentWord = words.find(
			(word) => currentTime >= word.start && currentTime < word.end
		);

		if (currentWord && currentWord.id !== selectedWordId) {
			selectWord(currentWord.id);
		}
	}, [currentTime, isPlaying, words, selectedWordId, selectWord]);

	useEffect(() => {
		try {
			if (!previewSkipFiltered || !isPlaying || allWords.length === 0) {
				return;
			}

			const currentFilteredWord = allWords.find(
				(word) =>
					(word.filterState === WORD_FILTER_STATE.AI ||
						word.filterState === WORD_FILTER_STATE.USER_REMOVE) &&
					currentTime >= word.start &&
					currentTime < word.end
			);
			if (!currentFilteredWord) {
				return;
			}

			let skipEnd = currentFilteredWord.end;
			const filteredWords = allWords
				.filter(
					(word) =>
						word.filterState === WORD_FILTER_STATE.AI ||
						word.filterState === WORD_FILTER_STATE.USER_REMOVE
				)
				.sort((left, right) => left.start - right.start);

			for (const word of filteredWords) {
				if (word.start <= skipEnd + 0.1 && word.end >= skipEnd) {
					skipEnd = Math.max(skipEnd, word.end);
				}
			}

			if (skipEnd > currentTime + 0.02) {
				seek(skipEnd);
			}
		} catch {
			return;
		}
	}, [allWords, currentTime, isPlaying, previewSkipFiltered, seek]);

	useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => {
			try {
				const target = event.target as HTMLElement | null;
				const isTyping =
					!!target &&
					(target.tagName === "INPUT" ||
						target.tagName === "TEXTAREA" ||
						target.isContentEditable);
				if (isTyping) {
					return;
				}

				const isMac = navigator.platform.toLowerCase().includes("mac");
				const commandOrCtrl = isMac ? event.metaKey : event.ctrlKey;

				if (commandOrCtrl && event.key.toLowerCase() === "a") {
					event.preventDefault();
					acceptAllAiSuggestions();
					return;
				}

				if (commandOrCtrl && event.key.toLowerCase() === "z") {
					event.preventDefault();
					undoLastFilterChange();
					return;
				}

				if (!selectedWordId) {
					return;
				}

				if (event.key === "Delete" || event.key === "Backspace") {
					event.preventDefault();
					setFilterState(selectedWordId, WORD_FILTER_STATE.USER_REMOVE);
					return;
				}

				if (event.key === "Enter" || event.key === " ") {
					const selectedWord = allWords.find(
						(word) => word.id === selectedWordId
					);
					if (
						selectedWord &&
						selectedWord.filterState !== WORD_FILTER_STATE.NONE
					) {
						event.preventDefault();
						setFilterState(selectedWordId, WORD_FILTER_STATE.USER_KEEP);
					}
				}
			} catch {
				return;
			}
		};

		window.addEventListener("keydown", handleKeyDown);
		return () => {
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, [
		acceptAllAiSuggestions,
		allWords,
		selectedWordId,
		setFilterState,
		undoLastFilterChange,
	]);

	const handleJsonSelect = useCallback(
		(file: File) => {
			console.log("[WordTimeline] handleJsonSelect called");
			console.log("[WordTimeline] JSON file:", file.name, "size:", file.size);
			loadFromJson(file);
		},
		[loadFromJson]
	);

	const handleWordPrimaryAction = useCallback(
		(word: WordItem | WordDisplayGroup) => {
			try {
				const wordIds = getDisplayGroupWordIds({ word });
				selectWord(word.id);
				if (word.filterState === WORD_FILTER_STATE.NONE) {
					seek(word.start);
					toast.info(`Seeked to ${formatTime(word.start)}`);
					return;
				}

				if (
					word.filterState === WORD_FILTER_STATE.AI ||
					word.filterState === WORD_FILTER_STATE.USER_REMOVE
				) {
					setMultipleFilterStates(wordIds, WORD_FILTER_STATE.USER_KEEP);
					return;
				}

				if (word.filterState === WORD_FILTER_STATE.USER_KEEP) {
					setMultipleFilterStates(wordIds, WORD_FILTER_STATE.USER_REMOVE);
				}
			} catch {
				return;
			}
		},
		[seek, selectWord, setMultipleFilterStates]
	);

	const handleWordQuickRemove = useCallback(
		(word: WordItem | WordDisplayGroup) => {
			try {
				setMultipleFilterStates(
					getDisplayGroupWordIds({ word }),
					WORD_FILTER_STATE.USER_REMOVE
				);
			} catch {
				return;
			}
		},
		[setMultipleFilterStates]
	);

	const handleAcceptAllAi = useCallback(() => {
		try {
			acceptAllAiSuggestions();
			toast.success("Accepted all AI suggestions");
		} catch {
			return;
		}
	}, [acceptAllAiSuggestions]);

	const handleResetAll = useCallback(async () => {
		try {
			await resetAllFilters();
			toast.info("Filters reset to AI defaults");
		} catch {
			return;
		}
	}, [resetAllFilters]);

	const handleSelectAllAi = useCallback(() => {
		try {
			const aiWordIds = allWords
				.filter((word) => word.filterState === WORD_FILTER_STATE.AI)
				.map((word) => word.id);
			setMultipleFilterStates(aiWordIds, WORD_FILTER_STATE.USER_REMOVE);
			toast.success(`Marked ${aiWordIds.length} AI words for removal`);
		} catch {
			return;
		}
	}, [allWords, setMultipleFilterStates]);

	const handlePreviewToggle = useCallback(() => {
		setPreviewSkipFiltered((previous) => !previous);
	}, []);

	const handlePreviewToggleKeyDown = useCallback(
		(event: React.KeyboardEvent<HTMLButtonElement>) => {
			try {
				if (event.key === "Enter" || event.key === " ") {
					event.preventDefault();
					handlePreviewToggle();
				}
			} catch {
				return;
			}
		},
		[handlePreviewToggle]
	);

	const handleClear = useCallback(() => {
		clearData();
		toast.info("Word timeline cleared");
	}, [clearData]);

	const handleCloseSearch = useCallback(() => {
		setShowSearch(false);
	}, []);

	// Search state
	const [searchHighlightedWords, setSearchHighlightedWords] = useState<
		Set<string>
	>(new Set());
	const [searchActiveWordId, setSearchActiveWordId] = useState<string | null>(
		null
	);

	const handleSearchSeek = useCallback(
		(word: WordItem | WordDisplayGroup) => {
			selectWord(word.id);
			seek(word.start);
		},
		[selectWord, seek]
	);

	// Calculate stats
	const aiFilteredCount = words.filter(
		(word) => word.filterState === WORD_FILTER_STATE.AI
	).length;
	const userRemovedCount = words.filter(
		(word) => word.filterState === WORD_FILTER_STATE.USER_REMOVE
	).length;
	const userKeptCount = words.filter(
		(word) => word.filterState === WORD_FILTER_STATE.USER_KEEP
	).length;

	const removedDuration = useMemo(() => {
		return calculateRemovedDuration({ words: allWords });
	}, [allWords]);

	const lastWord = words[words.length - 1];
	const totalDuration = lastWord?.end || 0;
	const removedPercent =
		totalDuration > 0 ? (removedDuration / totalDuration) * 100 : 0;
	const selectedCaptionPreset =
		CAPTION_STYLE_PRESETS.find(
			(preset) => preset.id === selectedCaptionPresetId
		) ?? CAPTION_STYLE_PRESETS[0];

	const handleAddStyledCaptions = useCallback(() => {
		try {
			if (!data) {
				return;
			}

			const captionElements = buildWordTimelineCaptionElements({
				data,
				style: selectedCaptionPreset.style,
			});
			if (captionElements.length === 0) {
				toast.warning("No caption words available");
				return;
			}

			const timeline = useTimelineStore.getState();
			const captionStartTime = Math.min(
				...captionElements.map((captionElement) => captionElement.startTime)
			);
			const captionEndTime = Math.max(
				...captionElements.map(
					(captionElement) => captionElement.startTime + captionElement.duration
				)
			);
			const trackId = timeline.findOrCreateTrack("captions", {
				startTime: captionStartTime,
				duration: Math.max(0.1, captionEndTime - captionStartTime),
			});
			for (const captionElement of captionElements) {
				timeline.addElementToTrack(trackId, captionElement);
			}
			toast.success(`Added ${captionElements.length} styled captions`);
		} catch (err) {
			const message = err instanceof Error ? err.message : "Unknown error";
			toast.error(`Failed to add captions: ${message}`);
		}
	}, [data, selectedCaptionPreset]);

	const handleAddStyledCaptionsKeyDown = useCallback(
		(event: React.KeyboardEvent<HTMLButtonElement>) => {
			if (event.key !== "Enter" && event.key !== " ") return;
			event.preventDefault();
			handleAddStyledCaptions();
		},
		[handleAddStyledCaptions]
	);

	// Error state
	if (error && !data) {
		return (
			<div className="h-full flex flex-col items-center justify-center p-4 text-center">
				<AlertCircle className="w-12 h-12 text-destructive mb-4">
					<title>Error</title>
				</AlertCircle>
				<p className="text-sm text-destructive font-medium">
					Failed to load file
				</p>
				<p className="text-xs text-muted-foreground mt-1 max-w-[280px]">
					{error}
				</p>
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={handleClear}
					className="mt-4"
				>
					Try Again
				</Button>
			</div>
		);
	}

	// Empty state - show intro + drop zone
	if (!data) {
		return (
			<div className="h-full flex flex-col">
				<div className="px-4 pt-4 pb-2 text-center">
					<h2 className="text-base font-semibold">SmartEdit</h2>
					<p className="text-xs text-muted-foreground mt-1">
						Word-level speech editing for talking videos.
					</p>
					<div className="flex flex-wrap justify-center gap-1.5 mt-3">
						{[
							"Remove filler",
							"Remove repetition",
							"Generate captions",
							"Jump by word",
						].map((feature) => (
							<span
								key={feature}
								className="inline-flex items-center px-2.5 py-1 rounded-full bg-muted text-[11px] text-muted-foreground"
							>
								{feature}
							</span>
						))}
					</div>
				</div>
				<DropZone onJsonSelect={handleJsonSelect} isLoading={isLoading} />
			</div>
		);
	}

	return (
		<div className="h-full flex flex-col">
			{/* Header */}
			<div className="flex items-center justify-between p-2 border-b bg-muted/30">
				<div className="flex items-center gap-2 min-w-0">
					<span
						className="text-sm font-medium truncate max-w-[180px]"
						title={fileName || ""}
					>
						{fileName}
					</span>
					<span className="text-xs text-muted-foreground shrink-0">
						({words.length} words)
					</span>
				</div>
				<div className="flex items-center gap-1">
					<Button
						type="button"
						variant={showSearch ? "outline" : "text"}
						size="icon"
						onClick={() => setShowSearch((v) => !v)}
						className="h-7 w-7"
						title="Search words"
					>
						<SearchIcon className="w-3.5 h-3.5">
							<title>Search</title>
						</SearchIcon>
					</Button>
					<Button
						type="button"
						variant={previewSkipFiltered ? "outline" : "text"}
						size="sm"
						onClick={handlePreviewToggle}
						onKeyDown={handlePreviewToggleKeyDown}
						className="h-7 px-2 text-[11px]"
					>
						Preview: {previewSkipFiltered ? "Skip filtered" : "Normal"}
					</Button>
					<Button
						type="button"
						variant="text"
						size="icon"
						onClick={handleClear}
						onKeyDown={(e) => {
							if (e.key === "Enter" || e.key === " ") {
								e.preventDefault();
								handleClear();
							}
						}}
						className="shrink-0 h-7 w-7"
						title="Clear"
					>
						<X className="w-4 h-4">
							<title>Clear</title>
						</X>
					</Button>
				</div>
			</div>

			{/* Search bar */}
			{showSearch && (
				<WordSearch
					words={displayWords}
					onSeekToWord={handleSearchSeek}
					onHighlightedWordsChange={setSearchHighlightedWords}
					onActiveMatchChange={setSearchActiveWordId}
					onClose={handleCloseSearch}
				/>
			)}

			{/* Word List */}
			<ScrollArea className="flex-1">
				<div className="p-3">
					<div className="flex flex-wrap gap-1.5">
						{displayWords.map((word) => {
							const wordIds = getDisplayGroupWordIds({ word });
							const isSelected = selectedWordId
								? wordIds.includes(selectedWordId)
								: false;
							const isSearchMatch = wordIds.some((wordId) =>
								searchHighlightedWords.has(wordId)
							);
							const isActiveMatch = searchActiveWordId
								? wordIds.includes(searchActiveWordId)
								: false;
							return (
								<WordChip
									key={word.id}
									word={word}
									isSelected={isSelected}
									isSearchMatch={isSearchMatch}
									isActiveMatch={isActiveMatch}
									onPrimaryAction={handleWordPrimaryAction}
									onQuickRemove={handleWordQuickRemove}
								/>
							);
						})}
					</div>
				</div>
			</ScrollArea>

			{/* Footer - Stats */}
			<div className="p-2 border-t bg-muted/30 text-xs text-muted-foreground">
				<div className="flex justify-between items-center gap-2">
					<span className="truncate">
						{aiFilteredCount} AI, {userRemovedCount} removed, {userKeptCount}{" "}
						kept
					</span>
					<span>Duration: {formatDuration(totalDuration)}</span>
				</div>
				<div className="flex justify-between items-center mt-1 gap-2">
					<span className="truncate">
						Removes {formatDuration(removedDuration)} (
						{removedPercent.toFixed(1)}
						%)
					</span>
					<div className="flex items-center gap-1">
						<Select
							value={selectedCaptionPreset.id}
							onValueChange={setSelectedCaptionPresetId}
						>
							<SelectTrigger
								data-testid="word-timeline-caption-preset-select"
								className="h-6 w-[120px] px-2 text-[10px]"
							>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{CAPTION_STYLE_PRESETS.map((preset) => (
									<SelectItem key={preset.id} value={preset.id}>
										{preset.name}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
						<Button
							type="button"
							variant="outline"
							size="sm"
							className="h-6 text-[10px] px-2"
							onClick={handleAddStyledCaptions}
							onKeyDown={handleAddStyledCaptionsKeyDown}
							data-testid="word-timeline-add-captions"
						>
							<Captions className="mr-1 size-3" />
							Captions
						</Button>
						<Button
							type="button"
							variant="outline"
							size="sm"
							className="h-6 text-[10px] px-2"
							onClick={handleSelectAllAi}
							onKeyDown={(e) => {
								if (e.key === "Enter" || e.key === " ") {
									e.preventDefault();
									handleSelectAllAi();
								}
							}}
						>
							Remove AI
						</Button>
						<Button
							type="button"
							variant="outline"
							size="sm"
							className="h-6 text-[10px] px-2"
							onClick={handleAcceptAllAi}
							onKeyDown={(e) => {
								if (e.key === "Enter" || e.key === " ") {
									e.preventDefault();
									handleAcceptAllAi();
								}
							}}
						>
							Accept All
						</Button>
						<Button
							type="button"
							variant="outline"
							size="sm"
							className="h-6 text-[10px] px-2"
							onClick={handleResetAll}
							onKeyDown={(e) => {
								if (e.key === "Enter" || e.key === " ") {
									e.preventDefault();
									handleResetAll();
								}
							}}
						>
							Reset All
						</Button>
					</div>
				</div>
				<p className="text-[10px] text-muted-foreground/70 mt-1">
					Click toggles state-aware action, right-click quick-removes,
					Ctrl/Cmd+Z undo
				</p>
			</div>
		</div>
	);
}
