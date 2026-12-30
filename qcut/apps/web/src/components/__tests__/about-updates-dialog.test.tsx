import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@/test/test-utils";
import { useLocaleStore } from "@/stores/locale-store";

vi.mock(
	"@/components/editor/properties-panel/settings/cli-launcher-section",
	() => ({
		CliLauncherSection: () => <div data-testid="cli-launcher-controls" />,
	})
);

import { AboutUpdatesDialog } from "../about-updates-dialog";

beforeEach(() => {
	useLocaleStore.getState().setLocale({ locale: "en" });
});

describe("AboutUpdatesDialog", () => {
	it("shows the command line tool controls", () => {
		render(<AboutUpdatesDialog open onOpenChange={vi.fn()} />);

		expect(screen.getByRole("heading", { name: "Offcut" })).toBeInTheDocument();
		expect(screen.getByText("About")).toBeInTheDocument();
		expect(screen.getByTestId("cli-launcher-controls")).toBeInTheDocument();
	});

	it("can be closed from the dialog close button", () => {
		const onOpenChange = vi.fn();
		render(<AboutUpdatesDialog open onOpenChange={onOpenChange} />);

		fireEvent.click(screen.getByRole("button", { name: "Close" }));
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});
});
