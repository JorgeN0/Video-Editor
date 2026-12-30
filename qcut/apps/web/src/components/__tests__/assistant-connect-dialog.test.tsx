import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AssistantConnectControl } from "@/components/assistant-connect-dialog";
import { useLocaleStore } from "@/stores/locale-store";
import type { ConnectResult } from "@/types/electron/api-assistant-connect";

const status = vi.fn();
const connect = vi.fn();
const showFile = vi.fn();
const before = useLocaleStore.getState().locale;

beforeEach(() => {
	useLocaleStore.setState({ locale: "en" });
	status.mockResolvedValue({
		claudeInstalled: true,
		chatgptInstalled: true,
		seen: [],
	});
	(window as any).electronAPI = {
		assistantConnect: { status, connect, showFile },
	};
});

afterEach(() => {
	useLocaleStore.setState({ locale: before });
	(window as any).electronAPI = undefined;
	vi.clearAllMocks();
});

const openDialog = () => {
	render(<AssistantConnectControl />);
	fireEvent.click(screen.getByTestId("assistant-connect-button"));
};
const connectTo = async (id: "claude" | "chatgpt", result: ConnectResult) => {
	connect.mockResolvedValue(result);
	const card = await screen.findByTestId(`assistant-${id}`);
	fireEvent.click(card.querySelector("button") as HTMLButtonElement);
	return card;
};

describe("connecting an assistant", () => {
	it("tells the user to choose Install, and offers the other way", async () => {
		openDialog();
		const card = await connectTo("claude", {
			ok: true,
			next: "approve-in-claude",
		});
		await waitFor(() => expect(card.textContent).toContain("Choose Install"));
		expect(connect).toHaveBeenLastCalledWith({ target: "claude" });

		fireEvent.click(screen.getByText("No window appeared? Use the other way"));
		await waitFor(() =>
			expect(connect).toHaveBeenLastCalledWith({ target: "claude-settings" })
		);
	});

	it("shows why connecting failed", async () => {
		openDialog();
		const card = await connectTo("chatgpt", {
			ok: false,
			reason: "failed",
			detail: "The file is locked.",
		});
		await waitFor(() =>
			expect(card.textContent).toContain(
				"That did not work: The file is locked."
			)
		);
	});

	it.each(["en", "zh"] as const)(
		"says connected only for the assistant that reached the editor (%s)",
		async (locale) => {
			useLocaleStore.setState({ locale });
			status.mockResolvedValue({
				claudeInstalled: true,
				chatgptInstalled: true,
				seen: [{ name: "claude-ai", lastSeen: 1 }],
			});
			openDialog();
			const claude = await screen.findByTestId("assistant-claude");
			await waitFor(() => expect(claude.querySelector("button")).toBeNull());
			expect(
				screen.getByTestId("assistant-chatgpt").querySelector("button")
			).not.toBeNull();
			expect(claude.textContent).not.toMatch(/[{}]/);
		}
	);

	it("explains itself outside the desktop app", async () => {
		(window as any).electronAPI = undefined;
		openDialog();
		expect(await screen.findByText(/Open the desktop app/)).toBeTruthy();
	});
});
