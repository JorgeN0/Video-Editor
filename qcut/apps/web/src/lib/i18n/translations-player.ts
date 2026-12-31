/** Player bar strings, merged into translations.ts. */

export const PLAYER_EN_TRANSLATIONS = {
	"player.loop": "Loop playback",
	"player.previewSpeed": "Preview speed",
	"player.compare": "Hold to compare with the original",
} as const;

export const PLAYER_ZH_TRANSLATIONS: Record<
	keyof typeof PLAYER_EN_TRANSLATIONS,
	string
> = {
	"player.loop": "循环播放",
	"player.previewSpeed": "预览速度",
	"player.compare": "按住对比原画面",
};
