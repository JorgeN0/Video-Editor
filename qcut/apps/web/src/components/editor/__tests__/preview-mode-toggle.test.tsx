import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PreviewModeToggle } from "@/components/editor/preview-panel-components";
import { useMcpAppStore } from "@/stores/mcp-app-store";

describe("PreviewModeToggle", () => {
	afterEach(() => {
		useMcpAppStore.getState().clearMcpApp();
	});

	it("shows the MCP tab only while there is a page", () => {
		render(<PreviewModeToggle value="video" onValueChange={() => {}} />);
		expect(screen.queryByText("MCP")).toBeNull();

		act(() => {
			useMcpAppStore
				.getState()
				.setMcpApp({ html: "<p>hi</p>", toolName: null });
		});
		expect(screen.getByText("MCP")).toBeTruthy();

		act(() => {
			useMcpAppStore.getState().clearMcpApp();
		});
		expect(screen.queryByText("MCP")).toBeNull();
	});
});
