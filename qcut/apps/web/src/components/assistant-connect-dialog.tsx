import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Plug } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { useTranslation, type TranslationKey } from "@/lib/i18n";
import type {
	AssistantConnectStatus,
	AssistantTarget,
	ConnectResult,
} from "@/types/electron/api-assistant-connect";

const STATUS_INTERVAL_MS = 2000;

interface Assistant {
	id: "claude" | "chatgpt";
	name: TranslationKey;
	hint: TranslationKey;
	restart: TranslationKey;
	/** How the assistant names itself when it reaches the editor. */
	reports: RegExp;
}

const ASSISTANTS: Assistant[] = [
	{
		id: "claude",
		name: "assistant.claude",
		hint: "assistant.claudeHint",
		restart: "assistant.restartClaude",
		reports: /claude/i,
	},
	{
		id: "chatgpt",
		name: "assistant.chatgpt",
		hint: "assistant.chatgptHint",
		restart: "assistant.restartChatgpt",
		reports: /codex|chatgpt|openai/i,
	},
];

const FAILURE_TEXT = {
	"not-installed": "assistant.notInstalled",
	"connector-missing": "assistant.connectorMissing",
	"settings-need-a-person": "assistant.settingsNeedPerson",
	failed: "assistant.failed",
} as const satisfies Record<string, TranslationKey>;

function AssistantCard({
	assistant,
	connected,
}: {
	assistant: Assistant;
	connected: boolean;
}) {
	const { t } = useTranslation();
	const [busy, setBusy] = useState(false);
	const [result, setResult] = useState<ConnectResult | null>(null);
	const [usedSettings, setUsedSettings] = useState(false);

	const connect = async ({ target }: { target: AssistantTarget }) => {
		const api = window.electronAPI?.assistantConnect;
		if (!api) return;
		setBusy(true);
		setUsedSettings(target === "claude-settings");
		try {
			setResult(await api.connect({ target }));
		} catch (error) {
			setResult({
				ok: false,
				reason: "failed",
				detail: error instanceof Error ? error.message : String(error),
			});
		} finally {
			setBusy(false);
		}
	};

	const message = () => {
		if (!result) return t(assistant.hint);
		if (!result.ok) {
			return t(FAILURE_TEXT[result.reason], { detail: result.detail ?? "" });
		}
		return t(
			result.next === "approve-in-claude"
				? "assistant.approveInClaude"
				: assistant.restart
		);
	};

	return (
		<section
			className="rounded-md border p-4 space-y-2"
			data-testid={`assistant-${assistant.id}`}
		>
			<div className="flex items-center justify-between gap-3">
				<h3 className="text-sm font-medium">{t(assistant.name)}</h3>
				{connected ? (
					<span className="flex items-center gap-1.5 text-sm text-green-500">
						<CheckCircle2 className="size-4" aria-hidden />
						{t("assistant.connected")}
					</span>
				) : (
					<Button
						type="button"
						size="sm"
						disabled={busy}
						onClick={() => void connect({ target: assistant.id })}
					>
						{busy ? (
							<Loader2 className="size-4 animate-spin" aria-hidden />
						) : null}
						{t(busy ? "assistant.connecting" : "assistant.connect")}
					</Button>
				)}
			</div>
			<p className="text-xs text-muted-foreground" aria-live="polite">
				{connected
					? t("assistant.tryAsking", { example: t("assistant.example") })
					: message()}
			</p>
			{assistant.id === "claude" && result && !connected && !usedSettings ? (
				<Button
					type="button"
					variant="link"
					size="sm"
					className="h-auto p-0 text-xs"
					disabled={busy}
					onClick={() => void connect({ target: "claude-settings" })}
				>
					{t("assistant.noWindow")}
				</Button>
			) : null}
		</section>
	);
}

/** Connects Claude or ChatGPT to the editor without a terminal. */
export function AssistantConnectControl() {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);
	const [status, setStatus] = useState<AssistantConnectStatus | null>(null);
	const available = Boolean(window.electronAPI?.assistantConnect);

	useEffect(() => {
		const api = window.electronAPI?.assistantConnect;
		if (!open || !api) return;
		let active = true;
		const refresh = async () => {
			const next = await api.status().catch(() => null);
			if (active && next) setStatus(next);
		};
		void refresh();
		const timer = window.setInterval(() => void refresh(), STATUS_INTERVAL_MS);
		return () => {
			active = false;
			window.clearInterval(timer);
		};
	}, [open]);

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger asChild>
				<Button
					type="button"
					variant="outline"
					size="sm"
					className="h-7 text-xs"
					data-testid="assistant-connect-button"
				>
					<Plug className="size-4" aria-hidden />
					{t("assistant.open")}
				</Button>
			</DialogTrigger>
			<DialogContent className="max-w-md">
				<DialogHeader>
					<DialogTitle>{t("assistant.title")}</DialogTitle>
					<DialogDescription>{t("assistant.description")}</DialogDescription>
				</DialogHeader>
				{available ? (
					<div className="space-y-3">
						{ASSISTANTS.map((assistant) => (
							<AssistantCard
								key={assistant.id}
								assistant={assistant}
								connected={
									status?.seen.some(({ name }) =>
										assistant.reports.test(name)
									) ?? false
								}
							/>
						))}
						<Button
							type="button"
							variant="link"
							size="sm"
							className="h-auto p-0 text-xs text-muted-foreground"
							onClick={() =>
								void window.electronAPI?.assistantConnect?.showFile()
							}
						>
							{t("assistant.showFile")}
						</Button>
					</div>
				) : (
					<p className="text-sm text-muted-foreground">
						{t("assistant.desktopOnly")}
					</p>
				)}
			</DialogContent>
		</Dialog>
	);
}
