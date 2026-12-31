/** Voice-over recording strings, merged into translations.ts. */

export const VOICEOVER_EN_TRANSLATIONS = {
	"voiceover.title": "Record voice-over",
	"voiceover.microphone": "Microphone",
	"voiceover.microphoneNumber": "Microphone {{number}}",
	"voiceover.level": "Input level",
	"voiceover.playSound": "Play project sound while recording",
	"voiceover.record": "Record",
	"voiceover.stop": "Stop recording",
	"voiceover.cancelCountdown": "Cancel countdown",
	"voiceover.saving": "Saving recording…",
	"voiceover.added": "Voice-over added to the timeline",
	"voiceover.disconnected":
		"The microphone was disconnected. Recording stopped.",
	"voiceover.notSaved":
		"The project was closed, so the voice-over was not saved.",
	"voiceover.notPlaced":
		"The project was closed, so the voice-over was not added to the timeline. Check its media library.",
	"voiceover.error.denied":
		"Microphone access was denied. Allow it in Windows Settings > Privacy & security > Microphone, then try again.",
	"voiceover.error.noDevice": "No microphone found. Connect one and try again.",
	"voiceover.error.failed":
		"The recording failed. Check that no other app is using the microphone and try again.",
} as const;

export const VOICEOVER_ZH_TRANSLATIONS: Record<
	keyof typeof VOICEOVER_EN_TRANSLATIONS,
	string
> = {
	"voiceover.title": "录制配音",
	"voiceover.microphone": "麦克风",
	"voiceover.microphoneNumber": "麦克风 {{number}}",
	"voiceover.level": "输入音量",
	"voiceover.playSound": "录音时播放项目声音",
	"voiceover.record": "开始录音",
	"voiceover.stop": "停止录音",
	"voiceover.cancelCountdown": "取消倒计时",
	"voiceover.saving": "正在保存录音…",
	"voiceover.added": "配音已添加到时间线",
	"voiceover.disconnected": "麦克风已断开连接，录音已停止。",
	"voiceover.notSaved": "项目已关闭，配音未保存。",
	"voiceover.notPlaced":
		"项目已关闭，配音未添加到时间线。请检查该项目的素材库。",
	"voiceover.error.denied":
		"无法访问麦克风。请在 Windows 设置 > 隐私和安全性 > 麦克风中允许访问，然后重试。",
	"voiceover.error.noDevice": "未找到麦克风。请连接麦克风后重试。",
	"voiceover.error.failed":
		"录音失败。请确认没有其他应用占用麦克风，然后重试。",
};
