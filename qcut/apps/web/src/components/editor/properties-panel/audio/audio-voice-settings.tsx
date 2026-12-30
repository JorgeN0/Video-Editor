import type { AudioSettingsEditorBindings } from "./audio-properties-types";
import { AudioVoicePresetControls } from "./audio-preset-controls";

export function AudioVoiceSettings({
	bindings,
}: {
	bindings: AudioSettingsEditorBindings;
}) {
	return (
		<div data-testid="audio-voice-settings">
			<AudioVoicePresetControls bindings={bindings} />
		</div>
	);
}
