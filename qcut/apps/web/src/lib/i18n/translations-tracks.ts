/** Track renaming and clip keyframe mark strings, merged into translations.ts. */

export const TRACKS_EN_TRANSLATIONS = {
	"tracks.renameTrack": "Rename {{name}}",
	"tracks.keyframes": "Keyframes: {{properties}}",
	"tracks.keyframe.position": "Position",
	"tracks.keyframe.scale": "Scale",
	"tracks.keyframe.size": "Size",
	"tracks.keyframe.rotation": "Rotation",
	"tracks.keyframe.opacity": "Opacity",
	"tracks.keyframe.crop": "Crop",
	"tracks.keyframe.corners": "Corners",
	"tracks.keyframe.fontSize": "Font size",
	"tracks.keyframe.volume": "Volume",
	"tracks.keyframe.pan": "Pan",
	"tracks.keyframe.fade": "Fade",
	"tracks.keyframe.audio": "Audio effects",
	"tracks.keyframe.color": "Color",
	"tracks.keyframe.chromaKey": "Chroma key",
	"tracks.keyframe.mask": "Mask",
} as const;

export const TRACKS_ZH_TRANSLATIONS: Record<
	keyof typeof TRACKS_EN_TRANSLATIONS,
	string
> = {
	"tracks.renameTrack": "重命名{{name}}",
	"tracks.keyframes": "关键帧：{{properties}}",
	"tracks.keyframe.position": "位置",
	"tracks.keyframe.scale": "缩放",
	"tracks.keyframe.size": "大小",
	"tracks.keyframe.rotation": "旋转",
	"tracks.keyframe.opacity": "不透明度",
	"tracks.keyframe.crop": "裁剪",
	"tracks.keyframe.corners": "边角",
	"tracks.keyframe.fontSize": "字号",
	"tracks.keyframe.volume": "音量",
	"tracks.keyframe.pan": "声像",
	"tracks.keyframe.fade": "淡入淡出",
	"tracks.keyframe.audio": "音频效果",
	"tracks.keyframe.color": "颜色",
	"tracks.keyframe.chromaKey": "色度抠图",
	"tracks.keyframe.mask": "蒙版",
};
