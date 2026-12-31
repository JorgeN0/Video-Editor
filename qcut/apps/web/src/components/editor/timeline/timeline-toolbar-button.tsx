import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { type ActionWithNoArgs, invokeAction } from "@/constants/actions";
import { useActionShortcutLabels } from "@/hooks/keyboard/use-action-shortcut-label";

/** Toolbar icon that runs an editor action and names its shortcut on hover. */
export function TimelineToolbarButton({
	action,
	disabled,
	icon: Icon,
	label,
	testId,
}: {
	action: ActionWithNoArgs;
	disabled?: boolean;
	icon: LucideIcon;
	label: string;
	testId: string;
}) {
	const { withShortcut } = useActionShortcutLabels();
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<Button
					type="button"
					variant="text"
					size="icon"
					onClick={() => invokeAction(action)}
					disabled={disabled}
					aria-label={label}
					data-testid={testId}
				>
					<Icon className="h-4 w-4" aria-hidden="true" />
				</Button>
			</TooltipTrigger>
			<TooltipContent>{withShortcut(label, action)}</TooltipContent>
		</Tooltip>
	);
}
