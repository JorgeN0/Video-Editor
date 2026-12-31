/** Timeline clip volume line and fade handle strings, merged into translations.ts. */

export const CLIP_AUDIO_EN_TRANSLATIONS = {
	"clipAudio.volume": "Clip volume",
	"clipAudio.fadeIn": "Fade in length",
	"clipAudio.fadeOut": "Fade out length",
	"clipAudio.keyframed": "Controlled by keyframes",
	"clipAudio.decibels": "{{value}} dB",
	"clipAudio.seconds": "{{value}}s",
};

export const CLIP_AUDIO_ZH_TRANSLATIONS: Record<
	keyof typeof CLIP_AUDIO_EN_TRANSLATIONS,
	string
> = {
	"clipAudio.volume": "片段音量",
	"clipAudio.fadeIn": "淡入时长",
	"clipAudio.fadeOut": "淡出时长",
	"clipAudio.keyframed": "由关键帧控制",
	"clipAudio.decibels": "{{value}} dB",
	"clipAudio.seconds": "{{value}} 秒",
};
