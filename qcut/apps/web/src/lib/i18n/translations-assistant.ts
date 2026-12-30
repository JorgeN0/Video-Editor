/** Texts of the "Connect an assistant" window. */

export const ASSISTANT_EN = {
	"assistant.open": "Connect AI",
	"assistant.title": "Edit with Claude or ChatGPT",
	"assistant.description":
		"Ask for changes in the app you already use and they happen in this project. It uses your own plan, and this editor never charges for it.",
	"assistant.claude": "Claude",
	"assistant.claudeHint": "Works with the Claude desktop app.",
	"assistant.chatgpt": "ChatGPT and Codex",
	"assistant.chatgptHint": "Works with the ChatGPT and Codex desktop apps.",
	"assistant.connect": "Connect",
	"assistant.connecting": "Connecting…",
	"assistant.connected": "Connected",
	"assistant.approveInClaude":
		"Claude is opening. Choose Install in its window to finish.",
	"assistant.noWindow": "No window appeared? Use the other way",
	"assistant.restartClaude":
		"Almost done. Quit Claude completely, also from the icon next to the clock, and open it again.",
	"assistant.restartChatgpt":
		"Almost done. Quit ChatGPT or Codex completely and open it again.",
	"assistant.notInstalled":
		"Claude was not found on this computer. Install the Claude desktop app first, then try again.",
	"assistant.settingsNeedPerson":
		"A connector is already set up by hand in the app's settings, so nothing was changed.",
	"assistant.connectorMissing":
		"The connector file is missing. Reinstalling the editor brings it back.",
	"assistant.failed": "That did not work: {{detail}}",
	"assistant.showFile": "Install by hand: show the connector file",
	"assistant.tryAsking": "Now try asking: “{{example}}”",
	"assistant.example": "Cut the first 3 seconds and add a title",
	"assistant.desktopOnly": "Open the desktop app to connect an assistant.",
} as const;

export const ASSISTANT_ZH: Record<keyof typeof ASSISTANT_EN, string> = {
	"assistant.open": "连接 AI",
	"assistant.title": "用 Claude 或 ChatGPT 剪辑",
	"assistant.description":
		"在你常用的应用里提出修改，就会直接作用到当前项目。使用的是你自己的订阅，本编辑器不收取任何费用。",
	"assistant.claude": "Claude",
	"assistant.claudeHint": "适用于 Claude 桌面应用。",
	"assistant.chatgpt": "ChatGPT 和 Codex",
	"assistant.chatgptHint": "适用于 ChatGPT 和 Codex 桌面应用。",
	"assistant.connect": "连接",
	"assistant.connecting": "正在连接…",
	"assistant.connected": "已连接",
	"assistant.approveInClaude": "正在打开 Claude。请在它的窗口中选择安装。",
	"assistant.noWindow": "没有出现窗口？换一种方式",
	"assistant.restartClaude":
		"就差一步。请完全退出 Claude（包括时钟旁的图标），然后重新打开。",
	"assistant.restartChatgpt":
		"就差一步。请完全退出 ChatGPT 或 Codex，然后重新打开。",
	"assistant.notInstalled":
		"这台电脑上没有找到 Claude。请先安装 Claude 桌面应用，然后重试。",
	"assistant.settingsNeedPerson":
		"该应用的设置里已有手动添加的连接器，因此没有做任何更改。",
	"assistant.connectorMissing": "找不到连接器文件。重新安装编辑器即可恢复。",
	"assistant.failed": "连接失败：{{detail}}",
	"assistant.showFile": "手动安装：显示连接器文件",
	"assistant.tryAsking": "现在试着说：“{{example}}”",
	"assistant.example": "剪掉前 3 秒，并加一个标题",
	"assistant.desktopOnly": "请在桌面应用中连接助手。",
};
