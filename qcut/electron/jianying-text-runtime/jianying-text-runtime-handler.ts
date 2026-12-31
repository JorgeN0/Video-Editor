import { ipcMain } from "electron";
import {
	JIANYING_TEXT_RUNTIME_CANCEL_CHANNEL,
	JIANYING_TEXT_RUNTIME_INSPECT_CHANNEL,
	JIANYING_TEXT_RUNTIME_RENDER_CHANNEL,
	type JianyingTextRuntimeInspectRequest,
	type JianyingTextRuntimeRenderRequest,
	type JianyingTextRuntimeStatus,
} from "./jianying-text-runtime-contract.js";
import {
	JianyingTextPackageError,
	resolveJianyingTextPackage,
} from "./package-resolver.js";
import { normalizeJianyingTextRuntimeReference } from "./reference.js";
import { cancelJianyingTextRender } from "./render-process.js";
import { renderJianyingText } from "./render.js";
import { inspectJianyingTextRuntime } from "./runtime-discovery.js";

export interface JianyingTextRuntimeIPCController {
	dispose: () => void;
}

function degradedPackageMessage({
	diagnostics,
}: {
	diagnostics: NonNullable<JianyingTextRuntimeStatus["diagnostics"]>;
}) {
	const primary = diagnostics[0]?.message;
	if (!primary) {
		return "Some styled text resources are unavailable. Rendering will continue with the remaining layers or the template defaults.";
	}
	const remaining = diagnostics.length - 1;
	return `${primary}${remaining > 0 ? ` ${remaining} more resource issue(s).` : ""} The available parts will still be rendered.`;
}

function statusWithPackage({
	status,
	state,
	message,
	packageReady,
	resourceId,
	packageHash,
	templateDuration,
	capabilities,
	diagnostics,
	missingDependencies,
	degradedDependencies,
}: {
	status: JianyingTextRuntimeStatus;
	state: JianyingTextRuntimeStatus["state"];
	message: string;
	packageReady: boolean;
	resourceId?: string;
	packageHash?: string;
	templateDuration?: number;
	capabilities?: JianyingTextRuntimeStatus["capabilities"];
	diagnostics?: JianyingTextRuntimeStatus["diagnostics"];
	missingDependencies?: JianyingTextRuntimeStatus["missingDependencies"];
	degradedDependencies?: JianyingTextRuntimeStatus["degradedDependencies"];
}): JianyingTextRuntimeStatus {
	return {
		...status,
		state,
		message,
		packageReady,
		...(resourceId ? { resourceId } : {}),
		...(packageHash ? { packageHash } : {}),
		...(templateDuration ? { templateDuration } : {}),
		...(capabilities ? { capabilities } : {}),
		...(diagnostics?.length ? { diagnostics } : {}),
		...(missingDependencies ? { missingDependencies } : {}),
		...(degradedDependencies?.length ? { degradedDependencies } : {}),
	};
}

async function inspectReference({
	request,
}: {
	request?: JianyingTextRuntimeInspectRequest;
}) {
	const inspection = await inspectJianyingTextRuntime();
	if (inspection.status.state !== "ready" || !request?.reference) {
		return inspection.status;
	}
	const reference = normalizeJianyingTextRuntimeReference({
		value: request.reference,
	});
	if (!reference) {
		return statusWithPackage({
			status: inspection.status,
			state: "package-invalid",
			message:
				"The JianYing styled text reference in the project has an invalid format.",
			packageReady: false,
		});
	}
	try {
		const packageInfo = await resolveJianyingTextPackage({ reference });
		const scriptResources = packageInfo.scriptResources;
		const recoveryFailures = new Map(
			(scriptResources?.recoveryFailures ?? []).map((failure) => [
				`${failure.role}:${failure.resourceId}`,
				failure,
			])
		);
		const degradedDependencies = [
			...(scriptResources?.degraded ?? []),
			...(scriptResources?.missing ?? []).flatMap(({ resourceId, role }) =>
				role === "effect-style"
					? [{ resourceId, role: "effect-style" as const }]
					: []
			),
		].map((dependency) => {
			const failure = recoveryFailures.get(
				`${dependency.role}:${dependency.resourceId}`
			);
			return failure
				? { ...dependency, recoveryReason: failure.recoveryReason }
				: dependency;
		});
		const degraded =
			Boolean(degradedDependencies?.length) ||
			packageInfo.diagnostics.length > 0;
		return statusWithPackage({
			status: inspection.status,
			state: degraded ? "ready-degraded" : "ready",
			message: degraded
				? degradedPackageMessage({
						diagnostics: packageInfo.diagnostics,
					})
				: "The original JianYing styled text resources and local runtime are both ready.",
			packageReady: true,
			resourceId: packageInfo.resourceId,
			packageHash: packageInfo.packageHash,
			templateDuration: packageInfo.templateDuration,
			capabilities: packageInfo.capabilities,
			diagnostics: packageInfo.diagnostics,
			degradedDependencies,
		});
	} catch (cause) {
		if (cause instanceof JianyingTextPackageError) {
			return statusWithPackage({
				status: inspection.status,
				state: cause.code,
				message: cause.message,
				packageReady: false,
				resourceId: reference.resourceId,
				packageHash: reference.packageHash,
				diagnostics: cause.diagnostics,
				missingDependencies: cause.missingDependencies,
			});
		}
		return statusWithPackage({
			status: inspection.status,
			state: "error",
			message: cause instanceof Error ? cause.message : String(cause),
			packageReady: false,
			resourceId: reference.resourceId,
			packageHash: reference.packageHash,
		});
	}
}

export function setupJianyingTextRuntimeIPC(): JianyingTextRuntimeIPCController {
	ipcMain.handle(
		JIANYING_TEXT_RUNTIME_INSPECT_CHANNEL,
		(_event, request?: JianyingTextRuntimeInspectRequest) =>
			inspectReference({ request })
	);
	ipcMain.handle(
		JIANYING_TEXT_RUNTIME_RENDER_CHANNEL,
		(_event, request: JianyingTextRuntimeRenderRequest) =>
			renderJianyingText({ request })
	);
	ipcMain.handle(
		JIANYING_TEXT_RUNTIME_CANCEL_CHANNEL,
		(_event, request: unknown) => {
			if (
				!request ||
				typeof request !== "object" ||
				!("requestId" in request) ||
				typeof request.requestId !== "string"
			) {
				return false;
			}
			const cancelled = cancelJianyingTextRender({
				requestId: request.requestId,
			});
			return cancelled;
		}
	);
	return {
		dispose: () => {
			ipcMain.removeHandler(JIANYING_TEXT_RUNTIME_INSPECT_CHANNEL);
			ipcMain.removeHandler(JIANYING_TEXT_RUNTIME_RENDER_CHANNEL);
			ipcMain.removeHandler(JIANYING_TEXT_RUNTIME_CANCEL_CHANNEL);
		},
	};
}
