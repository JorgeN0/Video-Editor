import { Mic, Square } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import type { VoiceoverFailure } from "@/lib/audio/voiceover-recorder";
import { type TranslationKey, useTranslation } from "@/lib/i18n";
import { useVoiceoverStore } from "@/stores/editor/voiceover-store";

const ERROR_KEYS: Record<VoiceoverFailure, TranslationKey> = {
	denied: "voiceover.error.denied",
	"no-device": "voiceover.error.noDevice",
	failed: "voiceover.error.failed",
};

function formatElapsed({ seconds }: { seconds: number }): string {
	const whole = Math.floor(seconds);
	return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function useMicrophones({ enabled }: { enabled: boolean }): MediaDeviceInfo[] {
	const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
	useEffect(() => {
		const media = navigator.mediaDevices;
		if (!enabled || !media?.enumerateDevices) return;
		const refresh = () => {
			void media.enumerateDevices().then((all) => {
				setDevices(
					all.filter(
						(device) => device.kind === "audioinput" && device.deviceId
					)
				);
			});
		};
		refresh();
		media.addEventListener("devicechange", refresh);
		return () => media.removeEventListener("devicechange", refresh);
	}, [enabled]);
	return devices;
}

function VoiceoverPanel() {
	const { t } = useTranslation();
	const { level, deviceId, playProjectSound, error, status } =
		useVoiceoverStore();
	const { setDeviceId, setPlayProjectSound, begin } =
		useVoiceoverStore.getState();
	const devices = useMicrophones({ enabled: true });

	return (
		<div className="flex flex-col gap-3 text-sm">
			<div className="font-medium">{t("voiceover.title")}</div>
			{devices.length > 1 && (
				<label className="flex flex-col gap-1">
					<span>{t("voiceover.microphone")}</span>
					<select
						className="rounded-md border bg-background px-2 py-1"
						value={deviceId ?? ""}
						onChange={(event) => setDeviceId(event.target.value)}
					>
						{devices.map((device, index) => (
							<option key={device.deviceId} value={device.deviceId}>
								{device.label ||
									t("voiceover.microphoneNumber", { number: index + 1 })}
							</option>
						))}
					</select>
				</label>
			)}
			<meter
				className="h-2 w-full"
				aria-label={t("voiceover.level")}
				min={0}
				max={1}
				value={level}
			/>
			<div className="flex items-center justify-between gap-2">
				<span>{t("voiceover.playSound")}</span>
				<Switch
					aria-label={t("voiceover.playSound")}
					checked={playProjectSound}
					onCheckedChange={setPlayProjectSound}
				/>
			</div>
			{error && (
				<p role="alert" className="text-destructive">
					{t(ERROR_KEYS[error])}
				</p>
			)}
			<Button
				type="button"
				disabled={status !== "idle"}
				onClick={() => void begin()}
			>
				{status === "saving" ? t("voiceover.saving") : t("voiceover.record")}
			</Button>
		</div>
	);
}

export function VoiceoverButton() {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);
	const status = useVoiceoverStore((state) => state.status);
	const countdown = useVoiceoverStore((state) => state.countdown);
	const elapsedSeconds = useVoiceoverStore((state) => state.elapsedSeconds);
	const error = useVoiceoverStore((state) => state.error);
	const active = status === "countdown" || status === "recording";

	useEffect(() => () => useVoiceoverStore.getState().cancel(), []);
	useEffect(() => {
		if (error) setOpen(true);
	}, [error]);

	const label = t(
		status === "recording"
			? "voiceover.stop"
			: status === "countdown"
				? "voiceover.cancelCountdown"
				: "voiceover.title"
	);
	const handleOpenChange = (next: boolean) => {
		setOpen(next && !active);
		if (!next) useVoiceoverStore.getState().clearError();
	};

	if (active) {
		return (
			<Button
				type="button"
				variant="text"
				size="icon"
				className="w-auto gap-1 px-2"
				aria-label={label}
				title={label}
				data-testid="voiceover-button"
				onClick={() => {
					setOpen(false);
					void useVoiceoverStore.getState().finish();
				}}
			>
				{status === "countdown" ? (
					<span className="font-mono text-sm">{countdown}</span>
				) : (
					<>
						<Square className="h-4 w-4 fill-red-500 text-red-500" />
						<span className="font-mono text-xs">
							{formatElapsed({ seconds: elapsedSeconds })}
						</span>
					</>
				)}
			</Button>
		);
	}

	return (
		<Popover open={open} onOpenChange={handleOpenChange}>
			<Tooltip>
				<TooltipTrigger asChild>
					<PopoverTrigger asChild>
						<Button
							type="button"
							variant="text"
							size="icon"
							aria-label={label}
							data-testid="voiceover-button"
						>
							<Mic className="h-4 w-4" />
						</Button>
					</PopoverTrigger>
				</TooltipTrigger>
				<TooltipContent>{label}</TooltipContent>
			</Tooltip>
			<PopoverContent className="z-[250]">
				<VoiceoverPanel />
			</PopoverContent>
		</Popover>
	);
}
