"use client";

/** Loop, preview speed and hold-to-compare controls of the player bar. */

import { Repeat, SquareSplitHorizontal } from "lucide-react";
import { useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EFFECTS_ENABLED } from "@/config/features";
import { invokeAction } from "@/constants/actions";
import { useActionShortcutLabels } from "@/hooks/keyboard/use-action-shortcut-label";
import { usePlaybackTime } from "@/hooks/preview/use-playback-time";
import { useTranslation } from "@/lib/i18n";
import { hasLookAtTime } from "@/lib/preview/look-free";
import { cn } from "@/lib/utils";
import { useEffectsStore } from "@/stores/ai/effects-store";
import { useCompareStore } from "@/stores/editor/compare-store";
import { usePlaybackStore } from "@/stores/editor/playback-store";
import { useShuttleStore } from "@/stores/editor/shuttle-store";
import { useProjectStore } from "@/stores/project-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";

/** Often enough for a button to turn on or off while playing. */
const LOOK_CHECK_INTERVAL_MS = 500;

const PREVIEW_SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 4] as const;

export function PlayerLoopButton({ disabled }: { disabled: boolean }) {
	const { t } = useTranslation();
	const { withShortcut } = useActionShortcutLabels();
	const loopEnabled = usePlaybackStore((state) => state.loopEnabled);
	const label = t("player.loop");

	return (
		<Button
			type="button"
			variant={loopEnabled ? "default" : "text"}
			size="icon"
			className={cn("size-5!", !loopEnabled && "text-white")}
			disabled={disabled}
			onClick={() => invokeAction("toggle-loop")}
			aria-label={label}
			aria-pressed={loopEnabled}
			title={withShortcut(label, "toggle-loop")}
			data-testid="player-loop-button"
		>
			<Repeat className="size-3" />
		</Button>
	);
}

export function PlayerSpeedMenu({ disabled }: { disabled: boolean }) {
	const { t } = useTranslation();
	const speed = usePlaybackStore((state) => state.speed);
	const shuttleRate = useShuttleStore((state) => state.rate);
	const label = t("player.previewSpeed");

	const selectSpeed = ({ value }: { value: number }) => {
		// Ending the shuttle first stops it from restoring its own saved speed.
		if (shuttleRate !== 0) useShuttleStore.getState().stop();
		usePlaybackStore.getState().setSpeed(value);
	};

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					type="button"
					variant="text"
					size="sm"
					className="h-5 min-w-8 px-1 text-[10px] tabular-nums text-muted-foreground"
					disabled={disabled}
					aria-label={label}
					title={label}
					data-testid="player-speed-menu"
				>
					{shuttleRate === 0
						? `${speed}x`
						: `${shuttleRate < 0 ? "◀" : "▶"} ${Math.abs(shuttleRate)}x`}
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				<DropdownMenuLabel className="text-[10px] font-normal text-muted-foreground">
					{label}
				</DropdownMenuLabel>
				{PREVIEW_SPEEDS.map((value) => (
					<DropdownMenuItem
						key={value}
						onClick={() => selectSpeed({ value })}
						className={cn("text-xs", speed === value && "font-semibold")}
					>
						{value}x
					</DropdownMenuItem>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

function useHasLookUnderPlayhead(): boolean {
	const tracks = useTimelineStore((state) => state.tracks);
	const effectsByElementId = useEffectsStore((state) => state.activeEffects);
	const fps = useProjectStore((state) => state.activeProject?.fps ?? 30);
	const pausedTime = usePlaybackStore(
		(state) => state.previewScrubTime ?? state.currentTime
	);
	const currentTime = usePlaybackTime({
		pausedTime,
		everyMs: LOOK_CHECK_INTERVAL_MS,
	});
	return hasLookAtTime({
		tracks,
		effectsByElementId: EFFECTS_ENABLED ? effectsByElementId : new Map(),
		currentTime,
		fps,
	});
}

export function PlayerCompareButton() {
	const { t } = useTranslation();
	const hasLook = useHasLookUnderPlayhead();
	const showOriginal = useCompareStore((state) => state.showOriginal);
	const setShowOriginal = useCompareStore((state) => state.setShowOriginal);
	const release = useCallback(() => setShowOriginal(false), [setShowOriginal]);
	const label = t("player.compare");

	useEffect(() => {
		window.addEventListener("blur", release);
		window.addEventListener("pointerup", release);
		return () => {
			window.removeEventListener("blur", release);
			window.removeEventListener("pointerup", release);
			release();
		};
	}, [release]);

	// A disabled button gets no release events.
	useEffect(() => {
		if (!hasLook) release();
	}, [hasLook, release]);

	const isHoldKey = (key: string) => key === " " || key === "Enter";

	return (
		<Button
			type="button"
			variant={showOriginal ? "default" : "text"}
			size="icon"
			className="size-5! touch-none text-muted-foreground"
			disabled={!hasLook}
			onPointerDown={(event) => {
				if (event.button === 0) setShowOriginal(true);
			}}
			onPointerUp={release}
			onPointerLeave={release}
			onPointerCancel={release}
			onBlur={release}
			onKeyDown={(event) => {
				if (!isHoldKey(event.key)) return;
				// Space is also play/pause.
				event.preventDefault();
				event.stopPropagation();
				setShowOriginal(true);
			}}
			onKeyUp={(event) => {
				if (!isHoldKey(event.key)) return;
				event.preventDefault();
				release();
			}}
			aria-label={label}
			aria-pressed={showOriginal}
			title={label}
			data-testid="player-compare-button"
		>
			<SquareSplitHorizontal className="size-3.5" />
		</Button>
	);
}
